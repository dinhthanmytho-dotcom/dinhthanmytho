import { getApp } from 'firebase/app';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { getDownloadURL, getMetadata, getStorage, ref, uploadBytes } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CommitteeMember, MediaItem, StaffAccount } from '../types.ts';
import { logActivitySafe } from './db.ts';
import { authFetch, db } from './firebase.ts';

export const MAX_RECOVERY_IMAGE_BYTES = 1024 * 1024; // 1 MB exact

export interface RecoveryTargetDefinition {
  key: 'media_btt_list' | 'media_van_khan' | 'committee_avatar';
  collectionName: 'media_items' | 'committee_members';
  docId: string;
  legacyFileName: string;
  legacyUrl: string;
  urlFields: string[];
  fallbackLabel: string;
  usageLocations: Array<{ label: string; route: string }>;
  adminTab: 'images' | 'committee';
  storagePrefix: string;
}

export const MISSING_IMAGE_TARGETS: RecoveryTargetDefinition[] = [
  {
    key: 'media_btt_list',
    collectionName: 'media_items',
    docId: 'med_1797329486734_o9xy9831',
    legacyFileName: '1797329486979_03fdb83c.jpg',
    legacyUrl: '/uploads/public/1797329486979_03fdb83c.jpg',
    urlFields: ['fileUrl', 'thumbnailUrl'],
    fallbackLabel: 'Công bố danh sách Ban Tế Tự Đình Thần Mỹ Thọ nhiệm kỳ 2026 - 2031 (TL-IMG-86734)',
    usageLocations: [
      { label: 'Trang chủ (tư liệu nổi bật)', route: '/' },
      { label: 'Thư viện tư liệu số', route: '/thu-vien' },
    ],
    adminTab: 'images',
    storagePrefix: 'public',
  },
  {
    key: 'media_van_khan',
    collectionName: 'media_items',
    docId: 'med_1797329776525_k89sgqut',
    legacyFileName: '1797329776437_4af10d04.jpg',
    legacyUrl: '/uploads/public/1797329776437_4af10d04.jpg',
    urlFields: ['fileUrl', 'thumbnailUrl'],
    fallbackLabel: 'Văn khấn Lễ Linh Thần Bản Cảnh Thành Hòang Đình (TL-DOC-76525)',
    usageLocations: [
      { label: 'Thư viện tư liệu số (nhóm Sắc phong & Hán Nôm)', route: '/thu-vien' },
    ],
    adminTab: 'images',
    storagePrefix: 'public',
  },
  {
    key: 'committee_avatar',
    collectionName: 'committee_members',
    docId: 'btt_1797328428903_0y6ho6nt',
    legacyFileName: '1797328423323_91d3fd3b.jpg',
    legacyUrl: '/uploads/public/1797328423323_91d3fd3b.jpg',
    urlFields: ['avatarUrl'],
    fallbackLabel: 'Ảnh đại diện Ban Tế tự – Phó Trưởng Ban (Ngoại giao), Nhiệm kỳ 2026 - 2031',
    usageLocations: [
      { label: 'Trang Giới thiệu (danh sách Ban Tế tự)', route: '/gioi-thieu' },
    ],
    adminTab: 'committee',
    storagePrefix: 'public',
  },
];

export interface LiveTargetRecord {
  target: RecoveryTargetDefinition;
  exists: boolean;
  displayTitle: string;
  subtitle: string;
  currentUrl: string;
  legacyMetaSizeBytes?: number;
  isPublished: boolean;
  urlCheck: UrlHealthStatus;
}

export interface UrlHealthStatus {
  state: 'checking' | 'ok' | 'missing_404' | 'wrong_html' | 'error';
  httpStatus?: number;
  contentType?: string;
  detail: string;
}

export interface StorageReadinessResponse {
  ready: boolean;
  status: 'bucket_not_found' | 'bucket_ready' | 'bucket_exists_restricted' | 'network_error';
  bucket: string;
  firebaseStorageHttpStatus?: number;
  gcsHttpStatus?: number;
  message: string;
  legacyPresence: Array<{ fileName: string; existsInLocalStorage: boolean }>;
  checkedAt: string;
}

export interface JpegValidationCheck {
  key: 'extension' | 'mime' | 'magic_bytes' | 'size' | 'decode';
  label: string;
  passed: boolean;
  detail: string;
}

