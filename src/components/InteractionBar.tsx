import React, { useCallback, useEffect, useState } from 'react';
import {
  EyeOff,
  Heart,
  MessageSquare,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import type { PublicComment, PublicLike, PublicTargetType } from '../types.ts';
import { useGuestIdentity } from '../lib/guestProfile.tsx';
import {
  buildPublicShareUrl,
  deleteCommentByModerator,
  fetchCommentsForTarget,
  fetchLikesForTarget,
  formatCommentTime,
  hideCommentByModerator,
  isSafeTargetId,
  submitCommentForTarget,
  submitLikeForTarget,
} from '../lib/interactions.ts';
import { toVietnameseError } from '../lib/errorMessages.ts';
import { ShareButton } from './ShareButton.tsx';

export function InteractionBar({
  targetType,
  targetId,
  targetTitle,
  shareText,
  defaultCommentsOpen = false,
  compact = false,
}: {
  targetType: PublicTargetType;
  targetId?: string;
  targetTitle: string;
  shareText?: string;
  defaultCommentsOpen?: boolean;
  compact?: boolean;
}) {
  const { visitorId, displayName, setDisplayName, isModerator } = useGuestIdentity();

  const [likes, setLikes] = useState<PublicLike[]>([]);
  const [comments, setComments] = useState<PublicComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(defaultCommentsOpen);

  const [pendingNamePrompt, setPendingNamePrompt] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(displayName);
  const [commentInput, setCommentInput] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [submittingLike, setSubmittingLike] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const safeId = isSafeTargetId(targetId) ? targetId : null;
  const shareUrl = buildPublicShareUrl(targetType, targetId);

  useEffect(() => {
    setNameInput(displayName);
  }, [displayName]);

  const loadData = useCallback(async () => {
    if (!safeId) {
      setLikes([]);
      setComments([]);
      return;
    }
    setLoading(true);
    try {
      const [l, c] = await Promise.all([
        fetchLikesForTarget(targetType, safeId).catch(() => []),
        fetchCommentsForTarget(targetType, safeId).catch(() => []),
      ]);
      setLikes(l);
      setComments(c);
    } finally {
      setLoading(false);
    }
  }, [targetType, safeId]);

  useEffect(() => {
    setFeedback(null);
    loadData();
  }, [loadData]);

  const hasLiked = likes.some((l) => l.visitorId === visitorId);

  const handleLikeClick = async () => {
    if (!safeId || submittingLike) return;
    setFeedback(null);
    if (hasLiked) {
      setFeedback({ type: 'ok', text: 'Bạn đã thích nội dung này.' });
      return;
    }
    if (!displayName.trim()) {
      setPendingNamePrompt(true);
      setCommentsOpen(true);
      return;
    }
    setSubmittingLike(true);
    try {
      const likeId = await submitLikeForTarget({
        targetType,
        targetId: safeId,
        visitorId,
        displayName: displayName.trim(),
      });
      setLikes((prev) => [
        ...prev,
        {
          id: likeId,
          targetType,
          targetId: safeId,
          visitorId,
          displayName: displayName.trim(),
          createdAt: Date.now(),
        },
      ]);
    } catch (err) {
      setFeedback({ type: 'err', text: toVietnameseError(err, 'Chưa thể ghi nhận lượt thích. Vui lòng thử lại.') });
    } finally {
      setSubmittingLike(false);
    }
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameInput.trim();
    if (clean.length < 2) {
      setFeedback({ type: 'err', text: 'Vui lòng nhập tên tối thiểu 2 ký tự.' });
      return;
    }
    setDisplayName(clean);
    setEditingName(false);
    setPendingNamePrompt(false);
    setFeedback({ type: 'ok', text: `Đã lưu tên "${clean}" cho các lần thích và bình luận.` });
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!safeId || submittingComment) return;
    setFeedback(null);
    if (honeypot.trim() !== '') return;

    const effectiveName = (displayName || nameInput).trim();
    if (effectiveName.length < 2) {
      setFeedback({ type: 'err', text: 'Vui lòng nhập tên của bạn (tối thiểu 2 ký tự).' });
      setPendingNamePrompt(true);
      return;
    }
    const cleanContent = commentInput.trim();
    if (cleanContent.length < 2) {
      setFeedback({ type: 'err', text: 'Vui lòng nhập nội dung bình luận.' });
      return;
    }

    setSubmittingComment(true);
    try {
      // Save guest name once so they never need to re-type across articles/photos/videos
      if (effectiveName !== displayName.trim()) {
        setDisplayName(effectiveName);
      }
      const newId = await submitCommentForTarget({
        targetType,
        targetId: safeId,
        targetTitle,
        authorName: effectiveName,
        visitorId,
        content: cleanContent,
      });
      setComments((prev) => [
        {
          id: newId,
          targetType,
          targetId: safeId,
          targetTitle,
          authorName: effectiveName,
          visitorId,
          content: cleanContent,
          status: 'published',
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      setCommentInput('');
      setPendingNamePrompt(false);
      setFeedback({ type: 'ok', text: 'Đã đăng bình luận của bạn.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: toVietnameseError(err, 'Chưa thể đăng bình luận. Vui lòng thử lại sau.'),
      });
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleHideComment = async (commentId?: string) => {
    if (!commentId || !isModerator) return;
    try {
      await hideCommentByModerator(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setFeedback({ type: 'err', text: toVietnameseError(err, 'Không thể ẩn bình luận.') });
    }
  };

  const handleDeleteComment = async (commentId?: string) => {
    if (!commentId || !isModerator) return;
    try {
      await deleteCommentByModerator(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setFeedback({ type: 'err', text: toVietnameseError(err, 'Không thể xóa bình luận.') });
    }
  };

  if (!safeId) {
    return (
      <div className="flex justify-end">
        <ShareButton title={targetTitle} text={shareText} url={shareUrl} />
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5 pt-4 border-t border-[#DFD3BF]'}>
      {/* Action Row: Thích · Bình luận · Chia sẻ */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={submittingLike}
            onClick={handleLikeClick}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-sm border transition-colors ${
              hasLiked
                ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] border-[#DFD3BF] text-[#5E1B16] hover:border-[#B88A3B] hover:bg-[#F8F3EA]'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 ${hasLiked ? 'fill-[#D1AE6E] text-[#D1AE6E]' : 'text-[#B88A3B]'}`}
            />
            <span>{hasLiked ? 'Đã thích' : 'Thích'}</span>
            <span className="tabular-nums font-semibold">({likes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((v) => !v)}
            aria-expanded={commentsOpen}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-sm border transition-colors ${
              commentsOpen
                ? 'bg-[#F8F3EA] border-[#B88A3B] text-[#5E1B16]'
                : 'bg-[#FFFFFF] border-[#DFD3BF] text-[#5E1B16] hover:border-[#B88A3B] hover:bg-[#F8F3EA]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#B88A3B]" />
            <span>Bình luận</span>
            <span className="tabular-nums font-semibold">({comments.length})</span>
          </button>
        </div>

        <ShareButton title={targetTitle} text={shareText} url={shareUrl} />
      </div>

      {feedback && (
        <p
          className={`text-xs px-3 py-2 rounded-sm border ${
            feedback.type === 'ok'
              ? 'bg-[#F8F3EA] border-[#B88A3B]/60 text-[#5E1B16]'
              : 'bg-[#fdf2f1] border-[#b45348]/40 text-[#8a2e24]'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* Expandable Comments & Guest Name Panel */}
      {commentsOpen && (
        <div className="bg-[#F8F3EA] border border-[#DFD3BF] rounded-sm p-4 sm:p-5 space-y-5">
          {/* Guest identity bar (enter name ONCE) */}
          {!displayName.trim() || editingName || pendingNamePrompt ? (
            <form
              onSubmit={handleSaveName}
              className="bg-[#FFFFFF] border border-[#B88A3B]/60 rounded-sm p-3.5 space-y-2.5"
            >
              <label className="block text-xs font-semibold text-[#5E1B16]">
                {pendingNamePrompt
                  ? 'Nhập tên của bạn để thích và bình luận (chỉ cần nhập một lần):'
                  : 'Tên hiển thị của bạn (lưu lại dùng cho mọi bài viết, ảnh, video):'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  className="flex-1 px-3 py-2 text-sm bg-[#F8F3EA]/70 border border-[#DFD3BF] focus:border-[#B88A3B] rounded-sm outline-none text-[#2B1F19]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#5E1B16] hover:bg-[#43120E] text-[#FFFFFF] rounded-sm shrink-0 transition-colors"
                >
                  Lưu tên
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#624E42] bg-[#FFFFFF] border border-[#DFD3BF] px-3 py-2 rounded-sm">
              <span className="inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#B88A3B]" />
                <span>
                  Tham gia với tên: <strong className="text-[#5E1B16]">{displayName}</strong>
                </span>
              </span>
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="font-medium text-[#7A281E] hover:underline"
              >
                Đổi tên
              </button>
            </div>
          )}

          {/* Comment composer */}
          <form onSubmit={handleSubmitComment} className="space-y-2.5">
            <div className="hidden" aria-hidden="true">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>
            <textarea
              rows={compact ? 2 : 3}
              maxLength={1500}
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Viết cảm nghĩ hoặc bình luận của bạn..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#DFD3BF] focus:border-[#B88A3B] rounded-sm outline-none text-[#2B1F19]"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#624E42] tabular-nums">
                {commentInput.length}/1500
              </span>
              <button
                type="submit"
                disabled={submittingComment}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#5E1B16] hover:bg-[#43120E] disabled:opacity-60 text-[#FFFFFF] rounded-sm transition-colors"
              >
                <Send className="w-3.5 h-3.5 text-[#D1AE6E]" />
                <span>{submittingComment ? 'Đang gửi...' : 'Gửi bình luận'}</span>
              </button>
            </div>
          </form>

          {/* Comment List */}
          <div className="space-y-3 pt-2 border-t border-[#DFD3BF]">
            {loading ? (
              <p className="text-xs text-[#624E42]">Đang tải bình luận...</p>
            ) : comments.length === 0 ? (
              <p className="text-xs text-[#624E42] italic">
                Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nghĩ!
              </p>
            ) : (
              comments.map((c) => (
                <article
                  key={c.id}
                  className="bg-[#FFFFFF] border border-[#DFD3BF] rounded-sm p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold text-[#5E1B16] truncate">
                        {c.authorName}
                      </span>
                      <span className="text-[11px] text-[#624E42] shrink-0">
                        · {formatCommentTime(c.createdAt)}
                      </span>
                    </div>
                    {isModerator && c.id && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleHideComment(c.id)}
                          title="Ẩn bình luận"
                          aria-label="Ẩn bình luận"
                          className="p-1 text-[#624E42] hover:text-[#5E1B16]"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(c.id)}
                          title="Xóa bình luận"
                          aria-label="Xóa bình luận"
                          className="p-1 text-[#624E42] hover:text-[#8a2e24]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-[#2B1F19] leading-relaxed whitespace-pre-wrap break-words">
                    {c.content}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
