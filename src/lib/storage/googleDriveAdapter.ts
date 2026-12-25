import { getDriveAccessToken } from './googleDriveAuth.ts';
import type {
  IntegrityCheckResult,
  ProviderStatus,
  StorageAdapter,
  StoredFileRef,
  UploadRequestOptions,
} from './types.ts';
import {
  buildAssetId,
  buildDriveImageDisplayUrl,
  computeSha256HexFromBytes,
  extractGoogleDriveFileId,
  sanitizeStorageFileName,
} from './validators.ts';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

const ROOT_ARCHIVE_FOLDER = 'DINH_MY_THO_DIGITAL_ARCHIVE';

const ZONE_FOLDER_MAP = {
  master_original: '01_MASTER_ORIGINALS',
  archive: '01_MASTER_ORIGINALS',
  internal: '02_INTERNAL_DOCS',
  pending: '03_PENDING_SUBMISSIONS',
  backup: '04_BACKUPS',
  public: '05_PUBLIC_MIRROR',
} as const;

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function resolveDriveToken(explicitToken?: string): string {
  const token = explicitToken || getDriveAccessToken();
  if (!token) {
    throw new Error(
      'Chưa kết nối Google Drive trong phiên làm việc này. Vui lòng bấm "Kết nối Google Drive" để cấp quyền lưu trữ tạm thời (scope drive.file).',
    );
  }
  return token;
}

function resolveTargetSubfolder(opts: Pick<UploadRequestOptions, 'visibility' | 'assetRole'>): string {
  if (opts.assetRole === 'backup') return ZONE_FOLDER_MAP.backup;
  if (opts.assetRole === 'master_original' || opts.visibility === 'archive') {
    return ZONE_FOLDER_MAP.master_original;
  }
  if (opts.visibility === 'internal') return ZONE_FOLDER_MAP.internal;
  if (opts.visibility === 'pending') return ZONE_FOLDER_MAP.pending;
  return ZONE_FOLDER_MAP.public;
}

