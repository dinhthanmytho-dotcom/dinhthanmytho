import { authFetch } from '../firebase.ts';
import type {
  IntegrityCheckResult,
  ProviderStatus,
  StorageAdapter,
  StoredFileRef,
  UploadRequestOptions,
} from './types.ts';
import {
  assertGitHubPublishAllowed,
  buildAssetId,
  computeSha256HexFromBytes,
  sanitizeStorageFileName,
} from './validators.ts';

interface GitHubStatusApiResponse {
  ready: boolean;
  label: string;
  detail: string;
  missingConfig?: string[];
  owner?: string;
  repo?: string;
  branch?: string;
  pagesBaseUrl?: string;
  checkedAtIso: string;
}

interface GitHubPublishApiResponse {
  ok: boolean;
  storagePath: string;
  commitSha: string;
  blobSha: string;
  publicUrl: string;
  sizeBytes: number;
  sha256: string;
  mimeType: string;
  error?: string;
}

export class GitHubPagesStorageAdapter implements StorageAdapter {
  readonly providerId = 'github_pages' as const;
  readonly supportsPublicDelivery = true;
  readonly supportsPrivateStorage = false; // Public media repository ONLY

  async checkStatus(): Promise<ProviderStatus> {
    const nowIso = new Date().toISOString();
    try {
      const resp = await authFetch('/api/storage/github/status');
      const data = (await resp.json()) as GitHubStatusApiResponse & { error?: string };
      if (!resp.ok) {
        return {
          providerId: this.providerId,
          ready: false,
          label: 'GitHub Pages (Hiển thị công khai)',
          detail: data.error || `Không thể kiểm tra cấu hình GitHub (HTTP ${resp.status}).`,
          checkedAtIso: nowIso,
        };
      }
      return {
        providerId: this.providerId,
        ready: data.ready,
        label: data.label || 'GitHub Pages (Hiển thị công khai)',
        detail: data.detail,
        missingConfig: data.missingConfig,
        checkedAtIso: data.checkedAtIso || nowIso,
      };
    } catch {
      return {
        providerId: this.providerId,
        ready: false,
        label: 'GitHub Pages (Hiển thị công khai)',
        detail: 'Chưa thể kiểm tra trạng thái GitHub proxy (yêu cầu đăng nhập quản trị).',
        checkedAtIso: nowIso,
      };
    }
  }

  async upload(file: File | Blob, opts: UploadRequestOptions): Promise<StoredFileRef> {
    // Client-side hard gate BEFORE touching network (server also enforces independently)
    assertGitHubPublishAllowed(opts);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const sha256 = await computeSha256HexFromBytes(bytes);
    const mimeType = opts.mimeType || file.type || 'application/octet-stream';
    const cleanName = sanitizeStorageFileName(opts.fileName);
    const assetId = buildAssetId('ghp');

    const formData = new FormData();
    formData.append('file', new Blob([bytes], { type: mimeType }), cleanName);
    formData.append('targetPath', opts.targetPath);
    formData.append('visibility', opts.visibility);
    formData.append('assetRole', opts.assetRole);
    formData.append('isApprovedForPublish', String(opts.isApprovedForPublish));
    formData.append('expectedSha256', sha256);
    if (opts.legacyUrl) formData.append('legacyUrl', opts.legacyUrl);
    if (opts.metadata) {
      formData.append('metadataJson', JSON.stringify(opts.metadata));
    }

    const resp = await authFetch('/api/storage/github/publish', {
      method: 'POST',
      body: formData,
    });
    const rawText = await resp.text();
    let data: Partial<GitHubPublishApiResponse> = {};
    try {
      data = rawText ? (JSON.parse(rawText) as Partial<GitHubPublishApiResponse>) : {};
    } catch {
      if (resp.status === 413) {
        throw new Error('Dung lượng ảnh vượt quá giới hạn nhận tệp của máy chủ (tối đa ~4 MB mỗi ảnh trên Vercel). Hệ thống đã cố nén nhưng ảnh vẫn quá lớn.');
      }
      if (resp.status >= 500) {
        throw new Error(`Máy chủ xuất bản ảnh đang gặp sự cố (HTTP ${resp.status}). Nếu đang dùng Vercel, hãy đồng bộ mã nguồn mới nhất lên GitHub và kiểm tra biến môi trường GITHUB_TOKEN.`);
      }
      throw new Error(`Phản hồi máy chủ khi tải ảnh không hợp lệ (HTTP ${resp.status}).`);
    }
    if (!resp.ok || !data.ok) {
      if (resp.status === 413) {
        throw new Error('Dung lượng ảnh vượt quá giới hạn nhận tệp của máy chủ (tối đa ~4 MB mỗi ảnh).');
      }
      throw new Error(
        data.error || `Không thể xuất bản tệp lên kho GitHub Pages công khai (HTTP ${resp.status}).`,
      );
    }

    return {
      assetId,
      provider: this.providerId,
      assetRole: opts.assetRole,
      storagePath: data.storagePath || opts.targetPath,
      externalId: data.blobSha || data.commitSha || '',
      publicUrl: data.publicUrl || '',
      originalFileName: cleanName,
      mimeType: data.mimeType || mimeType,
      sizeBytes: data.sizeBytes || bytes.byteLength,
      sha256: data.sha256 || sha256,
      visibility: 'public',
      isApprovedForPublish: true,
      legacyUrl: opts.legacyUrl,
      createdAtIso: new Date().toISOString(),
    };
  }

  resolveReadUrl(refOrUrl: string): string {
    return refOrUrl;
  }

  async verifyIntegrity(ref: StoredFileRef): Promise<IntegrityCheckResult> {
    if (!ref.publicUrl) {
      return { ok: false, detail: 'Bản ghi GitHub Pages chưa có URL công khai để xác minh.' };
    }
    try {
      const resp = await authFetch('/api/storage/github/verify', {
        method: 'POST',
        body: JSON.stringify({
          publicUrl: ref.publicUrl,
          expectedSha256: ref.sha256,
          expectedSizeBytes: ref.sizeBytes,
          expectedMimeType: ref.mimeType,
        }),
      });
      const data = (await resp.json()) as IntegrityCheckResult & { error?: string };
      if (!resp.ok) {
        return {
          ok: false,
          httpStatus: data.httpStatus || resp.status,
          detail: data.error || data.detail || 'Xác minh URL công khai GitHub Pages thất bại.',
        };
      }
      return data;
    } catch {
      return {
        ok: false,
        detail: 'Không thể kết nối máy chủ để xác minh tệp trên GitHub Pages.',
      };
    }
  }
}
