import type {
  CommitteeMember,
  MediaCategory,
  MediaItem,
  MediaKind,
  StorageZone,
} from '../types.ts';

export const EXPECTED_FIREBASE_PROJECT_ID = 'gen-lang-client-0836046342';
export const EXPECTED_FIRESTORE_DATABASE_ID =
  'ai-studio-remixnhthnmthdis-4619d76c-48ae-4c8f-a57d-36426e5ed8d3';

const VALID_DOC_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export const VALID_MEDIA_KINDS: readonly MediaKind[] = ['image', 'video', 'document'] as const;
export const VALID_MEDIA_CATEGORIES: readonly MediaCategory[] = [
  'kien_truc_dinh',
  'lich_su',
  'le_hoi',
  'hoat_dong_cong_dong',
  'sac_phong',
  'han_nom',
  'than_tich',
  'nghien_cuu',
  'trung_tu',
  'video',
  'tai_lieu_khac',
] as const;
export const VALID_STORAGE_ZONES: readonly StorageZone[] = ['public', 'internal', 'archive'] as const;
export const VALID_MEDIA_STATUSES = [
  'draft',
  'pending_review',
  'published',
  'hidden',
  'archived',
] as const;

export interface MediaItemCreateDraft {
  mediaCode: string;
  title: string;
  mediaKind: MediaKind | '';
  category: MediaCategory | '';
  storageZone: StorageZone;
  status: MediaItem['status'];
  isFeatured: boolean;
  allowDownload: boolean;
  description: string;
  capturedDate: string;
  capturedYear: string;
  location: string;
  providerName: string;
  origin: string;
}

export interface CommitteeMemberCreateDraft {
  fullName: string;
  position: string;
  termLabel: string;
  termStartYear: string;
  sortOrder: string;
  isCurrentTerm: boolean;
  isPublished: boolean;
  bioNote: string;
  contactInfo: string;
}

export function createEmptyMediaDraft(): MediaItemCreateDraft {
  return {
    mediaCode: '',
    title: '',
    mediaKind: '',
    category: '',
    storageZone: 'public',
    status: 'draft',
    isFeatured: false,
    allowDownload: false,
    description: '',
    capturedDate: '',
    capturedYear: '',
    location: '',
    providerName: '',
    origin: '',
  };
}

export function createEmptyCommitteeDraft(): CommitteeMemberCreateDraft {
  return {
    fullName: '',
    position: '',
    termLabel: '',
    termStartYear: '',
    sortOrder: '',
    isCurrentTerm: true,
    isPublished: false,
    bioNote: '',
    contactInfo: '',
  };
}

export function assertExpectedDatabaseConfig(
  actualProjectId: string | undefined,
  actualDatabaseId: string | undefined,
): void {
  if (!actualProjectId || actualProjectId !== EXPECTED_FIREBASE_PROJECT_ID) {
    throw new Error(
      `Đã chặn tạo document: Firebase Project ID hiện tại ("${actualProjectId || 'trống'}") không khớp dự án dự kiến ("${EXPECTED_FIREBASE_PROJECT_ID}").`,
    );
  }
  if (!actualDatabaseId || actualDatabaseId !== EXPECTED_FIRESTORE_DATABASE_ID) {
    throw new Error(
      `Đã chặn tạo document: Firestore Database ID hiện tại ("${actualDatabaseId || 'trống'}") không khớp database dự kiến ("${EXPECTED_FIRESTORE_DATABASE_ID}").`,
    );
  }
}

export function assertValidOriginalDocId(docId: string): void {
  if (!docId || !VALID_DOC_ID_REGEX.test(docId)) {
    throw new Error(`Document ID gốc không hợp lệ theo chuẩn Firestore Rules: "${docId}".`);
  }
}

