import assert from 'node:assert/strict';
import test from 'node:test';
import { StorageAdapterRegistry } from './registry.ts';
import type {
  IntegrityCheckResult,
  ProviderStatus,
  StorageAdapter,
  StoredFileRef,
  UploadRequestOptions,
} from './types.ts';
import {
  assertGitHubPublishAllowed,
  classifyStorageUrl,
  computeSha256HexFromBytes,
  extractGoogleDriveFileId,
  extractYouTubeVideoId,
  hasJpegMagicBytesArray,
  isSafeRepoPath,
  resolveCompatibleDisplayUrl,
  sanitizeRefForPersistence,
  sanitizeStorageFileName,
} from './validators.ts';

function makeFakeAdapter(id: StorageAdapter['providerId']): StorageAdapter {
  return {
    providerId: id,
    supportsPublicDelivery: id !== 'google_drive',
    supportsPrivateStorage: id === 'google_drive',
    async checkStatus(): Promise<ProviderStatus> {
      return {
        providerId: id,
        ready: true,
        label: id,
        detail: 'ok',
        checkedAtIso: new Date().toISOString(),
      };
    },
    async upload(_file: File | Blob, opts: UploadRequestOptions): Promise<StoredFileRef> {
      return {
        assetId: 'ast_test',
        provider: id,
        assetRole: opts.assetRole,
        storagePath: opts.targetPath,
        externalId: 'ext_test',
        publicUrl: opts.visibility === 'public' ? `https://example.com/${opts.targetPath}` : undefined,
        originalFileName: opts.fileName,
        mimeType: opts.mimeType || 'image/jpeg',
        sizeBytes: 3,
        sha256: 'abc',
        visibility: opts.visibility,
        isApprovedForPublish: opts.isApprovedForPublish,
        createdAtIso: new Date().toISOString(),
      };
    },
    resolveReadUrl(refOrUrl: string): string {
      return refOrUrl;
    },
    async verifyIntegrity(): Promise<IntegrityCheckResult> {
      return { ok: true, detail: 'ok' };
    },
  };
}

test('StorageAdapterRegistry routes Hybrid Zero-Cost uploads by visibility and role', () => {
  const reg = new StorageAdapterRegistry();
  reg.register(makeFakeAdapter('google_drive'));
  reg.register(makeFakeAdapter('github_pages'));
  reg.register(makeFakeAdapter('youtube_embed'));

  assert.equal(
    reg.selectForUpload({ visibility: 'public', assetRole: 'public_display', isApprovedForPublish: true }).providerId,
    'github_pages',
  );
  assert.equal(
    reg.selectForUpload({ visibility: 'public', assetRole: 'thumbnail', isApprovedForPublish: true }).providerId,
    'github_pages',
  );
  // Master originals MUST always go to Google Drive even if visibility is public
  assert.equal(
    reg.selectForUpload({ visibility: 'public', assetRole: 'master_original', isApprovedForPublish: true }).providerId,
    'google_drive',
  );
  // Unapproved public files MUST stay on Google Drive
  assert.equal(
    reg.selectForUpload({ visibility: 'public', assetRole: 'public_display', isApprovedForPublish: false }).providerId,
    'google_drive',
  );
  // Internal/pending/archive/backup MUST always go to Google Drive
  assert.equal(
    reg.selectForUpload({ visibility: 'internal', assetRole: 'public_display', isApprovedForPublish: true }).providerId,
    'google_drive',
  );
  assert.equal(
    reg.selectForUpload({ visibility: 'pending', assetRole: 'public_display', isApprovedForPublish: false }).providerId,
    'google_drive',
  );
  assert.equal(
    reg.selectForUpload({ visibility: 'archive', assetRole: 'backup', isApprovedForPublish: false }).providerId,
    'google_drive',
  );
  assert.equal(
    reg.selectForUpload({ visibility: 'public', assetRole: 'video_embed', isApprovedForPublish: true }).providerId,
    'youtube_embed',
  );
});

