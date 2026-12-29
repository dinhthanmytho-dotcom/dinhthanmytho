import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { PublicComment, PublicLike, PublicTargetType } from '../types.ts';
import { db, handleFirestoreError, OperationType } from './firebase.ts';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

const DEFAULT_PUBLIC_SITE_ORIGIN = 'https://dinhthanmytho.vercel.app';

export function getPublicSiteOrigin(): string {
  const configured =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_PUBLIC_SITE_URL
      ? String(import.meta.env.VITE_PUBLIC_SITE_URL).trim().replace(/\/+$/, '')
      : '';
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const { origin, hostname } = window.location;
    const isPrivatePreviewHost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.run.app') ||
      hostname.includes('aistudio.google.com') ||
      hostname.includes('googleusercontent.com');
    if (!isPrivatePreviewHost && origin.startsWith('https://')) {
      return origin;
    }
  }

  return DEFAULT_PUBLIC_SITE_ORIGIN;
}

export function toPublicShareUrl(rawUrl?: string): string {
  const baseOrigin = getPublicSiteOrigin();
  if (!rawUrl) {
    if (typeof window === 'undefined') return baseOrigin;
    return `${baseOrigin}${window.location.pathname}${window.location.search}`;
  }
  try {
    const parsed = new URL(rawUrl, baseOrigin);
    const isPrivatePreviewHost =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname.endsWith('.run.app') ||
      parsed.hostname.includes('aistudio.google.com') ||
      parsed.hostname.includes('googleusercontent.com');
    if (isPrivatePreviewHost) {
      return `${baseOrigin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return parsed.toString();
  } catch {
    return baseOrigin;
  }
}

export function isSafeTargetId(id?: string): id is string {
  return Boolean(id && SAFE_ID_RE.test(id));
}

export function buildPublicShareUrl(targetType: PublicTargetType, targetId?: string): string {
  const origin = getPublicSiteOrigin();
  if (!targetId) {
    if (typeof window === 'undefined') return origin;
    return `${origin}${window.location.pathname}`;
  }
  const encoded = encodeURIComponent(targetId);
  switch (targetType) {
    case 'article':
      return `${origin}/tin-tuc?bai-viet=${encoded}`;
    case 'festival':
      return `${origin}/le-hoi?su-kien=${encoded}`;
    case 'sac_phong':
      return `${origin}/sac-phong-tu-lieu?tu-lieu=${encoded}`;
    case 'media':
    default:
      return `${origin}/thu-vien?media=${encoded}`;
  }
}

export function formatCommentTime(value: unknown): string {
  if (!value) return 'Vừa xong';
  let ms: number | null = null;
  if (typeof value === 'object' && value !== null) {
    const maybe = value as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') ms = maybe.toMillis();
    else if (typeof maybe.seconds === 'number') ms = maybe.seconds * 1000;
  } else if (typeof value === 'number') {
    ms = value;
  } else if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) ms = parsed;
  }
  if (!ms) return 'Vừa xong';
  const d = new Date(ms);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTimestampMillis(value: unknown): number {
  if (!value) return Date.now();
  if (typeof value === 'object' && value !== null) {
    const maybe = value as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  return 0;
}

export async function fetchLikesForTarget(
  targetType: PublicTargetType,
  targetId: string
): Promise<PublicLike[]> {
  if (!isSafeTargetId(targetId)) return [];
  const path = 'public_likes';
  try {
    const q = query(
      collection(db, path),
      where('targetType', '==', targetType),
      where('targetId', '==', targetId),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicLike, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitLikeForTarget(input: {
  targetType: PublicTargetType;
  targetId: string;
  visitorId: string;
  displayName: string;
}): Promise<string> {
  const cleanName = input.displayName.trim().slice(0, 80);
  if (!isSafeTargetId(input.targetId)) {
    throw new Error('Mã nội dung không hợp lệ.');
  }
  if (!/^[a-zA-Z0-9_-]{8,48}$/.test(input.visitorId)) {
    throw new Error('Mã định danh khách không hợp lệ.');
  }
  if (!cleanName) {
    throw new Error('Vui lòng nhập tên của bạn.');
  }

  const likeId = `${input.targetType}_${input.targetId}_${input.visitorId}`;
  const path = `public_likes/${likeId}`;
  try {
    await setDoc(doc(db, 'public_likes', likeId), {
      targetType: input.targetType,
      targetId: input.targetId,
      visitorId: input.visitorId,
      displayName: cleanName,
      createdAt: serverTimestamp(),
    });
    return likeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCommentsForTarget(
  targetType: PublicTargetType,
  targetId: string
): Promise<PublicComment[]> {
  if (!isSafeTargetId(targetId)) return [];
  const path = 'public_comments';
  try {
    const q = query(
      collection(db, path),
      where('targetType', '==', targetType),
      where('targetId', '==', targetId),
      where('status', '==', 'published'),
      limit(100)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicComment, 'id'>) }));
    return list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitCommentForTarget(input: {
  targetType: PublicTargetType;
  targetId: string;
  targetTitle?: string;
  authorName: string;
  visitorId: string;
  content: string;
}): Promise<string> {
  const cleanAuthor = input.authorName.trim().slice(0, 80);
  const cleanContent = input.content.trim().slice(0, 1500);
  const cleanTitle = input.targetTitle?.trim().slice(0, 220);

  if (!isSafeTargetId(input.targetId)) {
    throw new Error('Mã nội dung không hợp lệ.');
  }
  if (!/^[a-zA-Z0-9_-]{8,48}$/.test(input.visitorId)) {
    throw new Error('Mã định danh khách không hợp lệ.');
  }
  if (cleanAuthor.length < 2) {
    throw new Error('Vui lòng nhập tên tối thiểu 2 ký tự.');
  }
  if (cleanContent.length < 2) {
    throw new Error('Nội dung bình luận tối thiểu 2 ký tự.');
  }

  const payload: Record<string, unknown> = {
    targetType: input.targetType,
    targetId: input.targetId,
    authorName: cleanAuthor,
    visitorId: input.visitorId,
    content: cleanContent,
    status: 'published',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanTitle) payload.targetTitle = cleanTitle;

  const path = 'public_comments';
  try {
    const ref = await addDoc(collection(db, path), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function hideCommentByModerator(commentId: string): Promise<void> {
  const path = `public_comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'public_comments', commentId), {
      status: 'hidden',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommentByModerator(commentId: string): Promise<void> {
  const path = `public_comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'public_comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
