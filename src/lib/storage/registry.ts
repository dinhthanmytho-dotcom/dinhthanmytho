import { GitHubPagesStorageAdapter } from './githubPagesAdapter.ts';
import { GoogleDriveStorageAdapter } from './googleDriveAdapter.ts';
import type {
  AssetRole,
  ProviderStatus,
  StorageAdapter,
  StorageProviderId,
  StorageVisibility,
} from './types.ts';
import { classifyStorageUrl, resolveCompatibleDisplayUrl } from './validators.ts';
import { YouTubeEmbedAdapter } from './youtubeAdapter.ts';

export class StorageAdapterRegistry {
  private readonly adapters = new Map<StorageProviderId, StorageAdapter>();

  register(adapter: StorageAdapter): void {
    this.adapters.set(adapter.providerId, adapter);
  }

  get(providerId: StorageProviderId): StorageAdapter | undefined {
    return this.adapters.get(providerId);
  }

  require(providerId: StorageProviderId): StorageAdapter {
    const adapter = this.adapters.get(providerId);
    if (!adapter) {
      throw new Error(`Chưa đăng ký StorageAdapter cho nhà cung cấp "${providerId}".`);
    }
    return adapter;
  }

  listRegisteredIds(): StorageProviderId[] {
    return Array.from(this.adapters.keys());
  }

  /**
   * Hybrid Zero-Cost routing policy:
   * - Video embeds -> YouTube
   * - Public approved display assets/thumbnails -> GitHub Pages
   * - Master originals, internal docs, pending submissions, archive, backups -> Google Drive
   */
  selectForUpload(params: {
    visibility: StorageVisibility;
    assetRole: AssetRole;
    isApprovedForPublish: boolean;
  }): StorageAdapter {
    if (params.assetRole === 'video_embed') {
      return this.require('youtube_embed');
    }
    if (
      params.visibility === 'public' &&
      params.isApprovedForPublish &&
      (params.assetRole === 'public_display' || params.assetRole === 'thumbnail')
    ) {
      return this.require('github_pages');
    }
    return this.require('google_drive');
  }

  resolveDisplayUrl(rawUrl: string, opts?: { maxWidth?: number }): string {
    const provider = classifyStorageUrl(rawUrl);
    const adapter = this.adapters.get(provider);
    if (adapter) {
      return adapter.resolveReadUrl(rawUrl, opts);
    }
    return resolveCompatibleDisplayUrl(rawUrl, opts);
  }

  async checkAllStatuses(opts?: { driveAccessToken?: string }): Promise<ProviderStatus[]> {
    const checks: Promise<ProviderStatus>[] = [];
    for (const adapter of this.adapters.values()) {
      checks.push(
        adapter.providerId === 'google_drive'
          ? adapter.checkStatus({ accessToken: opts?.driveAccessToken })
          : adapter.checkStatus(),
      );
    }
    return Promise.all(checks);
  }
}

export function createHybridStorageRegistry(): StorageAdapterRegistry {
  const registry = new StorageAdapterRegistry();
  registry.register(new GoogleDriveStorageAdapter());
  registry.register(new GitHubPagesStorageAdapter());
  registry.register(new YouTubeEmbedAdapter());
  return registry;
}

export const storageRegistry = createHybridStorageRegistry();

export function resolveCompatibleUrl(rawUrl: string, opts?: { maxWidth?: number }): string {
  return storageRegistry.resolveDisplayUrl(rawUrl, opts);
}
