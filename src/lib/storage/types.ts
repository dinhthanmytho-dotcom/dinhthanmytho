export type StorageProviderId =
  | 'github_pages'
  | 'google_drive'
  | 'youtube_embed'
  | 'bundled_static'
  | 'legacy_local';

export type StorageVisibility = 'public' | 'internal' | 'pending' | 'archive';

export type AssetRole =
  | 'master_original'
  | 'public_display'
  | 'thumbnail'
  | 'backup'
  | 'video_embed';

export interface StoredFileRef {
  assetId: string;
  provider: StorageProviderId;
  assetRole: AssetRole;
  storagePath: string;
  externalId: string;
  publicUrl?: string;
  driveViewUrl?: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  visibility: StorageVisibility;
  isApprovedForPublish: boolean;
  legacyUrl?: string;
  createdAtIso: string;
}

export interface UploadRequestOptions {
  visibility: StorageVisibility;
  assetRole: AssetRole;
  isApprovedForPublish: boolean;
  targetPath: string;
  fileName: string;
  mimeType?: string;
  metadata?: Record<string, string>;
  legacyUrl?: string;
  accessToken?: string;
  allowOverwrite?: false;
  onProgress?: (percent: number) => void;
}

export interface IntegrityCheckResult {
  ok: boolean;
  httpStatus?: number;
  contentType?: string;
  sizeBytes?: number;
  sha256Match?: boolean;
  detail: string;
}

export interface ProviderStatus {
  providerId: StorageProviderId;
  ready: boolean;
  label: string;
  detail: string;
  missingConfig?: string[];
  checkedAtIso: string;
}

export interface StorageAdapter {
  readonly providerId: StorageProviderId;
  readonly supportsPublicDelivery: boolean;
  readonly supportsPrivateStorage: boolean;
  checkStatus(opts?: { accessToken?: string }): Promise<ProviderStatus>;
  upload(file: File | Blob, opts: UploadRequestOptions): Promise<StoredFileRef>;
  resolveReadUrl(refOrUrl: string, opts?: { maxWidth?: number }): string;
  verifyIntegrity(ref: StoredFileRef, opts?: { accessToken?: string }): Promise<IntegrityCheckResult>;
  delete?(ref: StoredFileRef, opts?: { accessToken?: string }): Promise<void>;
}