export interface JpegValidationResult {
  valid: boolean;
  checks: JpegValidationCheck[];
  rejectionReason?: string;
  sizeBytes: number;
  mimeType: string;
  extension: string;
  sha256: string;
  magicBytesHex: string;
  width?: number;
  height?: number;
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx < 0) return '';
  return name.slice(idx).toLowerCase();
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuf = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function decodeImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(objectUrl);
      if (dims.width > 0 && dims.height > 0) {
        resolve(dims);
      } else {
        reject(new Error('Kích thước ảnh giải mã không hợp lệ (0x0).'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Trình duyệt không thể giải mã tệp thành ảnh JPEG hợp lệ.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Validates the untouched original JPG/JPEG file on the client without modifying, compressing, or cropping it.
 */
export async function validateJpegFileClient(file: File): Promise<JpegValidationResult> {
  const extension = getFileExtension(file.name);
  const mimeType = (file.type || '').toLowerCase();
  const sizeBytes = file.size;

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const magicBytesHex =
    bytes.length >= 3
      ? Array.from(bytes.subarray(0, 3))
          .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
          .join(' ')
      : '';
  const magicOk = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const sha256 = await computeSha256Hex(buffer);

  const extOk = extension === '.jpg' || extension === '.jpeg';
  const mimeOk = mimeType === 'image/jpeg' || mimeType === 'image/pjpeg';
  const sizeOk = sizeBytes > 0 && sizeBytes <= MAX_RECOVERY_IMAGE_BYTES;

  let decodeOk = false;
  let width: number | undefined;
  let height: number | undefined;
  let decodeDetail = '';

  try {
    const dims = await decodeImageDimensions(file);
    decodeOk = true;
    width = dims.width;
    height = dims.height;
    decodeDetail = `Giải mã thành công (${dims.width} × ${dims.height} px).`;
  } catch (err) {
    decodeOk = false;
    decodeDetail = err instanceof Error ? err.message : 'Không thể giải mã ảnh.';
  }

  const checks: JpegValidationCheck[] = [
    {
      key: 'extension',
      label: 'Phần mở rộng (.jpg / .jpeg)',
      passed: extOk,
      detail: extOk ? `Hợp lệ (${extension}).` : `Không hợp lệ (${extension || 'không có đuôi tệp'}).`,
    },
    {
      key: 'mime',
      label: 'MIME type (image/jpeg)',
      passed: mimeOk,
      detail: mimeOk ? `Hợp lệ (${mimeType}).` : `Không hợp lệ (${mimeType || 'không xác định'}).`,
    },
    {
      key: 'magic_bytes',
      label: 'Magic bytes thực tế JPEG (FF D8 FF)',
      passed: magicOk,
      detail: magicOk
        ? `Khớp chuẩn JPEG (${magicBytesHex}).`
        : `Không khớp chuẩn JPEG (đọc được: ${magicBytesHex || 'trống'}).`,
    },
    {
      key: 'size',
      label: 'Dung lượng tối đa 1 MB (1.048.576 byte)',
      passed: sizeOk,
      detail: sizeOk
        ? `Hợp lệ (${sizeBytes.toLocaleString('vi-VN')} byte).`
        : sizeBytes === 0
          ? 'Tệp rỗng (0 byte).'
          : `Vượt quá giới hạn 1 MB (${sizeBytes.toLocaleString('vi-VN')} byte).`,
    },
    {
      key: 'decode',
      label: 'Giải mã và hiển thị ảnh hợp lệ',
      passed: decodeOk,
      detail: decodeDetail,
    },
  ];

  const firstFailure = checks.find((c) => !c.passed);

  return {
    valid: checks.every((c) => c.passed),
    checks,
    rejectionReason: firstFailure ? `${firstFailure.label}: ${firstFailure.detail}` : undefined,
    sizeBytes,
    mimeType,
    extension,
    sha256,
    magicBytesHex,
    width,
    height,
  };
}

export async function probeImageUrlHealth(url: string): Promise<UrlHealthStatus> {
  if (!url) {
    return { state: 'missing_404', detail: 'Bản ghi chưa có đường dẫn ảnh.' };
  }
  try {
    const resp = await fetch(url, { method: 'GET', cache: 'no-store' });
    const contentType = (resp.headers.get('content-type') || '').toLowerCase();

    if (resp.status === 404) {
      return {
        state: 'missing_404',
        httpStatus: 404,
        contentType,
        detail: 'Mất tệp vật lý (HTTP 404 – không tìm thấy ảnh).',
      };
    }
    if (!resp.ok) {
      return {
        state: 'error',
        httpStatus: resp.status,
        contentType,
        detail: `Không thể truy cập ảnh (HTTP ${resp.status}).`,
      };
    }
    if (contentType.includes('text/html')) {
      return {
        state: 'wrong_html',
        httpStatus: resp.status,
        contentType,
        detail: 'Lỗi máy chủ trả về HTML thay vì ảnh JPG (tệp vật lý đã mất).',
      };
    }
    if (!contentType.startsWith('image/')) {
      return {
        state: 'error',
        httpStatus: resp.status,
        contentType,
        detail: `Loại nội dung trả về không phải ảnh (${contentType || 'trống'}).`,
      };
    }
    return {
      state: 'ok',
      httpStatus: resp.status,
      contentType,
      detail: `Ảnh đang hoạt động bình thường (HTTP ${resp.status}, ${contentType}).`,
    };
  } catch {
    return {
      state: 'error',
      detail: 'Không thể kiểm tra URL ảnh từ trình duyệt (lỗi mạng hoặc CORS).',
    };
  }
}

export async function loadLiveMissingImageTargets(): Promise<LiveTargetRecord[]> {
  const results: LiveTargetRecord[] = [];
  for (const target of MISSING_IMAGE_TARGETS) {
    const snap = await getDoc(doc(db, target.collectionName, target.docId));
    if (!snap.exists()) {
      results.push({
        target,
        exists: false,
        displayTitle: target.fallbackLabel,
        subtitle: 'Không tìm thấy bản ghi trong Firestore.',
        currentUrl: target.legacyUrl,
        isPublished: false,
        urlCheck: { state: 'error', detail: 'Không tìm thấy document Firestore.' },
      });
      continue;
    }

    if (target.collectionName === 'media_items') {
      const data = snap.data() as MediaItem;
      const currentUrl = data.fileUrl || '';
      const urlCheck = await probeImageUrlHealth(currentUrl);
      results.push({
        target,
        exists: true,
        displayTitle: data.title || target.fallbackLabel,
        subtitle: `Mã: ${data.mediaCode} · Nhóm: ${data.category} · Vùng: ${data.storageZone}`,
        currentUrl,
        legacyMetaSizeBytes: data.fileSizeBytes,
        isPublished: data.status === 'published',
        urlCheck,
      });
    } else {
      const data = snap.data() as CommitteeMember;
      const currentUrl = data.avatarUrl || '';
      const urlCheck = await probeImageUrlHealth(currentUrl);
      results.push({
        target,
        exists: true,
        displayTitle: `${data.fullName} – ${data.position}`,
        subtitle: `Nhiệm kỳ: ${data.termLabel} · Thứ tự hiển thị: ${data.sortOrder}`,
        currentUrl,
        isPublished: Boolean(data.isPublished),
        urlCheck,
      });
    }
  }
  return results;
}

export async function checkPersistentStorageStatus(): Promise<StorageReadinessResponse> {
  const resp = await authFetch('/api/recovery/storage-status');
  const data = (await resp.json()) as StorageReadinessResponse & { error?: string };
  if (!resp.ok && data.status !== 'network_error') {
    throw new Error(data.error || 'Không thể kiểm tra trạng thái Firebase Storage.');
  }
  return data;
}

export async function validateJpegOnServer(file: File): Promise<{
  valid: boolean;
  sha256?: string;
  sizeBytes?: number;
  error?: string;
}> {
  const formData = new FormData();
  formData.append('file', file);
  const resp = await authFetch('/api/recovery/validate-image', {
    method: 'POST',
    body: formData,
  });
  const data = (await resp.json()) as {
    valid: boolean;
    sha256?: string;
    sizeBytes?: number;
    error?: string;
  };
  if (!resp.ok || !data.valid) {
    throw new Error(data.error || 'Tệp ảnh không đạt kiểm tra bảo mật ở máy chủ.');
  }
  return data;
}

export async function verifyRemoteJpegOnServer(
  url: string,
  expectedSha256: string,
  expectedSizeBytes: number,
): Promise<{ verified: boolean; httpStatus?: number; contentType?: string; sizeBytes?: number }> {
  const resp = await authFetch('/api/recovery/verify-remote-url', {
    method: 'POST',
    body: JSON.stringify({ url, expectedSha256, expectedSizeBytes }),
  });
  const data = (await resp.json()) as {
    verified: boolean;
    httpStatus?: number;
    contentType?: string;
    sizeBytes?: number;
    error?: string;
  };
  if (!resp.ok || !data.verified) {
    throw new Error(data.error || 'Không thể xác minh tệp ảnh sau khi tải lên Firebase Storage.');
  }
  return data;
}

/**
 * Full strict recovery pipeline:
 * 1. Re-check Firebase Storage bucket readiness (stops immediately if not set up — NO ephemeral disk fallback).
 * 2. Double-check untouched original JPEG via server memory-only validator (ext, MIME, magic bytes, <=1MB, SHA-256).
 * 3. Upload unmodified original File to Firebase Storage without overwriting existing object.
 * 4. Read back uploaded URL via server to confirm HTTP 200, image/jpeg, magic bytes FF D8 FF, exact size & SHA-256.
 * 5. Update ONLY the target URL field(s) in Firestore (preserving createdAt, docId, and all other metadata).
 * 6. Record immutable audit trail in activity_logs.
 */
export async function executeSafeImageRecovery(params: {
  record: LiveTargetRecord;
  file: File;
  validation: JpegValidationResult;
  actor: StaffAccount;
  onStep?: (stepText: string) => void;
}): Promise<{ newUrl: string; storagePath: string }> {
  const { record, file, validation, actor, onStep } = params;

  // Step 1: Verify persistent storage readiness
  onStep?.('Đang kiểm tra trạng thái Firebase Storage bền vững...');
  const storageStatus = await checkPersistentStorageStatus();
  if (!storageStatus.ready) {
    throw new Error(storageStatus.message);
  }

  // Step 2: Re-validate exact original bytes on server (memory-only, no disk write)
  onStep?.('Đang xác thực chữ ký nhị phân JPEG và dung lượng trên máy chủ...');
  const serverCheck = await validateJpegOnServer(file);
  const expectedSha256 = serverCheck.sha256 || validation.sha256;

  // Step 3: Upload unmodified original JPEG to Firebase Storage (never overwrite an existing object)
  onStep?.('Đang tải ảnh gốc lên Firebase Storage...');
  const storage = getStorage(getApp(), `gs://${firebaseConfig.storageBucket}`);
  const targetObjectPath = `${record.target.storagePrefix}/recovered/${record.target.legacyFileName}`;
  const storageRef = ref(storage, targetObjectPath);

  // Refuse to overwrite if an object already exists at that path
  let alreadyExists = false;
  try {
    await getMetadata(storageRef);
    alreadyExists = true;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code && code !== 'storage/object-not-found') {
      throw new Error(
        `Không thể xác minh quyền ghi trên Firebase Storage (${code}). Đã dừng thao tác để bảo toàn dữ liệu.`,
      );
    }
  }

  const finalObjectPath = alreadyExists
    ? `${record.target.storagePrefix}/recovered/${Date.now()}_${record.target.legacyFileName}`
    : targetObjectPath;
  const finalRef = ref(storage, finalObjectPath);

  try {
    await uploadBytes(finalRef, file, {
      contentType: 'image/jpeg',
      cacheControl: 'public, max-age=31536000',
      customMetadata: {
        recoveredForCollection: record.target.collectionName,
        recoveredForDocId: record.target.docId,
        legacyUrl: record.currentUrl,
        originalFileName: file.name,
        sha256: expectedSha256,
        recoveredByUid: actor.uid,
      },
    });
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    throw new Error(
      `Không thể tải ảnh lên Firebase Storage${code ? ` (${code})` : ''}. Vui lòng kiểm tra Storage Rules và quyền ghi trên Firebase Console. Đã dừng thao tác (không lưu tạm lên Cloud Run).`,
    );
  }

  // Step 4: Obtain download URL and read back to verify intact JPEG bytes
  onStep?.('Đang đọc lại tệp từ Firebase Storage để xác nhận toàn vẹn JPEG...');
  const newUrl = await getDownloadURL(finalRef);
  await verifyRemoteJpegOnServer(newUrl, expectedSha256, file.size);

  // Step 5: Update ONLY URL fields in the existing Firestore document (preserve createdAt, docId, all metadata)
  onStep?.('Đang cập nhật đường dẫn ảnh mới vào bản ghi Firestore hiện hữu...');
  const docRef = doc(db, record.target.collectionName, record.target.docId);
  if (record.target.collectionName === 'media_items') {
    await updateDoc(docRef, {
      fileUrl: newUrl,
      thumbnailUrl: newUrl,
      mimeType: 'image/jpeg',
      fileSizeBytes: file.size,
      updatedAt: serverTimestamp(),
    });
  } else {
    await updateDoc(docRef, {
      avatarUrl: newUrl,
      updatedAt: serverTimestamp(),
    });
  }

  // Step 6: Record immutable activity log
  const summary = `Khôi phục ảnh gốc "${file.name}" (${file.size.toLocaleString('vi-VN')} byte) cho ${record.target.collectionName}/${record.target.docId} vào ${finalObjectPath}. URL cũ: ${record.currentUrl}.`.slice(
    0,
    490,
  );
  await logActivitySafe({
    actorUid: actor.uid,
    actorName: actor.displayName,
    actorRole: actor.role,
    action: 'Khôi phục ảnh tư liệu bị mất',
    entityType: record.target.collectionName,
    entityId: record.target.docId,
    result: 'success',
    summary,
  });

  return { newUrl, storagePath: finalObjectPath };
}