test('assertGitHubPublishAllowed enforces strict public + approved + safe path gate', () => {
  assert.doesNotThrow(() =>
    assertGitHubPublishAllowed({
      visibility: 'public',
      assetRole: 'public_display',
      isApprovedForPublish: true,
      targetPath: 'public/recovered/1797329486979_03fdb83c.jpg',
    }),
  );

  // Reject non-public visibility
  assert.throws(() =>
    assertGitHubPublishAllowed({
      visibility: 'internal',
      assetRole: 'public_display',
      isApprovedForPublish: true,
      targetPath: 'public/a.jpg',
    }),
  );
  assert.throws(() =>
    assertGitHubPublishAllowed({
      visibility: 'pending',
      assetRole: 'public_display',
      isApprovedForPublish: true,
      targetPath: 'public/a.jpg',
    }),
  );
  // Reject unapproved
  assert.throws(() =>
    assertGitHubPublishAllowed({
      visibility: 'public',
      assetRole: 'public_display',
      isApprovedForPublish: false,
      targetPath: 'public/a.jpg',
    }),
  );
  // Reject master_original and backup
  assert.throws(() =>
    assertGitHubPublishAllowed({
      visibility: 'public',
      assetRole: 'master_original',
      isApprovedForPublish: true,
      targetPath: 'public/a.jpg',
    }),
  );
  assert.throws(() =>
    assertGitHubPublishAllowed({
      visibility: 'public',
      assetRole: 'backup',
      isApprovedForPublish: true,
      targetPath: 'public/a.json',
    }),
  );
  // Reject sensitive folder names & traversal
  assert.throws(() =>
    assertGitHubPublishAllowed({
      visibility: 'public',
      assetRole: 'public_display',
      isApprovedForPublish: true,
      targetPath: 'public/internal/doc.pdf',
    }),
  );
  assert.throws(() =>
    assertGitHubPublishAllowed({
      visibility: 'public',
      assetRole: 'public_display',
      isApprovedForPublish: true,
      targetPath: 'public/../staff/a.jpg',
    }),
  );
});

test('path & filename sanitization guards against traversal and invalid characters', () => {
  assert.equal(isSafeRepoPath('public/recovered/test_1.jpg'), true);
  assert.equal(isSafeRepoPath('/public/a.jpg'), false);
  assert.equal(isSafeRepoPath('public/../a.jpg'), false);
  assert.equal(isSafeRepoPath('public/.secret'), false);
  assert.equal(isSafeRepoPath('public/file with space.jpg'), false);
  assert.equal(sanitizeStorageFileName('../../Sắc phong #1 (bản gốc).JPG'), 'Sac_phong_1_ban_goc_.JPG');
});

test('URL classification & legacy compatibility resolver preserve existing assets', () => {
  assert.equal(classifyStorageUrl('/assets/aistudio/IMG_20261215_144355_11092913.jpg'), 'bundled_static');
  assert.equal(classifyStorageUrl('/uploads/public/1797329486979_03fdb83c.jpg'), 'legacy_local');
  assert.equal(classifyStorageUrl('https://dinhthanmytho.github.io/media/public/a.jpg'), 'github_pages');
  assert.equal(classifyStorageUrl('https://cdn.jsdelivr.net/gh/org/repo@v1/a.jpg'), 'github_pages');
  assert.equal(classifyStorageUrl('https://drive.google.com/file/d/1ABCDEF1234567890abcd/view'), 'google_drive');
  assert.equal(classifyStorageUrl('https://youtu.be/dQw4w9WgXcQ'), 'youtube_embed');

  assert.equal(
    resolveCompatibleDisplayUrl('/assets/aistudio/IMG_20261215_144355_11092913.jpg'),
    '/assets/aistudio/IMG_20261215_144355_11092913.jpg',
  );
  assert.equal(
    resolveCompatibleDisplayUrl('/uploads/public/1797329486979_03fdb83c.jpg'),
    '/uploads/public/1797329486979_03fdb83c.jpg',
  );
  assert.equal(
    resolveCompatibleDisplayUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
  );
  assert.equal(
    resolveCompatibleDisplayUrl('https://drive.google.com/uc?export=view&id=1ABCDEF1234567890abcd', { maxWidth: 1200 }),
    'https://drive.google.com/thumbnail?id=1ABCDEF1234567890abcd&sz=w1200',
  );
  assert.equal(extractGoogleDriveFileId('https://drive.google.com/file/d/1ABCDEF1234567890abcd/view'), '1ABCDEF1234567890abcd');
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
});

test('JPEG magic bytes, SHA-256 hashing, and secret stripping work accurately', async () => {
  assert.equal(hasJpegMagicBytesArray(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), true);
  assert.equal(hasJpegMagicBytesArray(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), false);

  const hash = await computeSha256HexFromBytes(new TextEncoder().encode('dinh-than-my-tho'));
  assert.equal(hash.length, 64);
  assert.match(hash, /^[0-9a-f]{64}$/);

  const cleaned = sanitizeRefForPersistence({
    assetId: 'a1',
    accessToken: 'SHOULD_BE_REMOVED',
    githubToken: 'SHOULD_BE_REMOVED',
    publicUrl: 'https://example.com/a.jpg',
  });
  assert.equal('accessToken' in cleaned, false);
  assert.equal('githubToken' in cleaned, false);
  assert.equal(cleaned.assetId, 'a1');
});
