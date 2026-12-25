import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  ActivityLog,
  Article,
  BackupLog,
  BenefactorPartner,
  Category,
  CommitteeMember,
  CommunitySubmission,
  DeityRecord,
  FestivalEvent,
  HistoryMilestone,
  InternalNotification,
  MediaCollection,
  MediaItem,
  RoleDefinition,
  SacPhongRecord,
  SiteSettings,
  StaffAccount,
  StaffInvite,
  StaffRole,
} from '../types.ts';
import { db, handleFirestoreError, OperationType, ROOT_ADMIN_EMAIL } from './firebase.ts';

export const AUTHENTIC_TEMPLE_IMAGES = {
  mainHall: '/assets/aistudio/IMG_20261215_144355_11092913.jpg',
  gate: '/assets/aistudio/IMG_20261215_144349_0cd0aa39.jpg',
  emblem: '/assets/aistudio/IMG_20261213_221349_951e3abd.jpg',
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'Đình Thần Mỹ Thọ',
  slogan: 'NƠI LƯU GIỮ HỒN QUÊ – GÌN GIỮ TRUYỀN THỐNG – KẾT NỐI CÁC THẾ HỆ',
  address: 'Quốc lộ 30, Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp',
  contactPhone: '',
  contactEmail: '',
  logoUrl: AUTHENTIC_TEMPLE_IMAGES.emblem,
  heroImageUrl: AUTHENTIC_TEMPLE_IMAGES.mainHall,
  socialFacebook: '',
  socialYoutube: '',
  footerNotice: 'Cổng thông tin di sản văn hóa và kho lưu trữ tư liệu số phục vụ cộng đồng, nghiên cứu và bảo tồn truyền thống địa phương.',
  copyrightText: '© Đình Thần Mỹ Thọ – Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp',
  seoTitle: 'Đình Thần Mỹ Thọ – Di sản Văn hóa & Tư liệu số Đồng Tháp',
  seoDescription:
    'Cổng thông tin chính thức giới thiệu lịch sử, tín ngưỡng, sắc phong, lễ hội truyền thống và kho lưu trữ tư liệu số Đình Thần Mỹ Thọ tại Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp.',
  seoKeywords:
    'Đình Thần Mỹ Thọ, Đình làng Mỹ Thọ, Văn hóa truyền thống Mỹ Thọ, Lịch sử đình làng, Lễ hội truyền thống tại Mỹ Thọ, Tư liệu lịch sử Đình Thần Mỹ Thọ',
  systemNotice: '',
  showCommunityForm: true,
};

export const DEFAULT_ROLES: Omit<RoleDefinition, 'updatedAt'>[] = [
  {
    roleKey: 'super_admin',
    label: 'Quản trị viên cao nhất',
    description: 'Toàn quyền quản lý tài khoản, phân quyền, toàn bộ nội dung, thư viện tư liệu, nhật ký, cấu hình và sao lưu phục hồi.',
    canPublish: true,
    canApprove: true,
    canManageMedia: true,
    canManageHeritage: true,
    canManageUsers: true,
    canBackup: true,
  },
  {
    roleKey: 'management_board',
    label: 'Ban Quản lý / Ban Tế tự',
    description: 'Quản lý nội dung được phân công, xem và duyệt tư liệu, duyệt và xuất bản bài viết, quản lý lễ hội, theo dõi hoạt động.',
    canPublish: true,
    canApprove: true,
    canManageMedia: true,
    canManageHeritage: true,
    canManageUsers: false,
    canBackup: false,
  },
  {
    roleKey: 'editor',
    label: 'Biên tập viên',
    description: 'Tạo và chỉnh sửa bài viết, tin tức, sự kiện, lưu bản nháp và gửi duyệt theo quy trình.',
    canPublish: false,
    canApprove: false,
    canManageMedia: true,
    canManageHeritage: true,
    canManageUsers: false,
    canBackup: false,
  },
  {
    roleKey: 'archivist',
    label: 'Người phụ trách tư liệu',
    description: 'Thêm, chỉnh sửa, phân loại hình ảnh, video, hồ sơ tư liệu và gửi duyệt xuất bản.',
    canPublish: false,
    canApprove: false,
    canManageMedia: true,
    canManageHeritage: true,
    canManageUsers: false,
    canBackup: false,
  },
  {
    roleKey: 'contributor',
    label: 'Cộng tác viên',
    description: 'Đóng góp tư liệu, bài viết nháp và theo dõi trạng thái xử lý hồ sơ gửi lên hệ thống.',
    canPublish: false,
    canApprove: false,
    canManageMedia: false,
    canManageHeritage: false,
    canManageUsers: false,
    canBackup: false,
  },
];