async function findOrCreateFolder(
  name: string,
  token: string,
  parentId?: string,
): Promise<string> {
  const parts = [
    `name = '${escapeDriveQueryValue(name)}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    `trashed = false`,
  ];
  if (parentId) {
    parts.push(`'${escapeDriveQueryValue(parentId)}' in parents`);
  }
  const q = encodeURIComponent(parts.join(' and '));
  const listResp = await fetch(
    `${DRIVE_API_BASE}/files?q=${q}&fields=files(id,name)&pageSize=5`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (listResp.status === 401) {
    throw new Error('Phiên Google Drive đã hết hạn (HTTP 401). Vui lòng kết nối lại Google Drive.');
  }
  if (!listResp.ok) {
    throw new Error(`Không thể tra cứu thư mục Google Drive (HTTP ${listResp.status}).`);
  }
  const listData = (await listResp.json()) as { files?: Array<{ id: string; name: string }> };
  if (listData.files && listData.files.length > 0) {
    return listData.files[0].id;
  }

  const createResp = await fetch(`${DRIVE_API_BASE}/files?fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  if (!createResp.ok) {
    throw new Error(`Không thể tạo thư mục "${name}" trên Google Drive (HTTP ${createResp.status}).`);
  }
  const created = (await createResp.json()) as { id: string };
  return created.id;
}

async function checkFileExistsInFolder(
  fileName: string,
  folderId: string,
  token: string,
): Promise<{ exists: boolean; fileId?: string }> {
  const q = encodeURIComponent(
    `name = '${escapeDriveQueryValue(fileName)}' and '${escapeDriveQueryValue(folderId)}' in parents and trashed = false`,
  );
  const resp = await fetch(`${DRIVE_API_BASE}/files?q=${q}&fields=files(id,name)&pageSize=2`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    throw new Error(`Không thể kiểm tra trùng lặp tệp trên Google Drive (HTTP ${resp.status}).`);
  }
  const data = (await resp.json()) as { files?: Array<{ id: string }> };
  if (data.files && data.files.length > 0) {
    return { exists: true, fileId: data.files[0].id };
  }
  return { exists: false };
}

export class GoogleDriveStorageAdapter implements StorageAdapter {
  readonly providerId = 'google_drive' as const;
  readonly supportsPublicDelivery = false; // Master/private vault; public display routes via GitHub Pages
  readonly supportsPrivateStorage = true;

  async checkStatus(opts?: { accessToken?: string }): Promise<ProviderStatus> {
    const nowIso = new Date().toISOString();
    const token = opts?.accessToken || getDriveAccessToken();
    if (!token) {
      return {
        providerId: this.providerId,
        ready: false,
        label: 'Google Drive (Kho gốc & Nội bộ)',
        detail: 'Chưa kết nối Google Drive trong phiên này (scope tối thiểu drive.file, token chỉ giữ trong RAM).',
        missingConfig: ['Google Drive OAuth session'],
        checkedAtIso: nowIso,
      };
    }

    try {
      // /files?pageSize=1 is strictly compatible with minimal drive.file scope
      // (whereas /about may return HTTP 403 under drive.file alone).
      const filesResp = await fetch(`${DRIVE_API_BASE}/files?pageSize=1&fields=files(id)`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (filesResp.status === 401) {
        return {
          providerId: this.providerId,
          ready: false,
          label: 'Google Drive (Kho gốc & Nội bộ)',
          detail: 'Mã truy cập Google Drive đã hết hạn (HTTP 401). Vui lòng kết nối lại.',
          checkedAtIso: nowIso,
        };
      }
      if (!filesResp.ok) {
        let reason = '';
        let statusText = '';
        let rawMessage = '';
        try {
          const errJson = (await filesResp.json()) as {
            error?: {
              status?: string;
              message?: string;
              errors?: Array<{ reason?: string; message?: string }>;
            };
          };
          statusText = errJson.error?.status || '';
          reason = errJson.error?.errors?.[0]?.reason || '';
          rawMessage = errJson.error?.message || '';
        } catch {
          // ignore non-JSON body
        }

        const combined = `${reason} ${statusText} ${rawMessage}`.toLowerCase();
        let detail = `Không thể truy vấn Google Drive API (HTTP ${filesResp.status}${reason || statusText ? ` · ${reason || statusText}` : ''}).`;
        if (
          combined.includes('accessnotconfigured') ||
          combined.includes('service_disabled') ||
          combined.includes('has not been used in project') ||
          combined.includes('is disabled')
        ) {
          detail =
            'Google Drive API chưa được bật trên dự án Google Cloud gen-lang-client-0836046342 (558131428898). Vui lòng vào Google Cloud Console → APIs & Services → Library → tìm "Google Drive API" và bấm Enable, chờ 1–2 phút rồi kết nối lại.';
        } else if (
          combined.includes('insufficientpermissions') ||
          combined.includes('access_token_scope_insufficient') ||
          combined.includes('insufficient authentication scopes')
        ) {
          detail =
            'Phiên đăng nhập chưa được cấp quyền Google Drive (drive.file). Vui lòng bấm "Kết nối lại Google Drive" và đảm bảo tick chọn quyền Google Drive trên cửa sổ xác thực Google.';
        }

        return {
          providerId: this.providerId,
          ready: false,
          label: 'Google Drive (Kho gốc & Nội bộ)',
          detail,
          checkedAtIso: nowIso,
        };
      }

      // Best-effort quota/email enrichment (ignore 403 if restricted by drive.file scope)
      let email = '';
      let quotaText = 'Quyền tối thiểu drive.file (chỉ truy cập tệp do ứng dụng tạo).';
      try {
        const aboutResp = await fetch(`${DRIVE_API_BASE}/about?fields=storageQuota,user(emailAddress)`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (aboutResp.ok) {
          const data = (await aboutResp.json()) as {
            user?: { emailAddress?: string };
            storageQuota?: { limit?: string; usage?: string };
          };
          email = data.user?.emailAddress || '';
          const limitBytes = Number(data.storageQuota?.limit || 0);
          const usageBytes = Number(data.storageQuota?.usage || 0);
          if (limitBytes > 0) {
            quotaText = `Đã dùng ${(usageBytes / (1024 ** 3)).toFixed(2)} / ${(limitBytes / (1024 ** 3)).toFixed(1)} GB.`;
          }
        }
      } catch {
        // Optional enrichment failure does not block Drive readiness
      }

      return {
        providerId: this.providerId,
        ready: true,
        label: 'Google Drive (Kho gốc & Nội bộ)',
        detail: `Đã kết nối${email ? ` (${email})` : ''} với scope drive.file. ${quotaText}`,
        checkedAtIso: nowIso,
      };
    } catch {
      return {
        providerId: this.providerId,
        ready: false,
        label: 'Google Drive (Kho gốc & Nội bộ)',
        detail: 'Lỗi mạng khi kiểm tra kết nối Google Drive API.',
        checkedAtIso: nowIso,
      };
    }
  }

  async upload(file: File | Blob, opts: UploadRequestOptions): Promise<StoredFileRef> {
    const token = resolveDriveToken(opts.accessToken);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const sha256 = await computeSha256HexFromBytes(bytes);
    const mimeType = opts.mimeType || file.type || 'application/octet-stream';
    const cleanName = sanitizeStorageFileName(opts.fileName);
    const assetId = buildAssetId('drv');

    const rootFolderId = await findOrCreateFolder(ROOT_ARCHIVE_FOLDER, token);
    const zoneFolderName = resolveTargetSubfolder(opts);
    const zoneFolderId = await findOrCreateFolder(zoneFolderName, token, rootFolderId);

    // Optional subfolder path segment (e.g., "recovered" or "probe")
    const pathParts = opts.targetPath
      .split('/')
      .map((s) => sanitizeStorageFileName(s))
      .filter((s) => s && s !== cleanName);
    let targetFolderId = zoneFolderId;
    for (const seg of pathParts) {
      targetFolderId = await findOrCreateFolder(seg, token, targetFolderId);
    }

    // Refuse overwrite by default to protect original heritage files
    const dup = await checkFileExistsInFolder(cleanName, targetFolderId, token);
    if (dup.exists) {
      throw new Error(
        `Tệp "${cleanName}" đã tồn tại trong thư mục ${ROOT_ARCHIVE_FOLDER}/${zoneFolderName}. Hệ thống từ chối ghi đè bản gốc (ID hiện có: ${dup.fileId}).`,
      );
    }

    const appProperties: Record<string, string> = {
      assetId,
      sha256,
      visibility: opts.visibility,
      assetRole: opts.assetRole,
      isApprovedForPublish: String(opts.isApprovedForPublish),
    };
    if (opts.legacyUrl) appProperties['legacyUrl'] = opts.legacyUrl.slice(0, 110);
    if (opts.metadata) {
      for (const [k, v] of Object.entries(opts.metadata).slice(0, 10)) {
        appProperties[k.slice(0, 40)] = String(v).slice(0, 110);
      }
    }

    const metadataPayload = {
      name: cleanName,
      mimeType,
      parents: [targetFolderId],
      description: `Đình Thần Mỹ Thọ Digital Archive | ${opts.assetRole} | SHA-256: ${sha256}`,
      appProperties,
    };

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadataPayload)], { type: 'application/json' }));
    form.append('file', new Blob([bytes], { type: mimeType }), cleanName);

    const uploadResp = await fetch(
      `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,sha256Checksum,webViewLink`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      },
    );

    if (uploadResp.status === 401) {
      throw new Error('Phiên Google Drive đã hết hạn (HTTP 401). Vui lòng kết nối lại Google Drive.');
    }
    if (!uploadResp.ok) {
      throw new Error(`Không thể tải tệp lên Google Drive (HTTP ${uploadResp.status}).`);
    }

    const uploaded = (await uploadResp.json()) as {
      id: string;
      name: string;
      mimeType?: string;
      size?: string;
      sha256Checksum?: string;
      webViewLink?: string;
    };

    if (uploaded.sha256Checksum && uploaded.sha256Checksum.toLowerCase() !== sha256.toLowerCase()) {
      throw new Error(
        `Cảnh báo toàn vẹn: SHA-256 trên Google Drive (${uploaded.sha256Checksum}) không khớp với tệp gốc (${sha256}).`,
      );
    }

    const logicalPath = [ROOT_ARCHIVE_FOLDER, zoneFolderName, ...pathParts, uploaded.name].join('/');

    return {
      assetId,
      provider: this.providerId,
      assetRole: opts.assetRole,
      storagePath: logicalPath,
      externalId: uploaded.id,
      driveViewUrl: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
      originalFileName: cleanName,
      mimeType: uploaded.mimeType || mimeType,
      sizeBytes: uploaded.size ? Number(uploaded.size) : bytes.byteLength,
      sha256,
      visibility: opts.visibility,
      isApprovedForPublish: opts.isApprovedForPublish,
      legacyUrl: opts.legacyUrl,
      createdAtIso: new Date().toISOString(),
    };
  }

  resolveReadUrl(refOrUrl: string, opts?: { maxWidth?: number }): string {
    const id = extractGoogleDriveFileId(refOrUrl);
    if (!id) return refOrUrl;
    return buildDriveImageDisplayUrl(id, opts?.maxWidth ?? 1600);
  }

  async verifyIntegrity(ref: StoredFileRef, opts?: { accessToken?: string }): Promise<IntegrityCheckResult> {
    const token = resolveDriveToken(opts?.accessToken);
    const metaResp = await fetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(ref.externalId)}?fields=id,name,mimeType,size,sha256Checksum,trashed`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!metaResp.ok) {
      return {
        ok: false,
        httpStatus: metaResp.status,
        detail: `Không thể đọc metadata tệp từ Google Drive (HTTP ${metaResp.status}).`,
      };
    }
    const meta = (await metaResp.json()) as {
      id: string;
      mimeType?: string;
      size?: string;
      sha256Checksum?: string;
      trashed?: boolean;
    };
    if (meta.trashed) {
      return { ok: false, detail: 'Tệp đang nằm trong thùng rác Google Drive.' };
    }
    const remoteSize = meta.size ? Number(meta.size) : undefined;
    if (remoteSize !== undefined && remoteSize !== ref.sizeBytes) {
      return {
        ok: false,
        httpStatus: 200,
        sizeBytes: remoteSize,
        sha256Match: false,
        detail: `Dung lượng trên Drive (${remoteSize} byte) khác với bản gốc (${ref.sizeBytes} byte).`,
      };
    }
    let sha256Match = true;
    if (meta.sha256Checksum) {
      sha256Match = meta.sha256Checksum.toLowerCase() === ref.sha256.toLowerCase();
    } else {
      const binResp = await fetch(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(ref.externalId)}?alt=media`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!binResp.ok) {
        return {
          ok: false,
          httpStatus: binResp.status,
          detail: `Không thể đọc lại nội dung tệp từ Google Drive để kiểm tra SHA-256 (HTTP ${binResp.status}).`,
        };
      }
      const downloaded = new Uint8Array(await binResp.arrayBuffer());
      const actualSha = await computeSha256HexFromBytes(downloaded);
      sha256Match = actualSha.toLowerCase() === ref.sha256.toLowerCase();
    }

    return {
      ok: sha256Match,
      httpStatus: 200,
      contentType: meta.mimeType,
      sizeBytes: remoteSize,
      sha256Match,
      detail: sha256Match
        ? `Xác minh thành công trên Google Drive (HTTP 200, SHA-256 khớp).`
        : `Lỗi toàn vẹn: SHA-256 trên Google Drive không khớp bản gốc.`,
    };
  }

  /**
   * Moves a Drive file to Trash (never permanently deletes silently).
   * Callers MUST present a ConfirmModal before invoking this method.
   */
  async delete(ref: StoredFileRef, opts?: { accessToken?: string }): Promise<void> {
    const token = resolveDriveToken(opts?.accessToken);
    const resp = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(ref.externalId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed: true }),
    });
    if (!resp.ok) {
      throw new Error(`Không thể chuyển tệp vào thùng rác Google Drive (HTTP ${resp.status}).`);
    }
  }
}
