import { auth } from './firebase.ts';
import { resolveCompatibleUrl, storageRegistry } from './storage/index.ts';

const GITHUB_PUBLIC_MAX_BYTES = 5 * 1024 * 1024;
const GITHUB_PUBLIC_EXT_MIMES: Record<string, { mime: string; mediaKind: 'image' | 'document' }> = {
  '.jpg': { mime: 'image/jpeg', mediaKind: 'image' },
  '.jpeg': { mime: 'image/jpeg', mediaKind: 'image' },
  '.png': { mime: 'image/png', mediaKind: 'image' },
  '.webp': { mime: 'image/webp', mediaKind: 'image' },
  '.pdf': { mime: 'application/pdf', mediaKind: 'document' },
};

function getNormalizedExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx < 0) return '';
  return name.slice(idx).toLowerCase();
}

function buildPublicUploadFileName(originalName: string, ext: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  const safeBase = originalName
    .slice(0, Math.max(0, originalName.lastIndexOf('.')))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `${Date.now()}_${rand}${safeBase ? `_${safeBase}` : ''}${ext}`;
}

export interface UploadResult {
  fileUrl: string;
  previewUrl: string;
  zone: 'public' | 'internal' | 'archive' | 'pending';
  fileName: string;
  originalName: string;
  mediaKind: 'image' | 'video' | 'document';
  mimeType: string;
  sizeBytes: number;
}

export interface UrlInspectionResult {
  reachable: boolean;
  sourceType: 'youtube_embed' | 'external_url';
  mediaKind: 'image' | 'video' | 'document';
  embedUrl?: string;
  thumbnailUrl?: string;
  originalUrl: string;
  contentType?: string;
  note: string;
}

function detectStaticFormatFromBytes(
  bytes: Uint8Array,
): { ext: string; mime: string; mediaKind: 'image' | 'document' } | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg', mediaKind: 'image' };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png', mediaKind: 'image' };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: '.webp', mime: 'image/webp', mediaKind: 'image' };
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return { ext: '.pdf', mime: 'application/pdf', mediaKind: 'document' };
  }
  return null;
}

const AUTO_OPTIMIZE_THRESHOLD_BYTES = 3.5 * 1024 * 1024;
const AUTO_OPTIMIZE_MAX_EDGE = 1920;

async function optimizeImageForPublicUpload(file: File): Promise<File> {
  if (file.size <= AUTO_OPTIMIZE_THRESHOLD_BYTES) return file;
  const isImage =
    file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!isImage || typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = Math.max(bitmap.width, bitmap.height);
    const scale = maxDim > AUTO_OPTIMIZE_MAX_EDGE ? AUTO_OPTIMIZE_MAX_EDGE / maxDim : 1;
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'anh_dinh_than';
    for (const quality of [0.88, 0.78, 0.68]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality),
      );
      if (blob && blob.size > 0 && blob.size <= AUTO_OPTIMIZE_THRESHOLD_BYTES) {
        return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
      }
      if (blob && blob.size > 0 && quality === 0.68 && blob.size < file.size) {
        return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
      }
    }
    return file;
  } catch {
    return file;
  }
}

export async function uploadStaffFile(
  file: File,
  zone: 'public' | 'internal' | 'archive',
  onProgress?: (percent: number) => void,
): Promise<UploadResult> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại.');
  }

  // Public assets MUST be published permanently to GitHub Pages (never ephemeral ./storage/public)
  if (zone === 'public') {
    if (file.size <= 0) {
      throw new Error('Tệp tải lên đang rỗng (0 byte).');
    }

    onProgress?.(10);
    // Automatically optimize oversized mobile photos (>3.5 MB) preserving full frame & aspect ratio
    const preparedFile = await optimizeImageForPublicUpload(file);

    if (preparedFile.size > GITHUB_PUBLIC_MAX_BYTES) {
      throw new Error('Dung lượng tệp vượt quá giới hạn 5 MB cho kho hiển thị công khai GitHub Pages. Vui lòng giảm dung lượng ảnh trước khi tải lên.');
    }

    // Sniff real binary signature so renamed/extensionless mobile photos (e.g. Zalo/Messenger) upload cleanly
    const headerBytes = new Uint8Array(await preparedFile.slice(0, 16).arrayBuffer());
    const detected = detectStaticFormatFromBytes(headerBytes);
    const rawExt = getNormalizedExtension(preparedFile.name);
    const rule = detected || GITHUB_PUBLIC_EXT_MIMES[rawExt];
    const effectiveExt = detected ? detected.ext : rawExt;

    if (!rule || !effectiveExt) {
      throw new Error(
        'Kho công khai GitHub Pages chỉ hỗ trợ ảnh thực tế (.jpg, .jpeg, .png, .webp) và tài liệu (.pdf) tối đa 5 MB. Nếu ảnh ở định dạng HEIC/GIF, hãy chuyển sang JPG hoặc PNG rồi tải lại.',
      );
    }

    onProgress?.(20);
    const uniqueName = buildPublicUploadFileName(preparedFile.name, effectiveExt);
    const targetPath = `public/uploads/${uniqueName}`;
    const githubAdapter = storageRegistry.require('github_pages');
    onProgress?.(40);

    const fileRef = await githubAdapter.upload(preparedFile, {
      fileName: uniqueName,
      mimeType: rule.mime,
      targetPath,
      visibility: 'public',
      assetRole: 'public_display',
      isApprovedForPublish: true,
      metadata: {
        originalName: file.name,
        source: 'admin_direct_public_upload',
      },
    });
    onProgress?.(100);

    if (!fileRef.publicUrl) {
      throw new Error('GitHub Pages chưa trả về đường dẫn công khai sau khi xuất bản.');
    }

    return {
      fileUrl: fileRef.publicUrl,
      previewUrl: fileRef.publicUrl,
      zone: 'public',
      fileName: uniqueName,
      originalName: file.name,
      mediaKind: rule.mediaKind,
      mimeType: fileRef.mimeType || rule.mime,
      sizeBytes: fileRef.sizeBytes || preparedFile.size,
    };
  }

  const token = await user.getIdToken();

  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('zone', zone);
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as UploadResult);
        } else {
          reject(new Error(parsed.error || 'Chưa thể tải tệp lên máy chủ.'));
        }
      } catch {
        reject(new Error('Phản hồi tải tệp không hợp lệ.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Không thể kết nối máy chủ lưu trữ. Vui lòng thử lại.'));
    };

    xhr.send(formData);
  });
}

