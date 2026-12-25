import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CommitteeMember, MediaItem, StaffAccount } from '../types.ts';
import { logActivitySafe } from './db.ts';
import { authFetch, db } from './firebase.ts';
import {
  assertExpectedDatabaseConfig,
  assertValidOriginalDocId,
  buildCommitteeMemberDocumentPayload,
  buildMediaItemDocumentPayload,
  type CommitteeMemberCreateDraft,
  type MediaItemCreateDraft,
} from './recoveryDocumentBuilder.ts';
import {
  getDriveAccessToken,
  resolveCompatibleUrl,
  sanitizeRefForPersistence,
  storageRegistry,
  type IntegrityCheckResult,
  type ProviderStatus,
  type StoredFileRef,
} from './storage/index.ts';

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
    fallbackLabel: 'Văn khấn Lễ Linh Thần - Bản Cảnh Thành Hoàng Đình (TL-IMG-86734)',
    usageLocations: [
      { label: 'Thư viện tư liệu số (Văn bản Hán Nôm)', route: '/thu-vien' },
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
    fallbackLabel: 'Danh sách Ban Tế Tự Đình Thần Mỹ Thọ nhiệm kỳ 2026 - 2031 (mã hiện tại: 2996)',
    usageLocations: [
      { label: 'Trang chủ (tư liệu nổi bật)', route: '/' },
      { label: 'Thư viện tư liệu số', route: '/thu-vien' },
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
    fallbackLabel: 'Ảnh đại diện Ban Tế tự – Phó Trưởng Ban - Ngoại Giao, Nhiệm kỳ 2026 - 2031 (thứ tự 7)',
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

export interface HybridStorageStatusSummary {
  ready: boolean;
  googleDrive: ProviderStatus;
  githubPages: ProviderStatus;
  youtubeEmbed: ProviderStatus;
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

export interface ProbeTestResult {
  providerId: 'google_drive' | 'github_pages';
  ok: boolean;
  fileRef?: StoredFileRef;
  integrity?: IntegrityCheckResult;
  detail: string;
  testedAtIso: string;
}

// Valid minimal 1x1 JPEG bytes (non-sensitive probe fixture, passes FF D8 FF magic-byte check)
const PROBE_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

function buildProbeJpegBlob(): Blob {
  const binary = atob(PROBE_JPEG_BASE64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'image/jpeg' });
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

export async function probeImageUrlHealth(rawUrl: string): Promise<UrlHealthStatus> {
  if (!rawUrl) {
    return { state: 'missing_404', detail: 'Bản ghi chưa có đường dẫn ảnh.' };
  }
  const url = resolveCompatibleUrl(rawUrl);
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

export async function checkHybridStorageStatus(): Promise<HybridStorageStatusSummary> {
  const token = getDriveAccessToken() || undefined;
  const statuses = await storageRegistry.checkAllStatuses({ driveAccessToken: token });
  const nowIso = new Date().toISOString();

  const googleDrive =
    statuses.find((s) => s.providerId === 'google_drive') || {
      providerId: 'google_drive' as const,
      ready: false,
      label: 'Google Drive (Kho gốc & Nội bộ)',
      detail: 'Chưa khởi tạo bộ điều hợp Google Drive.',
      checkedAtIso: nowIso,
    };

  const githubPages =
    statuses.find((s) => s.providerId === 'github_pages') || {
      providerId: 'github_pages' as const,
      ready: false,
      label: 'GitHub Pages (Hiển thị công khai)',
      detail: 'Chưa khởi tạo bộ điều hợp GitHub Pages.',
      checkedAtIso: nowIso,
    };

  const youtubeEmbed =
    statuses.find((s) => s.providerId === 'youtube_embed') || {
      providerId: 'youtube_embed' as const,
      ready: true,
      label: 'YouTube (Video tư liệu & Lễ hội)',
      detail: 'Nhúng qua youtube-nocookie.com.',
      checkedAtIso: nowIso,
    };

  return {
    ready: googleDrive.ready && githubPages.ready,
    googleDrive,
    githubPages,
    youtubeEmbed,
    checkedAt: nowIso,
  };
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

/**
 * Harmless probe upload + readback + SHA-256 verification on Google Drive.
 * Writes ONLY to DINH_MY_THO_DIGITAL_ARCHIVE/04_BACKUPS/probe and NEVER touches Firestore.
 */
export async function runGoogleDriveProbeTest(): Promise<ProbeTestResult> {
  const nowIso = new Date().toISOString();
  const driveAdapter = storageRegistry.require('google_drive');
  const token = getDriveAccessToken();
  if (!token) {
    return {
      providerId: 'google_drive',
      ok: false,
      detail: 'Vui lòng bấm "Kết nối Google Drive" trước khi chạy kiểm thử tệp thử nghiệm.',
      testedAtIso: nowIso,
    };
  }
  try {
    const probeBlob = buildProbeJpegBlob();
    const probeName = `probe_${Date.now()}.jpg`;
    const fileRef = await driveAdapter.upload(probeBlob, {
      fileName: probeName,
      mimeType: 'image/jpeg',
      targetPath: `probe/${probeName}`,
      visibility: 'internal',
      assetRole: 'backup',
      isApprovedForPublish: false,
      accessToken: token,
      metadata: { purpose: 'hybrid_zero_cost_probe' },
    });
    const integrity = await driveAdapter.verifyIntegrity(fileRef, { accessToken: token });
    return {
      providerId: 'google_drive',
      ok: integrity.ok,
      fileRef,
      integrity,
      detail: integrity.ok
        ? `Kiểm thử thành công: đã tải ${probeName} (${fileRef.sizeBytes} byte) lên Drive và xác nhận SHA-256 khớp (${fileRef.sha256.slice(0, 12)}…). Không thay đổi Firestore.`
        : integrity.detail,
      testedAtIso: nowIso,
    };
  } catch (err) {
    return {
      providerId: 'google_drive',
      ok: false,
      detail: err instanceof Error ? err.message : 'Kiểm thử Google Drive thất bại.',
      testedAtIso: nowIso,
    };
  }
}

async function verifyGitHubWithDeployWait(
  fileRef: StoredFileRef,
  onProgress?: (msg: string) => void,
): Promise<IntegrityCheckResult> {
  const githubAdapter = storageRegistry.require('github_pages');
  const maxAttempts = 12; // ~96 seconds max wait for GitHub Pages deployment
  const intervalMs = 8000;
  let lastResult: IntegrityCheckResult = {
    ok: false,
    detail: 'Chưa thể xác minh URL GitHub Pages.',
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    lastResult = await githubAdapter.verifyIntegrity(fileRef);
    if (lastResult.ok) return lastResult;
    // Stop immediately on non-404 errors (e.g., SHA-256 mismatch, wrong Content-Type, SSRF block)
    if (lastResult.httpStatus !== 404 || attempt === maxAttempts) {
      return lastResult;
    }
    onProgress?.(
      `GitHub Pages đang triển khai tệp mới (lần ${attempt}/${maxAttempts}, HTTP 404). Tự động kiểm tra lại sau 8 giây...`,
    );
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return lastResult;
}

/**
 * Harmless probe upload + readback + SHA-256 verification on GitHub Pages.
 * Writes ONLY to public/probe/probe_<ts>.jpg and NEVER touches Firestore.
 */
export async function runGitHubPagesProbeTest(
  onProgress?: (msg: string) => void,
): Promise<ProbeTestResult> {
  const nowIso = new Date().toISOString();
  const githubAdapter = storageRegistry.require('github_pages');
  try {
    const status = await githubAdapter.checkStatus();
    if (!status.ready) {
      return {
        providerId: 'github_pages',
        ok: false,
        detail: status.detail,
        testedAtIso: nowIso,
      };
    }
    const probeBlob = buildProbeJpegBlob();
    const probeName = `probe_${Date.now()}.jpg`;
    const fileRef = await githubAdapter.upload(probeBlob, {
      fileName: probeName,
      mimeType: 'image/jpeg',
      targetPath: `public/probe/${probeName}`,
      visibility: 'public',
      assetRole: 'public_display',
      isApprovedForPublish: true,
      metadata: { purpose: 'hybrid_zero_cost_probe' },
    });
    const integrity = await verifyGitHubWithDeployWait(fileRef, onProgress);
    return {
      providerId: 'github_pages',
      ok: integrity.ok,
      fileRef,
      integrity,
      detail: integrity.ok
        ? `Kiểm thử thành công: đã xuất bản ${fileRef.storagePath} và xác nhận URL công khai khớp SHA-256. Không thay đổi Firestore.`
        : `Đã commit tệp thử nghiệm tại ${fileRef.storagePath} nhưng bước đọc lại báo: ${integrity.detail}`,
      testedAtIso: nowIso,
    };
  } catch (err) {
    return {
      providerId: 'github_pages',
      ok: false,
      detail: err instanceof Error ? err.message : 'Kiểm thử GitHub Pages thất bại.',
      testedAtIso: nowIso,
    };
  }
}

export interface PreparedRecoveryAssets {
  driveRef: StoredFileRef;
  githubRef: StoredFileRef;
  publicUrl: string;
  sha256: string;
  sizeBytes: number;
  originalFileName: string;
  mimeType: string;
  verifiedAtIso: string;
}

/**
 * PHASE 1 (Steps 1–6 ONLY — NEVER writes to Firestore!):
 * 1. Verify target Firebase Project ID & Firestore Database ID match expected configuration.
 * 2. Verify BOTH Google Drive (RAM OAuth session) and GitHub Pages (server Secrets) are ready.
 * 3. Re-validate untouched original JPEG via server memory-only validator (ext, MIME, magic bytes, <=1MB, SHA-256).
 * 4. Archive master original (untouched bytes) to Google Drive (01_MASTER_ORIGINALS/recovered) — anti-overwrite.
 * 5. Verify master original integrity on Google Drive (SHA-256 + size).
 * 6. Publish approved public display copy to GitHub Pages (public/recovered) — anti-overwrite, wait & verify SHA-256.
 * STOPS cleanly after Step 6 so admin can review the complete preview before separately confirming any Firestore write.
 */
export async function prepareVerifiedRecoveryAssets(params: {
  record: LiveTargetRecord;
  file: File;
  validation: JpegValidationResult;
  actor: StaffAccount;
  onStep?: (stepText: string) => void;
}): Promise<PreparedRecoveryAssets> {
  const { record, file, validation, actor, onStep } = params;

  // Step 0: Guard against writing assets for an unverified database
  assertExpectedDatabaseConfig(
    firebaseConfig.projectId,
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId,
  );
  assertValidOriginalDocId(record.target.docId);

  // Step 1: Verify Hybrid storage readiness (stops immediately — NO ./storage or Blaze fallback)
  onStep?.('Đang kiểm tra sẵn sàng Google Drive và GitHub Pages...');
  const status = await checkHybridStorageStatus();
  if (!status.googleDrive.ready) {
    throw new Error(`Google Drive chưa sẵn sàng: ${status.googleDrive.detail}`);
  }
  if (!status.githubPages.ready) {
    throw new Error(`GitHub Pages chưa sẵn sàng: ${status.githubPages.detail}`);
  }

  const driveToken = getDriveAccessToken();
  if (!driveToken) {
    throw new Error('Phiên Google Drive không còn trong bộ nhớ RAM. Vui lòng kết nối lại Google Drive.');
  }

  // Step 2: Re-validate exact original bytes on server (memory-only, no disk write)
  onStep?.('Đang xác thực chữ ký nhị phân JPEG và dung lượng trên máy chủ...');
  const serverCheck = await validateJpegOnServer(file);
  const expectedSha256 = serverCheck.sha256 || validation.sha256;

  // Step 3: Archive master original to Google Drive
  onStep?.('Đang lưu trữ bản gốc lên Google Drive (01_MASTER_ORIGINALS)...');
  const driveAdapter = storageRegistry.selectForUpload({
    visibility: 'archive',
    assetRole: 'master_original',
    isApprovedForPublish: false,
  });
  const driveRef = await driveAdapter.upload(file, {
    fileName: record.target.legacyFileName,
    mimeType: 'image/jpeg',
    targetPath: `recovered/${record.target.legacyFileName}`,
    visibility: 'archive',
    assetRole: 'master_original',
    isApprovedForPublish: false,
    legacyUrl: record.currentUrl,
    accessToken: driveToken,
    metadata: {
      collection: record.target.collectionName,
      docId: record.target.docId,
      originalName: file.name,
      recoveredBy: actor.uid,
    },
  });

  // Step 4: Verify master original integrity on Google Drive
  onStep?.('Đang xác minh toàn vẹn SHA-256 của bản gốc trên Google Drive...');
  const driveCheck = await driveAdapter.verifyIntegrity(driveRef, { accessToken: driveToken });
  if (!driveCheck.ok) {
    throw new Error(
      `Xác minh bản gốc trên Google Drive thất bại: ${driveCheck.detail}. Dữ liệu Firestore chưa bị thay đổi.`,
    );
  }

  // Step 5: Publish approved public display copy to GitHub Pages
  onStep?.('Đang xuất bản bản hiển thị công khai lên GitHub Pages...');
  const githubAdapter = storageRegistry.selectForUpload({
    visibility: 'public',
    assetRole: 'public_display',
    isApprovedForPublish: true,
  });
  const githubPath = `public/recovered/${record.target.legacyFileName}`;
  const githubRef = await githubAdapter.upload(file, {
    fileName: record.target.legacyFileName,
    mimeType: 'image/jpeg',
    targetPath: githubPath,
    visibility: 'public',
    assetRole: 'public_display',
    isApprovedForPublish: true,
    legacyUrl: record.currentUrl,
    metadata: {
      collection: record.target.collectionName,
      docId: record.target.docId,
      driveAssetId: driveRef.assetId,
    },
  });

  // Step 6: Verify public URL on GitHub Pages (waits smoothly for Pages build deployment)
  onStep?.('Đang chờ GitHub Pages triển khai và xác nhận toàn vẹn JPEG...');
  const ghCheck = await verifyGitHubWithDeployWait(githubRef, onStep);
  if (!ghCheck.ok || !githubRef.publicUrl) {
    throw new Error(
      `Đã lưu bản gốc lên Drive (${driveRef.externalId}) và commit lên GitHub (${githubRef.storagePath}), nhưng xác minh URL công khai chưa đạt: ${ghCheck.detail}. Firestore CHƯA bị cập nhật để bảo toàn liên kết cũ.`,
    );
  }

  return {
    driveRef,
    githubRef,
    publicUrl: githubRef.publicUrl,
    sha256: expectedSha256,
    sizeBytes: file.size,
    originalFileName: file.name,
    mimeType: 'image/jpeg',
    verifiedAtIso: new Date().toISOString(),
  };
}

/**
 * PHASE 2A (Existing document ONLY): Updates ONLY URL fields on an existing Firestore document.
 * Strictly refuses if document does not exist or database identity does not match.
 */
export async function commitExistingDocumentUrlUpdate(params: {
  record: LiveTargetRecord;
  assets: PreparedRecoveryAssets;
  actor: StaffAccount;
}): Promise<void> {
  const { record, assets, actor } = params;
  assertExpectedDatabaseConfig(
    firebaseConfig.projectId,
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId,
  );
  assertValidOriginalDocId(record.target.docId);

  const docRef = doc(db, record.target.collectionName, record.target.docId);
  const currentSnap = await getDoc(docRef);
  if (!currentSnap.exists()) {
    throw new Error(
      `Không tìm thấy document ${record.target.collectionName}/${record.target.docId} để cập nhật. Vui lòng dùng chế độ tạo mới đúng ID gốc.`,
    );
  }

  if (record.target.collectionName === 'media_items') {
    await updateDoc(docRef, {
      fileUrl: assets.publicUrl,
      thumbnailUrl: assets.publicUrl,
      mimeType: 'image/jpeg',
      fileSizeBytes: assets.sizeBytes,
      updatedAt: serverTimestamp(),
    });
  } else {
    await updateDoc(docRef, {
      avatarUrl: assets.publicUrl,
      updatedAt: serverTimestamp(),
    });
  }

  const safeDriveMeta = sanitizeRefForPersistence({
    externalId: assets.driveRef.externalId,
    sha256: assets.sha256,
  });
  const summary =
    `Khôi phục ảnh (cập nhật URL) "${assets.originalFileName}" (${assets.sizeBytes.toLocaleString('vi-VN')} byte, SHA-256: ${assets.sha256.slice(0, 12)}…) cho ${record.target.collectionName}/${record.target.docId}. Drive: ${String(safeDriveMeta['externalId'])}. GitHub: ${assets.githubRef.storagePath}. URL cũ: ${record.currentUrl}.`.slice(
      0,
      490,
    );
  await logActivitySafe({
    actorUid: actor.uid,
    actorName: actor.displayName,
    actorRole: actor.role,
    action: 'Khôi phục ảnh tư liệu (Hybrid)',
    entityType: record.target.collectionName,
    entityId: record.target.docId,
    result: 'success',
    summary,
  });
}

/**
 * PHASE 2B (Missing document ONLY): Creates a NEW document using the EXACT original Document ID.
 * Strictly refuses to overwrite if the document already exists or if database identity does not match.
 */
export async function commitCreateOriginalDocument(params: {
  record: LiveTargetRecord;
  assets: PreparedRecoveryAssets;
  actor: StaffAccount;
  mediaDraft?: MediaItemCreateDraft;
  committeeDraft?: CommitteeMemberCreateDraft;
}): Promise<void> {
  const { record, assets, actor, mediaDraft, committeeDraft } = params;
  assertExpectedDatabaseConfig(
    firebaseConfig.projectId,
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId,
  );
  assertValidOriginalDocId(record.target.docId);

  const docRef = doc(db, record.target.collectionName, record.target.docId);
  const existingSnap = await getDoc(docRef);
  if (existingSnap.exists()) {
    throw new Error(
      `Document ${record.target.collectionName}/${record.target.docId} đã tồn tại trong Firestore. Đã chặn ghi đè — vui lòng tải lại trạng thái để dùng chế độ cập nhật URL.`,
    );
  }

  if (record.target.collectionName === 'media_items') {
    if (!mediaDraft) {
      throw new Error('Thiếu biểu mẫu metadata bắt buộc cho media_items.');
    }
    const payload = buildMediaItemDocumentPayload({
      draft: mediaDraft,
      publicUrl: assets.publicUrl,
      fileSizeBytes: assets.sizeBytes,
      mimeType: assets.mimeType,
      managerUid: actor.uid,
      managerName: actor.displayName,
      createdAtValue: serverTimestamp(),
      updatedAtValue: serverTimestamp(),
    });
    await setDoc(docRef, payload);
  } else {
    if (!committeeDraft) {
      throw new Error('Thiếu biểu mẫu metadata bắt buộc cho committee_members.');
    }
    const payload = buildCommitteeMemberDocumentPayload({
      draft: committeeDraft,
      avatarUrl: assets.publicUrl,
      createdByUid: actor.uid,
      createdAtValue: serverTimestamp(),
      updatedAtValue: serverTimestamp(),
    });
    await setDoc(docRef, payload);
  }

  const safeDriveMeta = sanitizeRefForPersistence({
    externalId: assets.driveRef.externalId,
    sha256: assets.sha256,
  });
  const summary =
    `Tạo mới đúng ID gốc ${record.target.collectionName}/${record.target.docId} (Hybrid). Ảnh "${assets.originalFileName}" (${assets.sizeBytes.toLocaleString('vi-VN')} byte, SHA-256: ${assets.sha256.slice(0, 12)}…). Drive: ${String(safeDriveMeta['externalId'])}. GitHub: ${assets.githubRef.storagePath}.`.slice(
      0,
      490,
    );
  await logActivitySafe({
    actorUid: actor.uid,
    actorName: actor.displayName,
    actorRole: actor.role,
    action: 'Tạo document khôi phục đúng ID gốc',
    entityType: record.target.collectionName,
    entityId: record.target.docId,
    result: 'success',
    summary,
  });
}
