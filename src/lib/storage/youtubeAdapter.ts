import type {
  IntegrityCheckResult,
  ProviderStatus,
  StorageAdapter,
  StoredFileRef,
  UploadRequestOptions,
} from './types.ts';
import { extractYouTubeVideoId } from './validators.ts';

export class YouTubeEmbedAdapter implements StorageAdapter {
  readonly providerId = 'youtube_embed' as const;
  readonly supportsPublicDelivery = true;
  readonly supportsPrivateStorage = false;

  async checkStatus(): Promise<ProviderStatus> {
    return {
      providerId: this.providerId,
      ready: true,
      label: 'YouTube Embed (Video lễ hội & tư liệu)',
      detail: 'Sẵn sàng nhúng video qua miền youtube-nocookie.com (0 đồng, không tốn dung lượng Drive/GitHub).',
      checkedAtIso: new Date().toISOString(),
    };
  }

  async upload(_file: File | Blob, _opts: UploadRequestOptions): Promise<StoredFileRef> {
    throw new Error(
      'YouTube adapter chỉ dùng để liên kết/nhúng URL video đã tải lên kênh chính thức của Đình Thần Mỹ Thọ.',
    );
  }

  resolveReadUrl(refOrUrl: string): string {
    const id = extractYouTubeVideoId(refOrUrl);
    if (id) {
      return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    return refOrUrl;
  }

  async verifyIntegrity(ref: StoredFileRef): Promise<IntegrityCheckResult> {
    const id = extractYouTubeVideoId(ref.publicUrl || ref.externalId);
    return {
      ok: Boolean(id),
      detail: id
        ? `Liên kết YouTube hợp lệ (ID: ${id}).`
        : 'Đường dẫn hoặc mã video YouTube không hợp lệ.',
    };
  }
}
