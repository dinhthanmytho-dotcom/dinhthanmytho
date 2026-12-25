import type { StorageProviderId, UploadRequestOptions } from './types.ts';

export const DRIVE_OAUTH_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const FORBIDDEN_PUBLIC_PATH_SEGMENTS = new Set([
  'internal',
  'pending',
  'private',
  'archive',
  'pii',
  'submissions',
  'community_submissions',
  'staff',
  'staff_accounts',
  'staff_invites',
  'backup',
  'backups',
  'logs',
  'activity_logs',
  'backup_logs',
]);

export function buildAssetId(prefix = 'ast'): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function sanitizeStorageFileName(fileName: string): string {
  const base = fileName.trim().replace(/^.*[\\/]/, '');
  const cleaned = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^\.+/, '');
  return cleaned.slice(0, 140) || `file_${Date.now()}`;
}

export function isSafeRepoPath(rawPath: string): boolean {
  if (!rawPath || typeof rawPath !== 'string') return false;
  if (rawPath.length > 260) return false;
  if (rawPath.startsWith('/') || rawPath.endsWith('/')) return false;
  if (rawPath.includes('\\') || rawPath.includes('..') || rawPath.includes('//')) return false;
  if (!/^[a-zA-Z0-9/_.-]+$/.test(rawPath)) return false;

  const segments = rawPath.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || seg.startsWith('.')) {
      return false;
    }
  }
  return true;
}

/**
 * Hard security gate for GitHub Pages public repository.
 * Refuses any file that is not explicitly public + approved for publishing,
 * or targets any private/internal/pending/PII directory segment.
 */
export function assertGitHubPublishAllowed(
  opts: Pick<UploadRequestOptions, 'visibility' | 'isApprovedForPublish' | 'targetPath' | 'assetRole'>,
): void {
  if (opts.visibility !== 'public') {
    throw new Error(
      `Từ chối đưa tệp lên GitHub công khai: visibility phải là "public" (hiện tại: "${opts.visibility}").`,
    );
  }
  if (!opts.isApprovedForPublish) {
    throw new Error(
      'Từ chối đưa tệp lên GitHub công khai: bản ghi chưa được phê duyệt xuất bản (isApprovedForPublish = false).',
    );
  }
  if (opts.assetRole === 'master_original' || opts.assetRole === 'backup') {
    throw new Error(
      `Từ chối đưa tệp vai trò "${opts.assetRole}" lên GitHub công khai. Bản gốc và bản sao lưu bắt buộc lưu trên Google Drive.`,
    );
  }
  if (!isSafeRepoPath(opts.targetPath)) {
    throw new Error(`Đường dẫn đích trên GitHub không hợp lệ hoặc không an toàn: "${opts.targetPath}".`);
  }
  const lowerSegments = opts.targetPath.toLowerCase().split('/');
  for (const seg of lowerSegments) {
    if (FORBIDDEN_PUBLIC_PATH_SEGMENTS.has(seg)) {
      throw new Error(
        `Từ chối đường dẫn chứa vùng nội bộ/nhạy cảm ("${seg}") trên kho GitHub công khai.`,
      );
    }
  }
}

export function hasJpegMagicBytesArray(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export async function computeSha256HexFromBytes(data: Uint8Array | ArrayBuffer): Promise<string> {
  const view = data instanceof Uint8Array ? data : new Uint8Array(data);
  // Copy into a clean ArrayBuffer slice to satisfy strict TypeScript BufferSource typing
  const cleanBuffer = new ArrayBuffer(view.byteLength);
  new Uint8Array(cleanBuffer).set(view);
  const hashBuf = await globalThis.crypto.subtle.digest('SHA-256', cleanBuffer);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (u.hostname.endsWith('youtube.com') || u.hostname.endsWith('youtube-nocookie.com')) {
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v') || '';
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  if (!rawUrl) return null;
  if (/^[a-zA-Z0-9_-]{20,}$/.test(rawUrl.trim()) && !rawUrl.includes('/') && !rawUrl.includes('.')) {
    return rawUrl.trim();
  }
  try {
    const u = new URL(rawUrl);
    if (u.hostname === 'drive.google.com') {
      const idParam = u.searchParams.get('id');
      if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) return idParam;
      const match = /\/file\/d\/([a-zA-Z0-9_-]{10,})/.exec(u.pathname);
      if (match) return match[1];
    }
    if (u.hostname === 'lh3.googleusercontent.com') {
      const match = /\/d\/([a-zA-Z0-9_-]{10,})/.exec(u.pathname);
      if (match) return match[1];
    }
    return null;
  } catch {
    return null;
  }
}

export function buildDriveImageDisplayUrl(fileId: string, maxWidth = 1600): string {
  const safeId = encodeURIComponent(fileId.trim());
  const width = Math.max(200, Math.min(2400, Math.round(maxWidth)));
  return `https://drive.google.com/thumbnail?id=${safeId}&sz=w${width}`;
}

export function classifyStorageUrl(url: string): StorageProviderId {
  const trimmed = (url || '').trim();
  if (!trimmed) return 'legacy_local';
  if (trimmed.startsWith('/assets/aistudio/') || trimmed.startsWith('/assets/')) {
    return 'bundled_static';
  }
  if (trimmed.startsWith('/uploads/public/') || trimmed.startsWith('/api/files/private/')) {
    return 'legacy_local';
  }
  if (extractYouTubeVideoId(trimmed)) {
    return 'youtube_embed';
  }
  try {
    const u = new URL(trimmed);
    if (u.hostname.endsWith('.github.io') || u.hostname === 'cdn.jsdelivr.net') {
      return 'github_pages';
    }
    if (u.hostname === 'drive.google.com' || u.hostname === 'lh3.googleusercontent.com') {
      return 'google_drive';
    }
  } catch {
    // Non-URL relative string
  }
  return 'legacy_local';
}

/**
 * Resolves any legacy or new provider URL into a browser-compatible display URL
 * without mutating the underlying stored URL string.
 */
export function resolveCompatibleDisplayUrl(rawUrl: string, opts?: { maxWidth?: number }): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';

  const provider = classifyStorageUrl(trimmed);
  if (provider === 'bundled_static' || provider === 'github_pages') {
    return trimmed;
  }
  if (provider === 'youtube_embed') {
    const id = extractYouTubeVideoId(trimmed);
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : trimmed;
  }
  if (provider === 'google_drive') {
    const id = extractGoogleDriveFileId(trimmed);
    if (!id) return trimmed;
    // Upgrade legacy broken uc?export=view URLs to thumbnail endpoint
    if (trimmed.includes('uc?export=view') || trimmed.includes('uc?id=')) {
      return buildDriveImageDisplayUrl(id, opts?.maxWidth ?? 1600);
    }
    return trimmed;
  }
  return trimmed;
}

export function sanitizeRefForPersistence<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const forbiddenKeys = new Set([
    'accessToken',
    'access_token',
    'refreshToken',
    'refresh_token',
    'token',
    'githubToken',
    'GITHUB_TOKEN',
    'secret',
    'authorization',
  ]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (forbiddenKeys.has(k) || v === undefined) continue;
    out[k] = v;
  }
  return out;
}