export function validateMediaItemCreateDraft(draft: MediaItemCreateDraft): string[] {
  const errors: string[] = [];
  const mediaCode = draft.mediaCode.trim();
  const title = draft.title.trim();

  if (mediaCode.length < 2 || mediaCode.length > 60) {
    errors.push('Mã tư liệu (mediaCode) bắt buộc từ 2 đến 60 ký tự.');
  }
  if (title.length < 2 || title.length > 220) {
    errors.push('Tiêu đề tư liệu (title) bắt buộc từ 2 đến 220 ký tự.');
  }
  if (!draft.mediaKind || !VALID_MEDIA_KINDS.includes(draft.mediaKind)) {
    errors.push('Vui lòng chọn loại tư liệu (mediaKind).');
  }
  if (!draft.category || !VALID_MEDIA_CATEGORIES.includes(draft.category)) {
    errors.push('Vui lòng chọn nhóm chuyên mục (category).');
  }
  if (!VALID_STORAGE_ZONES.includes(draft.storageZone)) {
    errors.push('Vùng lưu trữ (storageZone) không hợp lệ.');
  }
  if (!VALID_MEDIA_STATUSES.includes(draft.status)) {
    errors.push('Trạng thái xuất bản (status) không hợp lệ.');
  }
  if (draft.description.trim().length > 2000) {
    errors.push('Mô tả không được vượt quá 2.000 ký tự.');
  }
  if (draft.capturedDate.trim().length > 40) {
    errors.push('Ngày chụp/lập tư liệu tối đa 40 ký tự.');
  }
  if (draft.capturedYear.trim() !== '') {
    const yr = Number(draft.capturedYear.trim());
    if (!Number.isInteger(yr) || yr < 1500 || yr > 2100) {
      errors.push('Năm tư liệu (capturedYear) phải là số nguyên từ 1500 đến 2100.');
    }
  }
  if (draft.location.trim().length > 200) {
    errors.push('Địa điểm tối đa 200 ký tự.');
  }
  if (draft.providerName.trim().length > 150) {
    errors.push('Nguồn cung cấp / tác giả tối đa 150 ký tự.');
  }
  if (draft.origin.trim().length > 250) {
    errors.push('Xuất xứ tối đa 250 ký tự.');
  }
  return errors;
}

export function validateCommitteeMemberCreateDraft(draft: CommitteeMemberCreateDraft): string[] {
  const errors: string[] = [];
  const fullName = draft.fullName.trim();
  const position = draft.position.trim();
  const termLabel = draft.termLabel.trim();

  if (fullName.length < 2 || fullName.length > 140) {
    errors.push('Họ và tên (fullName) bắt buộc từ 2 đến 140 ký tự.');
  }
  if (position.length < 2 || position.length > 120) {
    errors.push('Chức vụ (position) bắt buộc từ 2 đến 120 ký tự.');
  }
  if (termLabel.length < 2 || termLabel.length > 100) {
    errors.push('Nhiệm kỳ (termLabel) bắt buộc từ 2 đến 100 ký tự.');
  }
  if (draft.termStartYear.trim() === '') {
    errors.push('Năm bắt đầu nhiệm kỳ (termStartYear) là bắt buộc.');
  } else {
    const startYear = Number(draft.termStartYear.trim());
    if (!Number.isInteger(startYear) || startYear < 1900 || startYear > 2100) {
      errors.push('Năm bắt đầu nhiệm kỳ phải là số nguyên từ 1900 đến 2100.');
    }
  }
  if (draft.sortOrder.trim() === '') {
    errors.push('Thứ tự hiển thị (sortOrder) là bắt buộc.');
  } else {
    const sortOrder = Number(draft.sortOrder.trim());
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
      errors.push('Thứ tự hiển thị phải là số nguyên không âm (0–9999).');
    }
  }
  if (draft.bioNote.trim().length > 1000) {
    errors.push('Ghi chú tiểu sử tối đa 1.000 ký tự.');
  }
  if (draft.contactInfo.trim().length > 160) {
    errors.push('Thông tin liên hệ tối đa 160 ký tự.');
  }
  return errors;
}

/**
 * Builds an exact MediaItem payload conforming strictly to firestore.rules isValidMediaItem().
 * Zero extra fields, zero fabricated defaults for title/description/date/author.
 */