export function sanitizeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function cleanPayload<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function generateDocId(prefix = 'doc'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function slugifyVi(input: string): string {
  return (
    input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 120) || 'bai-viet'
  );
}

// --- Auth & Staff Account Synchronization ---

export type StaffResolution =
  | { state: 'active'; account: StaffAccount }
  | { state: 'locked'; account: StaffAccount }
  | { state: 'unauthorized' };

export async function resolveStaffAccountOnLogin(user: User): Promise<StaffResolution> {
  const email = (user.email || '').trim().toLowerCase();
  const uid = user.uid;
  const staffRef = doc(db, 'staff_accounts', uid);

  try {
    const existingSnap = await getDoc(staffRef);
    if (existingSnap.exists()) {
      const data = existingSnap.data() as StaffAccount;
      if (data.status === 'locked' && email !== ROOT_ADMIN_EMAIL) {
        return { state: 'locked', account: { id: existingSnap.id, ...data } };
      }
      await updateDoc(staffRef, {
        displayName: data.displayName || user.displayName || email.split('@')[0] || 'Thành viên',
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const updated = { id: existingSnap.id, ...data };
      await logActivitySafe({
        actorUid: uid,
        actorName: updated.displayName,
        actorRole: updated.role,
        action: 'Đăng nhập hệ thống quản trị',
        entityType: 'staff_accounts',
        entityId: uid,
        result: 'success',
        summary: `${updated.displayName} đã đăng nhập vào khu vực quản trị.`,
      });
      return { state: 'active', account: updated };
    }

    // Root admin auto-bootstrap
    if (email === ROOT_ADMIN_EMAIL) {
      const displayName = user.displayName || 'Quản trị viên cao nhất';
      const payload: StaffAccount = {
        uid,
        email,
        displayName,
        role: 'super_admin',
        status: 'active',
        departmentNote: 'Tài khoản quản trị gốc',
      };
      await setDoc(staffRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
      await logActivitySafe({
        actorUid: uid,
        actorName: displayName,
        actorRole: 'super_admin',
        action: 'Khởi tạo tài khoản quản trị gốc',
        entityType: 'staff_accounts',
        entityId: uid,
        result: 'success',
        summary: `${displayName} đã kích hoạt tài khoản quản trị cao nhất.`,
      });
      return { state: 'active', account: { id: uid, ...payload } };
    }

    // Check pre-authorized invite by email
    const inviteId = sanitizeEmailKey(email);
    const inviteSnap = await getDoc(doc(db, 'staff_invites', inviteId));
    if (inviteSnap.exists()) {
      const invite = inviteSnap.data() as StaffInvite;
      if (invite.status === 'locked') {
        return {
          state: 'locked',
          account: {
            uid,
            email,
            displayName: invite.displayName,
            role: invite.role,
            status: 'locked',
          },
        };
      }
      const payload: StaffAccount = {
        uid,
        email,
        displayName: invite.displayName || user.displayName || email.split('@')[0],
        role: invite.role,
        status: 'active',
        departmentNote: invite.departmentNote || '',
      };
      await setDoc(staffRef, {
        ...cleanPayload(payload as unknown as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
      await logActivitySafe({
        actorUid: uid,
        actorName: payload.displayName,
        actorRole: payload.role,
        action: 'Kích hoạt tài khoản được phân quyền',
        entityType: 'staff_accounts',
        entityId: uid,
        result: 'success',
        summary: `${payload.displayName} đã kích hoạt tài khoản với vai trò ${payload.role}.`,
      });
      return { state: 'active', account: { id: uid, ...payload } };
    }

    return { state: 'unauthorized' };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `staff_accounts/${uid}`);
  }
}

export async function getStaffAccount(uid: string): Promise<StaffAccount | null> {
  try {
    const snap = await getDoc(doc(db, 'staff_accounts', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as StaffAccount) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `staff_accounts/${uid}`);
  }
}

// --- Site Settings ---

export async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'site_settings', 'main'));
    if (!snap.exists()) return DEFAULT_SITE_SETTINGS;
    return { ...DEFAULT_SITE_SETTINGS, ...(snap.data() as SiteSettings), id: snap.id };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function saveSiteSettings(settings: SiteSettings, actorUid: string): Promise<void> {
  const path = 'site_settings/main';
  try {
    const payload = cleanPayload({
      siteName: settings.siteName,
      slogan: settings.slogan,
      address: settings.address,
      contactPhone: settings.contactPhone || '',
      contactEmail: settings.contactEmail || '',
      logoUrl: settings.logoUrl || AUTHENTIC_TEMPLE_IMAGES.emblem,
      heroImageUrl: settings.heroImageUrl || AUTHENTIC_TEMPLE_IMAGES.mainHall,
      socialFacebook: settings.socialFacebook || '',
      socialYoutube: settings.socialYoutube || '',
      footerNotice: settings.footerNotice || '',
      copyrightText: settings.copyrightText || '',
      seoTitle: settings.seoTitle || '',
      seoDescription: settings.seoDescription || '',
      seoKeywords: settings.seoKeywords || '',
      systemNotice: settings.systemNotice || '',
      showCommunityForm: settings.showCommunityForm ?? true,
      updatedByUid: actorUid,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'site_settings', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Activity Logs & Internal Notifications ---

export async function logActivitySafe(entry: Omit<ActivityLog, 'id' | 'createdAt'>): Promise<void> {
  try {
    await addDoc(collection(db, 'activity_logs'), {
      ...cleanPayload(entry as unknown as Record<string, unknown>),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Không thể ghi nhật ký hoạt động:', err);
  }
}

export async function createNotificationSafe(
  notif: Omit<InternalNotification, 'id' | 'createdAt'>,
): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      ...cleanPayload(notif as unknown as Record<string, unknown>),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Không thể tạo thông báo:', err);
  }
}

export async function fetchNotifications(limitCount = 40): Promise<InternalNotification[]> {
  try {
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as InternalNotification) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function fetchReadNotificationIds(uid: string): Promise<Set<string>> {
  try {
    const q = query(collection(db, 'notification_reads'), where('uid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return new Set(snap.docs.map((d) => (d.data() as { notificationId: string }).notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notification_reads');
  }
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const id = `${uid.slice(0, 40)}_${notificationId.slice(0, 60)}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  try {
    await setDoc(doc(db, 'notification_reads', id), {
      uid,
      notificationId,
      readAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `notification_reads/${id}`);
  }
}

// --- Public Readers (Strictly filtered to published records) ---

export async function fetchPublicArticles(maxItems = 40): Promise<Article[]> {
  try {
    const q = query(
      collection(db, 'articles'),
      where('status', '==', 'published'),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Article) }));
    return items.sort((a, b) => String(b.publishedDate || '').localeCompare(String(a.publishedDate || '')));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'articles');
  }
}

export async function fetchPublicHistoryMilestones(): Promise<HistoryMilestone[]> {
  try {
    const q = query(
      collection(db, 'history_milestones'),
      where('isPublished', '==', true),
      limit(100),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as HistoryMilestone) }));
    return items.sort((a, b) => (a.sortOrder - b.sortOrder) || (a.yearSort - b.yearSort));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'history_milestones');
  }
}

export async function fetchPublicDeityRecords(): Promise<DeityRecord[]> {
  try {
    const q = query(
      collection(db, 'deity_records'),
      where('isPublished', '==', true),
      limit(100),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as DeityRecord) }));
    return items.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'deity_records');
  }
}

export async function fetchPublicSacPhongRecords(): Promise<SacPhongRecord[]> {
  try {
    const q = query(
      collection(db, 'sac_phong_records'),
      where('isPublished', '==', true),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as SacPhongRecord) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sac_phong_records');
  }
}

export async function fetchPublicFestivals(): Promise<FestivalEvent[]> {
  try {
    const q = query(
      collection(db, 'festivals_events'),
      where('isPublished', '==', true),
      limit(100),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as FestivalEvent) }));
    return items.sort((a, b) => b.year - a.year || b.eventDate.localeCompare(a.eventDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'festivals_events');
  }
}

export async function fetchPublicMediaItems(maxItems = 120): Promise<MediaItem[]> {
  try {
    const q = query(
      collection(db, 'media_items'),
      where('status', '==', 'published'),
      where('storageZone', '==', 'public'),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as MediaItem) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'media_items');
  }
}

export async function fetchPublicCollections(): Promise<MediaCollection[]> {
  try {
    const q = query(
      collection(db, 'media_collections'),
      where('isPublished', '==', true),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as MediaCollection) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'media_collections');
  }
}

export async function fetchPublicCategories(): Promise<Category[]> {
  try {
    const q = query(
      collection(db, 'categories'),
      where('isHidden', '==', false),
      limit(100),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Category) }));
    return items.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function fetchPublicCommitteeMembers(): Promise<CommitteeMember[]> {
  try {
    const q = query(
      collection(db, 'committee_members'),
      where('isPublished', '==', true),
      limit(150),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as CommitteeMember) }));
    return items.sort(
      (a, b) =>
        Number(b.isCurrentTerm) - Number(a.isCurrentTerm) ||
        b.termStartYear - a.termStartYear ||
        a.sortOrder - b.sortOrder,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'committee_members');
  }
}

export async function fetchPublicBenefactors(): Promise<BenefactorPartner[]> {
  try {
    const q = query(
      collection(db, 'benefactors_partners'),
      where('isPublished', '==', true),
      limit(150),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as BenefactorPartner) }));
    return items.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'benefactors_partners');
  }
}

// --- Public Community Submission ---

export async function submitCommunityContribution(
  data: Omit<CommunitySubmission, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = generateDocId('sub');
  try {
    const payload = cleanPayload({
      ...data,
      status: 'pending_review',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'community_submissions', id), payload);
    await createNotificationSafe({
      title: 'Tư liệu mới từ cộng đồng',
      message: `${data.submitterName} vừa gửi tư liệu "${data.title}" chờ kiểm tra và xác minh.`,
      notifType: 'submission',
      targetTab: 'submissions',
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `community_submissions/${id}`);
  }
}

// --- Staff Readers & Writers ---

export async function fetchAllStaffCollection<T>(collectionName: string, maxItems = 150): Promise<(T & { id: string })[]> {
  try {
    const q = query(collection(db, collectionName), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function saveDocumentWithId(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
  isNew: boolean,
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    const payload = cleanPayload({
      ...data,
      ...(isNew ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(doc(db, collectionName, docId), payload);
    } else {
      await updateDoc(doc(db, collectionName, docId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteDocumentById(collectionName: string, docId: string): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchDashboardRealMetrics() {
  try {
    const [
      articlesSnap,
      mediaSnap,
      imagesSnap,
      videosSnap,
      docsSnap,
      pendingSubsSnap,
      pendingArticlesSnap,
      eventsSnap,
      staffSnap,
    ] = await Promise.all([
      getCountFromServer(collection(db, 'articles')),
      getCountFromServer(collection(db, 'media_items')),
      getCountFromServer(query(collection(db, 'media_items'), where('mediaKind', '==', 'image'))),
      getCountFromServer(query(collection(db, 'media_items'), where('mediaKind', '==', 'video'))),
      getCountFromServer(query(collection(db, 'media_items'), where('mediaKind', '==', 'document'))),
      getCountFromServer(query(collection(db, 'community_submissions'), where('status', '==', 'pending_review'))),
      getCountFromServer(query(collection(db, 'articles'), where('status', '==', 'pending_review'))),
      getCountFromServer(collection(db, 'festivals_events')),
      getCountFromServer(collection(db, 'staff_accounts')),
    ]);

    return {
      totalArticles: articlesSnap.data().count,
      totalMedia: mediaSnap.data().count,
      totalImages: imagesSnap.data().count,
      totalVideos: videosSnap.data().count,
      totalDocuments: docsSnap.data().count,
      pendingReviewCount: pendingSubsSnap.data().count + pendingArticlesSnap.data().count,
      pendingSubmissions: pendingSubsSnap.data().count,
      pendingArticles: pendingArticlesSnap.data().count,
      totalEvents: eventsSnap.data().count,
      totalAccounts: staffSnap.data().count,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'dashboard_metrics');
  }
}

// --- Bootstrap Default Roles & Categories (Super Admin Action) ---

export async function initializeSystemDefaults(actor: StaffAccount): Promise<void> {
  for (const roleDef of DEFAULT_ROLES) {
    await setDoc(doc(db, 'roles', roleDef.roleKey), {
      ...roleDef,
      updatedAt: serverTimestamp(),
    });
  }

  const settingsSnap = await getDoc(doc(db, 'site_settings', 'main'));
  if (!settingsSnap.exists()) {
    await saveSiteSettings(DEFAULT_SITE_SETTINGS, actor.uid);
  }

  const defaultCategories: Array<Omit<Category, 'id' | 'createdAt' | 'updatedAt'>> = [
    { name: 'Tin tức của đình', slug: 'tin-tuc-cua-dinh', group: 'article', sortOrder: 1, isHidden: false, createdByUid: actor.uid },
    { name: 'Hoạt động Ban Quản lý', slug: 'hoat-dong-bql', group: 'article', sortOrder: 2, isHidden: false, createdByUid: actor.uid },
    { name: 'Công tác tu bổ, bảo tồn', slug: 'tu-bo-bao-ton', group: 'article', sortOrder: 3, isHidden: false, createdByUid: actor.uid },
    { name: 'Kiến trúc Đình Thần', slug: 'kien-truc-dinh', group: 'image', sortOrder: 1, isHidden: false, createdByUid: actor.uid },
    { name: 'Lễ hội Kỳ yên', slug: 'le-hoi-ky-yen', group: 'event', sortOrder: 1, isHidden: false, createdByUid: actor.uid },
    { name: 'Sắc phong & Hán Nôm', slug: 'sac-phong-han-nom', group: 'media', sortOrder: 1, isHidden: false, createdByUid: actor.uid },
  ];

  for (const cat of defaultCategories) {
    const catId = `cat_${cat.slug.replace(/-/g, '_')}`;
    const existing = await getDoc(doc(db, 'categories', catId));
    if (!existing.exists()) {
      await setDoc(doc(db, 'categories', catId), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  // Register the 3 authentic temple photos provided by the Đình Quản lý if media_items is empty
  const existingMedia = await getDocs(query(collection(db, 'media_items'), limit(1)));
  if (existingMedia.empty) {
    const initialAuthenticMedia: Array<{ id: string; data: Omit<MediaItem, 'id' | 'createdAt' | 'updatedAt'> }> = [
      {
        id: 'med_chanh_dien_goc',
        data: {
          mediaCode: 'TL-KT-001',
          title: 'Toàn cảnh Chánh điện Đình Thần Mỹ Thọ',
          mediaKind: 'image',
          category: 'kien_truc_dinh',
          description: 'Ảnh tư liệu thực tế mặt tiền Chánh điện Đình Thần Mỹ Thọ với mái ngói cổ truyền, lưỡng long chầu nhật và bình phong Long Mã.',
          location: 'Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp',
          providerName: 'Ban Quản lý Đình Thần Mỹ Thọ',
          origin: 'Ảnh tư liệu gốc do Ban Quản lý cung cấp',
          managerUid: actor.uid,
          managerName: actor.displayName,
          storageSource: 'system_upload',
          storageZone: 'public',
          fileUrl: AUTHENTIC_TEMPLE_IMAGES.mainHall,
          thumbnailUrl: AUTHENTIC_TEMPLE_IMAGES.mainHall,
          mimeType: 'image/jpeg',
          isFeatured: true,
          allowDownload: true,
          status: 'published',
        },
      },
      {
        id: 'med_cong_tam_quan_goc',
        data: {
          mediaCode: 'TL-KT-002',
          title: 'Cổng Tam Quan Đình Thần Mỹ Thọ',
          mediaKind: 'image',
          category: 'kien_truc_dinh',
          description: 'Ảnh thực tế Cổng Tam Quan với đôi câu đối Hán Nôm, Đông Môn, Tây Môn và bảng tên Đình Thần Mỹ Thọ tại Ấp Mỹ Thuận.',
          location: 'Quốc lộ 30, Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp',
          providerName: 'Ban Quản lý Đình Thần Mỹ Thọ',
          origin: 'Ảnh tư liệu gốc do Ban Quản lý cung cấp',
          managerUid: actor.uid,
          managerName: actor.displayName,
          storageSource: 'system_upload',
          storageZone: 'public',
          fileUrl: AUTHENTIC_TEMPLE_IMAGES.gate,
          thumbnailUrl: AUTHENTIC_TEMPLE_IMAGES.gate,
          mimeType: 'image/jpeg',
          isFeatured: true,
          allowDownload: true,
          status: 'published',
        },
      },
    ];

    for (const item of initialAuthenticMedia) {
      await setDoc(doc(db, 'media_items', item.id), {
        ...item.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  await logActivitySafe({
    actorUid: actor.uid,
    actorName: actor.displayName,
    actorRole: actor.role,
    action: 'Khởi tạo cấu hình mặc định',
    entityType: 'roles',
    result: 'success',
    summary: 'Đã khởi tạo bộ 5 vai trò, danh mục chuẩn và ảnh nhận diện gốc của Đình Thần Mỹ Thọ.',
  });
}

// --- Database Export & Restore ---

const BACKUP_COLLECTIONS = [
  'site_settings',
  'roles',
  'categories',
  'articles',
  'history_milestones',
  'deity_records',
  'sac_phong_records',
  'festivals_events',
  'media_items',
  'media_collections',
  'committee_members',
  'committee_private_contacts',
  'benefactors_partners',
] as const;

export async function fetchCommitteePrivateContacts(): Promise<Record<string, string>> {
  try {
    const snap = await getDocs(query(collection(db, 'committee_private_contacts'), limit(150)));
    const map: Record<string, string> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as { contactInfo?: unknown };
      if (typeof data.contactInfo === 'string' && data.contactInfo.trim()) {
        map[d.id] = data.contactInfo.trim();
      }
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'committee_private_contacts');
    return {};
  }
}

export async function saveCommitteePrivateContact(
  memberId: string,
  contactInfo: string,
  actorUid: string,
): Promise<void> {
  try {
    await setDoc(doc(db, 'committee_private_contacts', memberId), {
      contactInfo: contactInfo.trim().slice(0, 160),
      updatedByUid: actorUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `committee_private_contacts/${memberId}`);
  }
}

export async function deleteCommitteePrivateContact(memberId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'committee_private_contacts', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `committee_private_contacts/${memberId}`);
  }
}

export async function exportDatabaseBackup(actor: StaffAccount): Promise<{
  exportedAt: string;
  recordCount: number;
  collections: Record<string, Array<{ id: string; data: Record<string, unknown> }>>;
}> {
  const collectionsData: Record<string, Array<{ id: string; data: Record<string, unknown> }>> = {};
  let recordCount = 0;

  for (const colName of BACKUP_COLLECTIONS) {
    const snap = await getDocs(query(collection(db, colName), limit(500)));
    collectionsData[colName] = snap.docs.map((d) => {
      recordCount += 1;
      return { id: d.id, data: d.data() as Record<string, unknown> };
    });
  }

  return {
    exportedAt: new Date().toISOString(),
    recordCount,
    collections: collectionsData,
  };
}

export async function recordBackupLog(
  log: Omit<BackupLog, 'id' | 'createdAt'>,
): Promise<void> {
  try {
    await addDoc(collection(db, 'backup_logs'), {
      ...cleanPayload(log as unknown as Record<string, unknown>),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'backup_logs');
  }
}

export async function restoreDatabaseFromBackup(
  backupPayload: { collections?: Record<string, Array<{ id: string; data: Record<string, unknown> }>> },
  actor: StaffAccount,
): Promise<number> {
  if (!backupPayload?.collections || typeof backupPayload.collections !== 'object') {
    throw new Error('Tệp sao lưu không đúng định dạng.');
  }
  let restored = 0;
  for (const colName of BACKUP_COLLECTIONS) {
    const rows = backupPayload.collections[colName];
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      if (!row?.id || !row?.data || !/^[a-zA-Z0-9_-]{1,128}$/.test(row.id)) continue;
      const sanitized = { ...row.data };
      delete sanitized.createdAt;
      delete sanitized.updatedAt;
      if (colName === 'site_settings' || colName === 'committee_private_contacts') {
        sanitized.updatedByUid = actor.uid;
      }
      await setDoc(doc(db, colName, row.id), {
        ...sanitized,
        ...(colName !== 'site_settings' && colName !== 'roles' && colName !== 'committee_private_contacts'
          ? { createdAt: serverTimestamp() }
          : {}),
        updatedAt: serverTimestamp(),
      });
      restored += 1;
    }
  }
  await logActivitySafe({
    actorUid: actor.uid,
    actorName: actor.displayName,
    actorRole: actor.role,
    action: 'Phục hồi dữ liệu từ bản sao lưu',
    entityType: 'backup_logs',
    result: 'success',
    summary: `Đã phục hồi ${restored} bản ghi cơ sở dữ liệu.`,
  });
  return restored;
}
