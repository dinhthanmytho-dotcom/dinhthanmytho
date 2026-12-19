import { auth } from './firebase.ts';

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

export async function resolveDisplayUrl(fileUrl: string): Promise<string> {
  if (!fileUrl) return '';
  if (!fileUrl.startsWith('/api/files/private/')) {
    return fileUrl;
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
