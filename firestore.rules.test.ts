/**
 * Verification specification for Đình Thần Mỹ Thọ Firestore Security Rules.
 * Covers the Dirty Dozen adversarial payloads against Identity, Integrity, and State invariants.
 */

export const DIRTY_DOZEN_CASES = [
  {
    id: 1,
    name: 'Unauthenticated read on staff_accounts',
    operation: 'list',
    path: 'staff_accounts',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unauthenticated read/list on community_submissions (PII protection)',
    operation: 'list',
    path: 'community_submissions',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Public submission bypassing pending_review status',
    operation: 'create',
    path: 'community_submissions/sub_bad_1',
    payload: {
      submitterName: 'Test',
      submitterContact: 'test@example.com',
      title: 'Tư liệu giả mạo',
      description: 'Cố tình đặt trạng thái approved',
      status: 'approved',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on community_submissions',
    operation: 'create',
    path: 'community_submissions/sub_bad_2',
    payload: {
      submitterName: 'Test',
      submitterContact: 'test@example.com',
      title: 'Tư liệu test',
      description: 'Thêm trường lạ',
      status: 'pending_review',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Self privilege escalation on staff_accounts',
    operation: 'update',
    path: 'staff_accounts/user_editor',
    payload: { role: 'super_admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Spoofed unverified admin email',
    operation: 'create',
    path: 'site_settings/main',
    auth: { email: 'dinhthanmytho@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Locked staff account attempting write',
    operation: 'create',
    path: 'articles/art_locked',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Contributor publishing directly without approval',
    operation: 'create',
    path: 'articles/art_contrib_pub',
    payload: { status: 'published' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Public visitor listing draft articles',
    operation: 'list',
    path: 'articles',
    query: { status: 'draft' },
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Invalid document ID poisoning (>128 chars)',
    operation: 'create',
    path: `articles/${'a'.repeat(140)}`,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable createdAt mutation on update',
    operation: 'update',
    path: 'articles/art_1',
    payload: { createdAt: 'modified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Tampering with immutable activity_logs',
    operation: 'delete',
    path: 'activity_logs/log_1',
    expected: 'PERMISSION_DENIED',
  },
];

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export const FESTIVALS_EVENTS_PUBLISH_GUARD_CASES = [
  {
    id: 1,
    name: 'Editor updates event title (isPublished unchanged)',
    role: 'editor' as const,
    existingPublished: false,
    nextPublished: false,
    changedFields: ['title', 'updatedAt'],
    expected: 'ALLOW',
  },
  {
    id: 2,
    name: 'Editor updates event content (isPublished unchanged)',
    role: 'editor' as const,
    existingPublished: true,
    nextPublished: true,
    changedFields: ['content', 'updatedAt'],
    expected: 'ALLOW',
  },
  {
    id: 3,
    name: 'Editor changes isPublished from false to true',
    role: 'editor' as const,
    existingPublished: false,
    nextPublished: true,
    changedFields: ['isPublished', 'updatedAt'],
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Editor changes isPublished from true to false',
    role: 'editor' as const,
    existingPublished: true,
    nextPublished: false,
    changedFields: ['isPublished', 'updatedAt'],
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Management Board changes isPublished (false -> true and true -> false)',
    role: 'management_board' as const,
    existingPublished: false,
    nextPublished: true,
    changedFields: ['isPublished', 'updatedAt'],
    expected: 'ALLOW',
  },
  {
    id: 6,
    name: 'Super Admin changes isPublished (false -> true and true -> false)',
    role: 'super_admin' as const,
    existingPublished: true,
    nextPublished: false,
    changedFields: ['isPublished', 'updatedAt'],
    expected: 'ALLOW',
  },
  {
    id: 7,
    name: 'Unauthenticated user updates event',
    role: null,
    existingPublished: true,
    nextPublished: false,
    changedFields: ['title', 'updatedAt'],
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Other festivals_events permissions (get, list, create, delete) remain unchanged',
    role: 'editor' as const,
    existingPublished: false,
    nextPublished: false,
    changedFields: [],
    expected: 'ALLOW',
  },
];

type StaffRole = 'super_admin' | 'management_board' | 'editor' | 'archivist' | 'contributor' | null;

function extractMatchBlock(rulesText: string, collectionName: string): string {
  const marker = `match /${collectionName}/{`;
  const start = rulesText.indexOf(marker);
  assert.notEqual(start, -1, `Missing match block for ${collectionName}`);
  const wildcardClose = rulesText.indexOf('}', start);
  const bodyStart = rulesText.indexOf('{', wildcardClose + 1);
  assert.notEqual(bodyStart, -1, `Missing opening brace for ${collectionName} block`);
  let depth = 0;
  for (let i = bodyStart; i < rulesText.length; i++) {
    if (rulesText[i] === '{') depth++;
    if (rulesText[i] === '}') {
      depth--;
      if (depth === 0) return rulesText.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed match block for ${collectionName}`);
}

function parseFieldList(raw: string): string[] {
  return [...raw.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

function parseFestivalsUpdateBranches(block: string) {
  const adminMatch = block.match(/\(isManagementOrAdmin\(\)\s*&&\s*incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\[([\s\S]*?)\]\)\)/);
  const nonAdminMatch = block.match(/\(!isManagementOrAdmin\(\)\s*&&\s*incoming\(\)\.isPublished\s*==\s*existing\(\)\.isPublished\s*&&\s*incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\[([\s\S]*?)\]\)\)/);
  assert.ok(adminMatch, 'festivals_events allow update must contain isManagementOrAdmin() branch');
  assert.ok(nonAdminMatch, 'festivals_events allow update must contain !isManagementOrAdmin() branch with isPublished equality check');
  return {
    adminKeys: parseFieldList(adminMatch[1]),
    nonAdminKeys: parseFieldList(nonAdminMatch[1]),
  };
}

function evalFestivalsUpdate(
  role: StaffRole,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
  adminKeys: string[],
  nonAdminKeys: string[],
  hasActiveStaff = true,
  validId = true,
  validSchema = true,
  timeMatches = true,
): boolean {
  const isActiveStaff = role !== null && hasActiveStaff;
  const isManagementOrAdmin = isActiveStaff && (role === 'super_admin' || role === 'management_board');
  const canManageArticles = isActiveStaff && (role === 'super_admin' || role === 'management_board' || role === 'editor');

  if (!validId || !canManageArticles || !validSchema) return false;
  if (incoming.createdByUid !== existing.createdByUid) return false;
  if (incoming.createdAt !== existing.createdAt) return false;
  if (!timeMatches) return false;

  const affectedKeys = Object.keys({ ...existing, ...incoming }).filter(
    (k) => existing[k] !== incoming[k],
  );
  const hasOnly = (allowed: string[]) => affectedKeys.every((k) => allowed.includes(k));

  return (
    (isManagementOrAdmin && hasOnly(adminKeys)) ||
    (!isManagementOrAdmin && incoming.isPublished === existing.isPublished && hasOnly(nonAdminKeys))
  );
}

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const festivalsBlock = extractMatchBlock(rulesText, 'festivals_events');
const deityBlock = extractMatchBlock(rulesText, 'deity_records');
const sacPhongBlock = extractMatchBlock(rulesText, 'sac_phong_records');

const baseDoc = {
  title: 'Lễ cúng Thượng điền 2026',
  year: 2026,
  eventDate: '2026-12-23',
  location: 'Đình Thần Mỹ Thọ',
  content: 'Nội dung gốc',
  status: 'upcoming',
  isPublished: false,
  createdByUid: 'uid_creator',
  createdAt: 't0',
  updatedAt: 't0',
};

test('festivals_events matches deity_records and sac_phong_records publish-guard pattern', () => {
  const { adminKeys, nonAdminKeys } = parseFestivalsUpdateBranches(festivalsBlock);
  assert.ok(adminKeys.includes('isPublished'), 'admin branch must allow isPublished');
  assert.ok(!nonAdminKeys.includes('isPublished'), 'non-admin branch must exclude isPublished');
  assert.deepEqual(
    adminKeys.filter((k) => k !== 'isPublished').sort(),
    nonAdminKeys.sort(),
    'non-admin branch must differ from admin branch only by isPublished',
  );
  assert.match(deityBlock, /!isManagementOrAdmin\(\)\s*&&\s*incoming\(\)\.isPublished\s*==\s*existing\(\)\.isPublished/);
  assert.match(sacPhongBlock, /!isManagementOrAdmin\(\)\s*&&\s*incoming\(\)\.isPublished\s*==\s*existing\(\)\.isPublished/);
});

test('Case 1: Editor updates event title -> ALLOW', () => {
  const { adminKeys, nonAdminKeys } = parseFestivalsUpdateBranches(festivalsBlock);
  const existing = { ...baseDoc, isPublished: false };
  const incoming = { ...existing, title: 'Tiêu đề mới', updatedAt: 't1' };
  assert.equal(evalFestivalsUpdate('editor', existing, incoming, adminKeys, nonAdminKeys), true);
});

test('Case 2: Editor updates event content -> ALLOW (both draft and published)', () => {
  const { adminKeys, nonAdminKeys } = parseFestivalsUpdateBranches(festivalsBlock);
  for (const published of [false, true]) {
    const existing = { ...baseDoc, isPublished: published };
    const incoming = { ...existing, content: 'Nội dung đã biên tập', updatedAt: 't1' };
    assert.equal(evalFestivalsUpdate('editor', existing, incoming, adminKeys, nonAdminKeys), true);
  }
});

test('Case 3: Editor changes isPublished from false to true -> DENY', () => {
  const { adminKeys, nonAdminKeys } = parseFestivalsUpdateBranches(festivalsBlock);
  const existing = { ...baseDoc, isPublished: false };
  const incoming = { ...existing, isPublished: true, updatedAt: 't1' };
  assert.equal(evalFestivalsUpdate('editor', existing, incoming, adminKeys, nonAdminKeys), false);
});

test('Case 4: Editor changes isPublished from true to false -> DENY', () => {
  const { adminKeys, nonAdminKeys } = parseFestivalsUpdateBranches(festivalsBlock);
  const existing = { ...baseDoc, isPublished: true };
  const incoming = { ...existing, isPublished: false, updatedAt: 't1' };
  assert.equal(evalFestivalsUpdate('editor', existing, incoming, adminKeys, nonAdminKeys), false);
});

test('Case 5: Management Board changes isPublished both directions -> ALLOW', () => {
  const { adminKeys, nonAdminKeys } = parseFestivalsUpdateBranches(festivalsBlock);
  const pubIncoming = { ...baseDoc, isPublished: true, updatedAt: 't1' };
  assert.equal(evalFestivalsUpdate('management_board', { ...baseDoc, isPublished: false }, pubIncoming, adminKeys, nonAdminKeys), true);
  const unpubIncoming = { ...baseDoc, isPublished: false, updatedAt: 't1' };
  assert.equal(evalFestivalsUpdate('management_board', { ...baseDoc, isPublished: true }, unpubIncoming, adminKeys, nonAdminKeys), true);
});

test('Case 6: Super Admin changes isPublished both directions -> ALLOW', () => {
  const { adminKeys, nonAdminKeys } = parseFestivalsUpdateBranches(festivalsBlock);
  const pubIncoming = { ...baseDoc, isPublished: true, updatedAt: 't1' };
  assert.equal(evalFestivalsUpdate('super_admin', { ...baseDoc, isPublished: false }, pubIncoming, adminKeys, nonAdminKeys), true);
  const unpubIncoming = { ...baseDoc, isPublished: false, updatedAt: 't1' };
  assert.equal(evalFestivalsUpdate('super_admin', { ...baseDoc, isPublished: true }, unpubIncoming, adminKeys, nonAdminKeys), true);
});

test('Case 7: Unauthenticated user (and non-editor roles / locked staff) updating event -> DENY', () => {
  const { adminKeys, nonAdminKeys } = parseFestivalsUpdateBranches(festivalsBlock);
  const incoming = { ...baseDoc, title: 'Sửa trái phép', updatedAt: 't1' };
  assert.equal(evalFestivalsUpdate(null, baseDoc, incoming, adminKeys, nonAdminKeys), false);
  assert.equal(evalFestivalsUpdate('archivist', baseDoc, incoming, adminKeys, nonAdminKeys), false);
  assert.equal(evalFestivalsUpdate('contributor', baseDoc, incoming, adminKeys, nonAdminKeys), false);
  assert.equal(evalFestivalsUpdate('editor', baseDoc, incoming, adminKeys, nonAdminKeys, false), false);
});

test('Case 8: get, list, create, and delete rules for festivals_events remain unchanged', () => {
  assert.match(festivalsBlock, /allow get:\s*if isValidId\(eventId\) && \(existing\(\)\.isPublished == true \|\| isActiveStaff\(\)\);/);
  assert.match(festivalsBlock, /allow list:\s*if resource\.data\.isPublished == true \|\| isActiveStaff\(\);/);
  assert.match(festivalsBlock, /allow create:\s*if isValidId\(eventId\) && canManageArticles\(\) && isValidFestivalEvent\(incoming\(\)\) &&[\s\S]*?\(isManagementOrAdmin\(\) \|\| incoming\(\)\.isPublished == false\);/);
  assert.match(festivalsBlock, /allow delete:\s*if isValidId\(eventId\) && isManagementOrAdmin\(\);/);
});

const publicLikesBlock = extractMatchBlock(rulesText, 'public_likes');
const publicCommentsBlock = extractMatchBlock(rulesText, 'public_comments');

test('public_likes enforces deterministic ID, no updates, admin-only delete, and strict schema', () => {
  assert.match(publicLikesBlock, /allow get:\s*if isValidId\(likeId\);/);
  assert.match(publicLikesBlock, /allow list:\s*if resource\.data\.targetType in \['article', 'media', 'festival', 'sac_phong'\];/);
  assert.match(
    publicLikesBlock,
    /allow create:\s*if isValidId\(likeId\) && isValidPublicLike\(incoming\(\)\) &&[\s\S]*?likeId == incoming\(\)\.targetType \+ '_' \+ incoming\(\)\.targetId \+ '_' \+ incoming\(\)\.visitorId &&[\s\S]*?incoming\(\)\.createdAt == request\.time;/,
  );
  assert.match(publicLikesBlock, /allow update:\s*if false;/);
  assert.match(publicLikesBlock, /allow delete:\s*if isValidId\(likeId\) && isManagementOrAdmin\(\);/);
  assert.match(
    rulesText,
    /function isValidPublicLike\(data\)[\s\S]*?hasOnly\(\['targetType', 'targetId', 'visitorId', 'displayName', 'createdAt'\]\)/,
  );
});

test('public_comments enforces published-only guest create, PII-free schema, and admin-only moderation', () => {
  assert.match(publicCommentsBlock, /allow get:\s*if isValidId\(commentId\) && \(existing\(\)\.status == 'published' \|\| isActiveStaff\(\)\);/);
  assert.match(publicCommentsBlock, /allow list:\s*if resource\.data\.status == 'published' \|\| isActiveStaff\(\);/);
  assert.match(
    publicCommentsBlock,
    /allow create:\s*if isValidId\(commentId\) && isValidPublicComment\(incoming\(\)\) &&[\s\S]*?incoming\(\)\.status == 'published' &&[\s\S]*?incoming\(\)\.createdAt == request\.time &&[\s\S]*?incoming\(\)\.updatedAt == request\.time;/,
  );
  assert.match(
    publicCommentsBlock,
    /allow update:\s*if isValidId\(commentId\) && isManagementOrAdmin\(\) && isValidPublicComment\(incoming\(\)\) &&[\s\S]*?incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['status', 'updatedAt'\]\);/,
  );
  assert.match(publicCommentsBlock, /allow delete:\s*if isValidId\(commentId\) && isManagementOrAdmin\(\);/);
  const commentValidatorMatch = rulesText.match(/function isValidPublicComment\(data\) \{[\s\S]*?\n    \}/);
  assert.ok(commentValidatorMatch, 'Missing isValidPublicComment validator');
  const validatorBody = commentValidatorMatch[0];
  assert.doesNotMatch(validatorBody, /email|phone|contact|address|uid/i, 'public_comments must not accept PII fields');
  assert.match(
    validatorBody,
    /hasOnly\(\['targetType', 'targetId', 'targetTitle', 'authorName', 'visitorId', 'content', 'status', 'createdAt', 'updatedAt'\]\)/,
  );
});