export function buildMediaItemDocumentPayload(params: {
  draft: MediaItemCreateDraft;
  publicUrl: string;
  fileSizeBytes: number;
  mimeType: string;
  managerUid: string;
  managerName?: string;
  createdAtValue: unknown;
  updatedAtValue: unknown;
}): Omit<MediaItem, 'id'> {
  const { draft, publicUrl, fileSizeBytes, mimeType, managerUid, managerName, createdAtValue, updatedAtValue } = params;
  const errors = validateMediaItemCreateDraft(draft);
  if (errors.length > 0) {
    throw new Error(`Dữ liệu MediaItem chưa hợp lệ: ${errors.join(' ')}`);
  }
  if (!publicUrl || publicUrl.length > 800) {
    throw new Error('URL công khai (fileUrl) không hợp lệ hoặc vượt quá 800 ký tự.');
  }
  if (!Number.isInteger(fileSizeBytes) || fileSizeBytes <= 0) {
    throw new Error('Dung lượng tệp (fileSizeBytes) phải là số nguyên dương.');
  }
  if (!managerUid || managerUid.length > 128) {
    throw new Error('Thiếu thông tin UID người quản trị (managerUid).');
  }

  const payload: Omit<MediaItem, 'id'> = {
    mediaCode: draft.mediaCode.trim(),
    title: draft.title.trim(),
    mediaKind: draft.mediaKind as MediaKind,
    category: draft.category as MediaCategory,
    storageSource: 'external_url',
    storageZone: draft.storageZone,
    fileUrl: publicUrl,
    thumbnailUrl: publicUrl,
    mimeType: (mimeType || 'image/jpeg').slice(0, 120),
    fileSizeBytes,
    isFeatured: draft.isFeatured,
    allowDownload: draft.allowDownload,
    status: draft.status,
    managerUid,
    createdAt: createdAtValue,
    updatedAt: updatedAtValue,
  };

  if (managerName?.trim()) payload.managerName = managerName.trim().slice(0, 150);
  if (draft.description.trim()) payload.description = draft.description.trim();
  if (draft.capturedDate.trim()) payload.capturedDate = draft.capturedDate.trim();
  if (draft.capturedYear.trim()) payload.capturedYear = Number(draft.capturedYear.trim());
  if (draft.location.trim()) payload.location = draft.location.trim();
  if (draft.providerName.trim()) payload.providerName = draft.providerName.trim();
  if (draft.origin.trim()) payload.origin = draft.origin.trim();

  return payload;
}

/**
 * Builds an exact CommitteeMember payload conforming strictly to firestore.rules isValidCommitteeMember().
 * Zero extra fields, zero fabricated names/positions/terms.
 */
export function buildCommitteeMemberDocumentPayload(params: {
  draft: CommitteeMemberCreateDraft;
  avatarUrl: string;
  createdByUid: string;
  createdAtValue: unknown;
  updatedAtValue: unknown;
}): Omit<CommitteeMember, 'id'> {
  const { draft, avatarUrl, createdByUid, createdAtValue, updatedAtValue } = params;
  const errors = validateCommitteeMemberCreateDraft(draft);
  if (errors.length > 0) {
    throw new Error(`Dữ liệu Ban Tế tự chưa hợp lệ: ${errors.join(' ')}`);
  }
  if (!avatarUrl || avatarUrl.length > 600) {
    throw new Error('URL ảnh đại diện (avatarUrl) không hợp lệ hoặc vượt quá 600 ký tự.');
  }
  if (!createdByUid || createdByUid.length > 128) {
    throw new Error('Thiếu thông tin UID người tạo (createdByUid).');
  }

  const payload: Omit<CommitteeMember, 'id'> = {
    fullName: draft.fullName.trim(),
    position: draft.position.trim(),
    termLabel: draft.termLabel.trim(),
    termStartYear: Number(draft.termStartYear.trim()),
    isCurrentTerm: draft.isCurrentTerm,
    avatarUrl,
    sortOrder: Number(draft.sortOrder.trim()),
    isPublished: draft.isPublished,
    createdByUid,
    createdAt: createdAtValue,
    updatedAt: updatedAtValue,
  };

  if (draft.bioNote.trim()) payload.bioNote = draft.bioNote.trim();
  // contactInfo is intentionally omitted from public committee_members to prevent PII exposure.
  // Private contacts are managed in /committee_private_contacts/{memberId} (management/super_admin only).

  return payload;
}
