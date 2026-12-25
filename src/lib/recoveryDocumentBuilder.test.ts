import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertExpectedDatabaseConfig,
  assertValidOriginalDocId,
  buildCommitteeMemberDocumentPayload,
  buildMediaItemDocumentPayload,
  createEmptyCommitteeDraft,
  createEmptyMediaDraft,
  EXPECTED_FIREBASE_PROJECT_ID,
  EXPECTED_FIRESTORE_DATABASE_ID,
  validateCommitteeMemberCreateDraft,
  validateMediaItemCreateDraft,
} from './recoveryDocumentBuilder.ts';

test('assertExpectedDatabaseConfig blocks mismatched or empty project/database IDs', () => {
  assert.doesNotThrow(() =>
    assertExpectedDatabaseConfig(EXPECTED_FIREBASE_PROJECT_ID, EXPECTED_FIRESTORE_DATABASE_ID),
  );
  assert.throws(() =>
    assertExpectedDatabaseConfig('other-project', EXPECTED_FIRESTORE_DATABASE_ID),
  );
  assert.throws(() =>
    assertExpectedDatabaseConfig(EXPECTED_FIREBASE_PROJECT_ID, '(default)'),
  );
  assert.throws(() => assertExpectedDatabaseConfig(undefined, EXPECTED_FIRESTORE_DATABASE_ID));
  assert.throws(() => assertExpectedDatabaseConfig(EXPECTED_FIREBASE_PROJECT_ID, ''));
});

test('assertValidOriginalDocId accepts the 3 original IDs and blocks unsafe IDs', () => {
  assert.doesNotThrow(() => assertValidOriginalDocId('med_1797329486734_o9xy9831'));
  assert.doesNotThrow(() => assertValidOriginalDocId('med_1797329776525_k89sgqut'));
  assert.doesNotThrow(() => assertValidOriginalDocId('btt_1797328428903_0y6ho6nt'));
  assert.throws(() => assertValidOriginalDocId('../evil'));
  assert.throws(() => assertValidOriginalDocId('a/b'));
  assert.throws(() => assertValidOriginalDocId(''));
});

test('empty drafts contain zero fabricated metadata and fail validation', () => {
  const mediaDraft = createEmptyMediaDraft();
  assert.equal(mediaDraft.title, '');
  assert.equal(mediaDraft.mediaCode, '');
  assert.equal(mediaDraft.description, '');
  assert.equal(mediaDraft.providerName, '');
  assert.equal(mediaDraft.capturedDate, '');
  const mediaErrors = validateMediaItemCreateDraft(mediaDraft);
  assert.ok(mediaErrors.length >= 4);

  const committeeDraft = createEmptyCommitteeDraft();
  assert.equal(committeeDraft.fullName, '');
  assert.equal(committeeDraft.position, '');
  assert.equal(committeeDraft.termLabel, '');
  assert.equal(committeeDraft.termStartYear, '');
  assert.equal(committeeDraft.sortOrder, '');
  const committeeErrors = validateCommitteeMemberCreateDraft(committeeDraft);
  assert.ok(committeeErrors.length >= 5);
});

test('buildMediaItemDocumentPayload produces exact firestore.rules-compliant MediaItem with no extra keys', () => {
  const draft = createEmptyMediaDraft();
  draft.mediaCode = 'TL-IMG-86734';
  draft.title = 'Tư liệu được quản trị viên xác nhận';
  draft.mediaKind = 'image';
  draft.category = 'hoat_dong_cong_dong';
  draft.status = 'draft';

  const payload = buildMediaItemDocumentPayload({
    draft,
    publicUrl: 'https://dinhthanmytho-dotcom.github.io/dinh-than-my-tho-media/public/recovered/1797329486979_03fdb83c.jpg',
    fileSizeBytes: 123456,
    mimeType: 'image/jpeg',
    managerUid: 'uid_admin_123',
    managerName: 'Ban Quản Lý',
    createdAtValue: 'SERVER_TS',
    updatedAtValue: 'SERVER_TS',
  });

  const allowedKeys = new Set([
    'mediaCode',
    'title',
    'mediaKind',
    'category',
    'description',
    'capturedDate',
    'capturedYear',
    'location',
    'providerName',
    'origin',
    'eventId',
    'eventName',
    'collectionId',
    'managerUid',
    'managerName',
    'storageSource',
    'storageZone',
    'fileUrl',
    'thumbnailUrl',
    'mimeType',
    'fileSizeBytes',
    'durationSeconds',
    'isFeatured',
    'allowDownload',
    'status',
    'createdAt',
    'updatedAt',
  ]);
  for (const key of Object.keys(payload)) {
    assert.ok(allowedKeys.has(key), `Unexpected key: ${key}`);
  }
  assert.equal(payload.fileUrl, payload.thumbnailUrl);
  assert.equal(payload.storageSource, 'external_url');
  assert.equal('description' in payload, false);
  assert.equal('providerName' in payload, false);
  assert.equal('capturedDate' in payload, false);
  assert.equal('accessToken' in payload, false);
});

test('buildCommitteeMemberDocumentPayload produces exact firestore.rules-compliant CommitteeMember with no extra keys', () => {
  const draft = createEmptyCommitteeDraft();
  draft.fullName = 'Nguyễn Văn A';
  draft.position = 'Phó Trưởng Ban';
  draft.termLabel = '2026 - 2031';
  draft.termStartYear = '2026';
  draft.sortOrder = '2';
  draft.isPublished = false;

  const payload = buildCommitteeMemberDocumentPayload({
    draft,
    avatarUrl: 'https://dinhthanmytho-dotcom.github.io/dinh-than-my-tho-media/public/recovered/1797328423323_91d3fd3b.jpg',
    createdByUid: 'uid_admin_123',
    createdAtValue: 'SERVER_TS',
    updatedAtValue: 'SERVER_TS',
  });

  const allowedKeys = new Set([
    'fullName',
    'position',
    'termLabel',
    'termStartYear',
    'isCurrentTerm',
    'contactInfo',
    'avatarUrl',
    'bioNote',
    'sortOrder',
    'isPublished',
    'createdByUid',
    'createdAt',
    'updatedAt',
  ]);
  for (const key of Object.keys(payload)) {
    assert.ok(allowedKeys.has(key), `Unexpected key: ${key}`);
  }
  assert.equal(payload.termStartYear, 2026);
  assert.equal(payload.sortOrder, 2);
  assert.equal(payload.isPublished, false);
  assert.equal('bioNote' in payload, false);
  assert.equal('contactInfo' in payload, false);
});