export function uploadCommunityFile(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<Omit<UploadResult, 'previewUrl' | 'zone'>> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/public-submit-file');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed);
        } else {
          reject(new Error(parsed.error || 'Chưa thể tải tệp lên khu vực chờ duyệt.'));
        }
      } catch {
        reject(new Error('Không thể xử lý tệp tải lên. Vui lòng thử lại.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Hiện chưa thể kết nối với hệ thống tải tệp.'));
    };

    xhr.send(formData);
  });
}

export { resolveCompatibleUrl };

export async function resolveDisplayUrl(fileUrl: string): Promise<string> {
  if (!fileUrl) return '';
  if (!fileUrl.startsWith('/api/files/private/')) {
    return resolveCompatibleUrl(fileUrl);
  }
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return '';
  const token = await user.getIdToken();
  const resp = await fetch('/api/files/sign', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ filePath: fileUrl }),
  });
  if (!resp.ok) return '';
  const data = (await resp.json()) as { signedUrl?: string };
  return data.signedUrl || '';
}

export async function promoteStoredFile(
  sourcePath: string,
  targetZone: 'public' | 'internal' | 'archive',
): Promise<string> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập lại.');
  const token = await user.getIdToken();
  const resp = await fetch('/api/files/promote', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sourcePath, targetZone }),
  });
  const data = (await resp.json()) as { fileUrl?: string; error?: string };
  if (!resp.ok) {
    throw new Error(data.error || 'Không thể chuyển vùng lưu trữ tệp.');
  }
  return data.fileUrl || sourcePath;
}

export async function deleteStoredFile(filePath: string): Promise<void> {
  if (!filePath.startsWith('/uploads/public/') && !filePath.startsWith('/api/files/private/')) {
    return;
  }
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return;
  const token = await user.getIdToken();
  await fetch('/api/files/delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ filePath }),
  });
}

export async function inspectExternalUrl(url: string): Promise<UrlInspectionResult> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập lại.');
  const token = await user.getIdToken();
  const resp = await fetch('/api/url-inspect', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url }),
  });
  const data = (await resp.json()) as UrlInspectionResult & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || 'Không thể kiểm tra đường dẫn.');
  }
  return data;
}

function buildDownloadFilename(url: string, suggestedName: string, mimeType?: string): string {
  const cleaned = suggestedName
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 90);

  let ext = '';
  try {
    const pathname = new URL(url, window.location.origin).pathname;
    const dot = pathname.lastIndexOf('.');
    if (dot >= 0) ext = pathname.slice(dot).toLowerCase().replace(/[^.a-z0-9]/g, '');
  } catch {
    // ignore URL parse error
  }
  if (!ext && mimeType) {
    if (mimeType.includes('png')) ext = '.png';
    else if (mimeType.includes('webp')) ext = '.webp';
    else if (mimeType.includes('pdf')) ext = '.pdf';
    else if (mimeType.includes('jpeg') || mimeType.includes('jpg')) ext = '.jpg';
  }
  if (!ext) ext = '.jpg';

  const base = cleaned || `tu_lieu_${Date.now()}`;
  return base.toLowerCase().endsWith(ext) ? base : `${base}${ext}`;
}

export async function downloadMediaFile(rawUrl: string, suggestedName: string): Promise<void> {
  const targetUrl = resolveCompatibleUrl(rawUrl);
  if (!targetUrl) {
    throw new Error('Không tìm thấy đường dẫn tệp để tải xuống.');
  }
  const resp = await fetch(targetUrl, {
    method: 'GET',
    mode: 'cors',
    cache: 'no-store',
  });
  if (!resp.ok) {
    throw new Error(`Không thể tải tệp (HTTP ${resp.status}).`);
  }
  const blob = await resp.blob();
  const filename = buildDownloadFilename(targetUrl, suggestedName, blob.type);
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}
