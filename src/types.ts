export type StaffRole =
  | 'super_admin'
  | 'management_board'
  | 'editor'
  | 'archivist'
  | 'contributor';

export type StaffStatus = 'active' | 'locked';

export type VerificationStatus = 'verified' | 'needs_verification' | 'supplementing';

export type ContentStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'published'
  | 'hidden'
  | 'archived';

export type ArticleType =
  | 'tin_tuc'
  | 'hoat_dong_bql'
  | 'hoat_dong_cong_dong'
  | 'tu_bo'
  | 'le_hoi'
  | 'thong_bao'
  | 'van_hoa';

export type MediaKind = 'image' | 'video' | 'document';

export type MediaCategory =
  | 'kien_truc_dinh'
  | 'lich_su'
  | 'le_hoi'
  | 'hoat_dong_cong_dong'
  | 'sac_phong'
  | 'han_nom'
  | 'than_tich'
  | 'nghien_cuu'
  | 'trung_tu'
  | 'video'
  | 'tai_lieu_khac';

export type StorageSource =
  | 'system_upload'
  | 'camera_capture'
  | 'external_url'
  | 'youtube_embed';

export type StorageZone = 'public' | 'internal' | 'archive';

export interface SiteSettings {
  id?: string;
  siteName: string;
  slogan: string;
  address: string;
  contactPhone?: string;
  contactEmail?: string;
  logoUrl?: string;
  heroImageUrl?: string;
  socialFacebook?: string;
  socialYoutube?: string;
  footerNotice?: string;
  copyrightText?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  systemNotice?: string;
  showCommunityForm?: boolean;
  updatedAt?: unknown;
  updatedByUid?: string;
}

export interface StaffAccount {
  id?: string;
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
  status: StaffStatus;
  departmentNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  lastLoginAt?: unknown;
}

export interface StaffInvite {
  id?: string;
  email: string;
  displayName: string;
  role: StaffRole;
  status: StaffStatus;
  departmentNote?: string;
  invitedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoleDefinition {
  id?: string;
  roleKey: StaffRole;
  label: string;
  description?: string;
  canPublish: boolean;
  canApprove: boolean;
  canManageMedia: boolean;
  canManageHeritage: boolean;
  canManageUsers: boolean;
  canBackup: boolean;
  updatedAt?: unknown;
}

export interface Category {
  id?: string;
  name: string;
  slug: string;
  group: 'article' | 'media' | 'image' | 'video' | 'event' | 'history';
  description?: string;
  sortOrder: number;
  isHidden: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Article {
  id?: string;
  title: string;
  slug: string;
  summary?: string;
  content: string;
  coverImageUrl?: string;
  categoryId?: string;
  categoryName?: string;
  eventId?: string;
  eventName?: string;
  articleType: ArticleType;
  authorUid: string;
  authorName: string;
  source?: string;
  publishedDate?: string;
  status: ContentStatus;
  keywords?: string;
  seoDescription?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HistoryMilestone {
  id?: string;
  title: string;
  periodLabel: string;
  yearSort: number;
  content: string;
  imageUrl?: string;
  referenceDocUrl?: string;
  source?: string;
  verificationStatus: VerificationStatus;
  sortOrder: number;
  isPublished: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeityRecord {
  id?: string;
  title: string;
  deityName?: string;
  recordType: 'doi_tuong_tho' | 'than_tich' | 'truyen_thuyet' | 'nghi_thuc' | 'khong_gian_tho';
  sourceClassification: 'tai_lieu_xac_minh' | 'truyen_khau' | 'dang_nghien_cuu';
  content: string;
  ritualNotes?: string;
  imageUrls?: string[];
  attachmentUrls?: string[];
  source?: string;
  verificationStatus: VerificationStatus;
  sortOrder: number;
  isPublished: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SacPhongRecord {
  id?: string;
  docCode: string;
  title: string;
  docType: 'sac_phong' | 'han_nom' | 'bia_ky' | 'ho_so_co';
  era?: string;
  dynasty?: string;
  description?: string;
  origin?: string;
  providerName?: string;
  verifierName?: string;
  preservationState?: string;
  originalImageUrl?: string;
  hanNomText?: string;
  transliteration?: string;
  vietnameseTranslation?: string;
  relatedFileUrls?: string[];
  verificationStatus: VerificationStatus;
  isPublished: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FestivalEvent {
  id?: string;
  title: string;
  year: number;
  eventDate: string;
  lunarDate?: string;
  timeRange?: string;
  location: string;
  program?: string;
  content?: string;
  coverImageUrl?: string;
  status: 'upcoming' | 'ongoing' | 'past' | 'hidden' | 'archived';
  isPublished: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MediaItem {
  id?: string;
  mediaCode: string;
  title: string;
  mediaKind: MediaKind;
  category: MediaCategory;
  description?: string;
  capturedDate?: string;
  capturedYear?: number;
  location?: string;
  providerName?: string;
  origin?: string;
  eventId?: string;
  eventName?: string;
  collectionId?: string;
  managerUid: string;
  managerName?: string;
  storageSource: StorageSource;
  storageZone: StorageZone;
  fileUrl: string;
  thumbnailUrl?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  durationSeconds?: number;
  isFeatured: boolean;
  allowDownload: boolean;
  status: 'draft' | 'pending_review' | 'published' | 'hidden' | 'archived';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MediaCollection {
  id?: string;
  title: string;
  description?: string;
  coverImageUrl?: string;
  isPublished: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunitySubmission {
  id?: string;
  submitterName: string;
  submitterContact: string;
  submitterUid?: string;
  title: string;
  description: string;
  origin?: string;
  periodInfo?: string;
  mediaFileUrl?: string;
  mediaFileName?: string;
  mediaMimeType?: string;
  docFileUrl?: string;
  docFileName?: string;
  notes?: string;
  status: 'pending_review' | 'needs_more_info' | 'approved' | 'rejected';
  reviewNote?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InternalNotification {
  id?: string;
  title: string;
  message: string;
  notifType: 'submission' | 'pending_article' | 'pending_media' | 'approved' | 'rejected' | 'account' | 'system';
  targetTab?: string;
  createdByUid?: string;
  createdAt?: unknown;
}

export interface ActivityLog {
  id?: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  result: 'success' | 'failure';
  summary: string;
  createdAt?: unknown;
}

export interface BackupLog {
  id?: string;
  backupScope: 'database' | 'storage' | 'full';
  format: string;
  recordCount: number;
  fileCount: number;
  status: 'success' | 'partial' | 'failed';
  notes?: string;
  performedByUid: string;
  performedByName: string;
  createdAt?: unknown;
}

export interface CommitteeMember {
  id?: string;
  fullName: string;
  position: string;
  termLabel: string;
  termStartYear: number;
  isCurrentTerm: boolean;
  contactInfo?: string;
  avatarUrl?: string;
  bioNote?: string;
  sortOrder: number;
  isPublished: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BenefactorType = 'manh_thuong_quan' | 'co_quan' | 'ca_nhan_lien_quan';

export interface BenefactorPartner {
  id?: string;
  name: string;
  entityType: BenefactorType;
  roleOrContribution: string;
  periodOrYear?: string;
  contactOrAddress?: string;
  avatarOrLogoUrl?: string;
  notes?: string;
  sortOrder: number;
  isPublished: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PublicTargetType = 'article' | 'media' | 'festival' | 'sac_phong';

export interface PublicLike {
  id?: string;
  targetType: PublicTargetType;
  targetId: string;
  visitorId: string;
  displayName: string;
  createdAt?: unknown;
}

export interface PublicComment {
  id?: string;
  targetType: PublicTargetType;
  targetId: string;
  targetTitle?: string;
  authorName: string;
  visitorId: string;
  content: string;
  status: 'published' | 'hidden';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: 'Quản trị viên cao nhất',
  management_board: 'Ban Quản lý / Ban Tế tự',
  editor: 'Biên tập viên',
  archivist: 'Người phụ trách tư liệu',
  contributor: 'Cộng tác viên',
};

export const BENEFACTOR_TYPE_LABELS: Record<BenefactorType, string> = {
  manh_thuong_quan: 'Mạnh thường quân',
  co_quan: 'Cơ quan / Đơn vị',
  ca_nhan_lien_quan: 'Cá nhân có liên quan',
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  verified: 'Đã xác minh tư liệu',
  needs_verification: 'Cần xác minh thêm',
  supplementing: 'Đang tiếp tục bổ sung',
};

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  draft: 'Bản nháp',
  pending_review: 'Chờ duyệt',
  approved: 'Đã duyệt',
  published: 'Đã xuất bản',
  hidden: 'Đang ẩn',
  archived: 'Đã lưu trữ',
};

export const ARTICLE_TYPE_LABELS: Record<ArticleType, string> = {
  tin_tuc: 'Tin tức của đình',
  hoat_dong_bql: 'Hoạt động Ban Quản lý',
  hoat_dong_cong_dong: 'Hoạt động cộng đồng',
  tu_bo: 'Công tác tu bổ, bảo tồn',
  le_hoi: 'Lễ hội truyền thống',
  thong_bao: 'Thông báo',
  van_hoa: 'Hoạt động văn hóa',
};

export const MEDIA_CATEGORY_LABELS: Record<MediaCategory, string> = {
  kien_truc_dinh: 'Hình ảnh kiến trúc đình',
  lich_su: 'Hình ảnh lịch sử',
  le_hoi: 'Hình ảnh lễ hội',
  hoat_dong_cong_dong: 'Hình ảnh hoạt động cộng đồng',
  sac_phong: 'Sắc phong',
  han_nom: 'Văn bản Hán Nôm',
  than_tich: 'Thần tích',
  nghien_cuu: 'Tài liệu nghiên cứu',
  trung_tu: 'Hồ sơ trùng tu',
  video: 'Video',
  tai_lieu_khac: 'Tài liệu khác',
};

export const DEITY_TYPE_LABELS: Record<DeityRecord['recordType'], string> = {
  doi_tuong_tho: 'Đối tượng thờ tự',
  than_tich: 'Thần tích',
  truyen_thuyet: 'Truyền thuyết & Sự tích',
  nghi_thuc: 'Nghi thức truyền thống',
  khong_gian_tho: 'Không gian thờ tự',
};

export const SOURCE_CLASSIFICATION_LABELS: Record<DeityRecord['sourceClassification'], string> = {
  tai_lieu_xac_minh: 'Tài liệu lịch sử đã xác minh',
  truyen_khau: 'Truyền khẩu / Truyền thuyết dân gian',
  dang_nghien_cuu: 'Tư liệu đang nghiên cứu, đối chiếu',
};

export const SUBMISSION_STATUS_LABELS: Record<CommunitySubmission['status'], string> = {
  pending_review: 'Đang chờ duyệt',
  needs_more_info: 'Yêu cầu bổ sung',
  approved: 'Đã chấp nhận',
  rejected: 'Không phù hợp',
};
