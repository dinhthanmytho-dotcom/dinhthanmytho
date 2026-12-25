import React, { useEffect, useState } from 'react';
import {
  CheckCircle,
  ExternalLink,
  FileText,
  HelpCircle,
  Inbox,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  CommunitySubmission,
  MediaCategory,
  MediaKind,
  StaffAccount,
} from '../../types.ts';
import { MEDIA_CATEGORY_LABELS, SUBMISSION_STATUS_LABELS } from '../../types.ts';
import {
  createNotificationSafe,
  deleteDocumentById,
  fetchAllStaffCollection,
  generateDocId,
  logActivitySafe,
  saveDocumentWithId,
} from '../../lib/db.ts';
import { formatTimestampVi, toVietnameseError } from '../../lib/errorMessages.ts';
import { deleteStoredFile, promoteStoredFile, resolveDisplayUrl } from '../../lib/uploadClient.ts';
import { ResilientImage } from '../../components/HeritageMotifs.tsx';
import { ConfirmModal } from '../../components/ConfirmModal.tsx';

export function SubmissionsReviewManager({ currentUser }: { currentUser: StaffAccount }) {
  const [submissions, setSubmissions] = useState<CommunitySubmission[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<'all' | CommunitySubmission['status']>('pending_review');
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [selected, setSelected] = useState<CommunitySubmission | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [targetCategory, setTargetCategory] = useState<MediaCategory>('tai_lieu_khac');
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [confirmDeleteSub, setConfirmDeleteSub] = useState<CommunitySubmission | null>(null);

  const canReview =
    currentUser.role === 'super_admin' ||
    currentUser.role === 'management_board' ||
    currentUser.role === 'archivist';
  const canPublishDirectly =
    currentUser.role === 'super_admin' || currentUser.role === 'management_board';

  const loadSubmissions = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const list = await fetchAllStaffCollection<CommunitySubmission>('community_submissions', 120);
      list.sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
        return tb - ta;
      });
      setSubmissions(list);

      const urlMap: Record<string, string> = {};
      await Promise.all(
        list.slice(0, 40).map(async (sub) => {
          if (sub.mediaFileUrl && sub.mediaFileUrl.startsWith('/api/files/private/')) {
            const signed = await resolveDisplayUrl(sub.mediaFileUrl);
            if (signed) urlMap[`media_${sub.id}`] = signed;
          }
          if (sub.docFileUrl && sub.docFileUrl.startsWith('/api/files/private/')) {
            const signedDoc = await resolveDisplayUrl(sub.docFileUrl);
            if (signedDoc) urlMap[`doc_${sub.id}`] = signedDoc;
          }
        }),
      );
      setSignedUrls(urlMap);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách tư liệu đóng góp.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubmissions();
  }, []);

  const inferMediaKind = (sub: CommunitySubmission): MediaKind => {
    const mime = (sub.mediaMimeType || '').toLowerCase();
    if (mime.startsWith('video/')) return 'video';
    if (mime.startsWith('image/')) return 'image';
    if (sub.mediaFileUrl) {
      if (/\.(mp4|mov|webm)(\?|$)/i.test(sub.mediaFileUrl)) return 'video';
      if (/\.(jpe?g|png|webp|heic|heif)(\?|$)/i.test(sub.mediaFileUrl)) return 'image';
    }
    return 'document';
  };

  const handleApprove = async (sub: CommunitySubmission) => {
    if (!sub.id || !canReview) return;
    setProcessingId(sub.id);
    setErrorMsg('');
    setStatusMsg('');

    try {
      const shouldPublish = canPublishDirectly && publishImmediately;
      const targetZone = shouldPublish ? 'public' : 'internal';
      const primaryUrl = sub.mediaFileUrl || sub.docFileUrl || '';
      let promotedUrl = primaryUrl;

      if (primaryUrl.startsWith('/api/files/private/')) {
        promotedUrl = await promoteStoredFile(primaryUrl, targetZone);
      }

      if (promotedUrl) {
        const mediaKind = inferMediaKind(sub);
        const mediaId = generateDocId('med');
        await saveDocumentWithId(
          'media_items',
          mediaId,
          {
            mediaCode: `CD-${Date.now().toString().slice(-5)}`,
            title: sub.title,
            mediaKind,
            category: targetCategory,
            description: `${sub.description}${sub.periodInfo ? `\nNiên đại: ${sub.periodInfo}` : ''}`,
            origin: sub.origin || `Cộng đồng đóng góp (${sub.submitterName})`,
            providerName: sub.submitterName,
            managerUid: currentUser.uid,
            managerName: currentUser.displayName,
            storageSource: 'system_upload',
            storageZone: targetZone,
            fileUrl: promotedUrl,
            thumbnailUrl: mediaKind === 'image' ? promotedUrl : '',
            mimeType: sub.mediaMimeType || '',
            isFeatured: false,
            allowDownload: true,
            status: shouldPublish ? 'published' : 'pending_review',
          },
          true,
        );
      }

      await saveDocumentWithId(
        'community_submissions',
        sub.id,
        {
          status: 'approved',
          reviewNote: reviewNote.trim() || 'Đã tiếp nhận và kiểm tra hợp lệ.',
          reviewedByUid: currentUser.uid,
          reviewedByName: currentUser.displayName,
        },
        false,
      );

      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Chấp nhận tư liệu cộng đồng',
        entityType: 'community_submissions',
        entityId: sub.id,
        result: 'success',
        summary: `Đã chấp nhận đóng góp "${sub.title}" từ ${sub.submitterName}.`,
      });

      await createNotificationSafe({
        title: 'Đã duyệt tư liệu đóng góp',
        message: `${currentUser.displayName} đã tiếp nhận tư liệu "${sub.title}".`,
        notifType: 'approved',
        targetTab: 'submissions',
        createdByUid: currentUser.uid,
      });

      setStatusMsg(
        shouldPublish
          ? `Đã chấp nhận "${sub.title}" và xuất bản ra thư viện công khai.`
          : `Đã tiếp nhận "${sub.title}" vào kho nội bộ chờ Ban Quản lý công khai.`,
      );
      setSelected(null);
      setReviewNote('');
      await loadSubmissions();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xử lý duyệt hồ sơ này.'));
    } finally {
      setProcessingId(null);
    }
  };

  const handleStatusDecision = async (
    sub: CommunitySubmission,
    nextStatus: 'needs_more_info' | 'rejected',
  ) => {
    if (!sub.id || !canReview) return;
    setProcessingId(sub.id);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await saveDocumentWithId(
        'community_submissions',
        sub.id,
        {
          status: nextStatus,
          reviewNote:
            reviewNote.trim() ||
            (nextStatus === 'needs_more_info'
              ? 'Cần bổ sung thêm thông tin nguồn gốc hoặc ảnh rõ nét hơn.'
              : 'Tư liệu chưa phù hợp với phạm vi lưu trữ của Đình Thần Mỹ Thọ.'),
          reviewedByUid: currentUser.uid,
          reviewedByName: currentUser.displayName,
        },
        false,
      );

      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action:
          nextStatus === 'needs_more_info'
            ? 'Yêu cầu bổ sung tư liệu cộng đồng'
            : 'Từ chối tư liệu cộng đồng',
        entityType: 'community_submissions',
        entityId: sub.id,
        result: 'success',
        summary: `Cập nhật trạng thái hồ sơ "${sub.title}" sang ${SUBMISSION_STATUS_LABELS[nextStatus]}.`,
      });

      setStatusMsg(`Đã cập nhật trạng thái hồ sơ "${sub.title}".`);
      setSelected(null);
      setReviewNote('');
      await loadSubmissions();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể cập nhật trạng thái hồ sơ.'));
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteSubmission = async (sub: CommunitySubmission) => {
    if (!sub.id || currentUser.role !== 'super_admin') return;
    try {
      if (sub.mediaFileUrl) await deleteStoredFile(sub.mediaFileUrl);
      if (sub.docFileUrl) await deleteStoredFile(sub.docFileUrl);
      await deleteDocumentById('community_submissions', sub.id);
      setStatusMsg(`Đã xóa hồ sơ đóng góp "${sub.title}".`);
      await loadSubmissions();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xóa hồ sơ đóng góp.'));
    }
  };

  const filtered = submissions.filter((s) => (statusFilter === 'all' ? true : s.status === statusFilter));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">
            Kiểm duyệt Đóng góp từ Cộng đồng
          </h2>
          <p className="text-sm text-[#493326]/80">
            Mọi hình ảnh và tài liệu người dân gửi lên đều được cách ly tại khu vực chờ duyệt cho đến khi Ban Quản lý xác minh.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | CommunitySubmission['status'])}
          className="px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-sm shrink-0"
        >
          <option value="pending_review">Đang chờ duyệt</option>
          <option value="needs_more_info">Yêu cầu bổ sung</option>
          <option value="approved">Đã chấp nhận</option>
          <option value="rejected">Không phù hợp</option>
          <option value="all">Tất cả hồ sơ</option>
        </select>
      </div>

      {errorMsg && (
        <div className="p-3 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25]">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs text-[#332A23]">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-[#493326]">Đang tải danh sách đóng góp...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-10 text-center space-y-2">
          <Inbox className="w-8 h-8 text-[#A77B38] mx-auto" />
          <p className="text-sm text-[#493326]/80">Không có hồ sơ đóng góp nào trong trạng thái này.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((sub) => {
            const mediaPreview = (sub.id && signedUrls[`media_${sub.id}`]) || sub.mediaFileUrl;
            const docPreview = (sub.id && signedUrls[`doc_${sub.id}`]) || sub.docFileUrl;
            const kind = inferMediaKind(sub);
            const isSelected = selected?.id === sub.id;

            return (
              <div
                key={sub.id}
                className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-5 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="text-xs text-[#7D1F25] font-medium flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{SUBMISSION_STATUS_LABELS[sub.status]}</span>
                      <span aria-hidden="true">·</span>
                      <span>Người gửi: {sub.submitterName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Liên hệ: {sub.submitterContact}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestampVi(sub.createdAt)}</span>
                    </div>
                    <h3 className="font-serif-heritage text-xl font-bold text-[#332A23]">{sub.title}</h3>
                    <p className="text-sm text-[#493326] whitespace-pre-line">{sub.description}</p>

                    <div className="text-xs text-[#493326]/80 space-y-0.5 pt-1">
                      {sub.origin && <p>Nguồn gốc: {sub.origin}</p>}
                      {sub.periodInfo && <p>Thời kỳ: {sub.periodInfo}</p>}
                      {sub.notes && <p>Ghi chú thêm: {sub.notes}</p>}
                      {sub.reviewNote && (
                        <p className="text-[#7D1F25] font-medium pt-1">
                          Ghi chú kiểm duyệt ({sub.reviewedByName || 'Ban Quản lý'}): {sub.reviewNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Preview Box */}
                  {(mediaPreview || docPreview) && (
                    <div className="w-full md:w-56 shrink-0 space-y-2">
                      {mediaPreview && kind === 'image' && (
                        <a href={mediaPreview} target="_blank" rel="noreferrer" className="block rounded overflow-hidden border border-[#D7B875] bg-[#F5EBD6]/55 p-1 flex items-center justify-center">
                          <ResilientImage
                            src={mediaPreview}
                            alt={sub.title}
                            className="w-full h-auto max-h-56 object-contain"
                            fallbackTitle={sub.title}
                          />
                        </a>
                      )}
                      {mediaPreview && kind === 'video' && (
                        <video src={mediaPreview} controls className="w-full h-36 rounded bg-black" />
                      )}
                      {(docPreview || (mediaPreview && kind === 'document')) && (
                        <a
                          href={docPreview || mediaPreview}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#A77B38] bg-[#F5EBD6] text-xs font-medium text-[#332A23] w-full justify-center"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#7D1F25]" />
                          <span className="truncate">{sub.docFileName || sub.mediaFileName || 'Mở tài liệu đính kèm'}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Bar */}
                {canReview && (
                  <div className="pt-3 border-t border-[#D7B875]/35 space-y-3">
                    {isSelected ? (
                      <div className="bg-[#FBF8F0] border border-[#D7B875] rounded-md p-4 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="block font-semibold text-[#493326] mb-1">
                              Phân loại danh mục nếu chấp nhận lưu kho
                            </label>
                            <select
                              value={targetCategory}
                              onChange={(e) => setTargetCategory(e.target.value as MediaCategory)}
                              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                            >
                              {(Object.keys(MEDIA_CATEGORY_LABELS) as MediaCategory[]).map((k) => (
                                <option key={k} value={k}>
                                  {MEDIA_CATEGORY_LABELS[k]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block font-semibold text-[#493326] mb-1">
                              Ghi chú kiểm duyệt / Lý do xử lý
                            </label>
                            <input
                              type="text"
                              value={reviewNote}
                              onChange={(e) => setReviewNote(e.target.value)}
                              placeholder="Ví dụ: Đã đối chiếu thông tin với Ban Tế tự..."
                              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                            />
                          </div>
                        </div>

                        {canPublishDirectly && (
                          <label className="inline-flex items-center gap-2 text-xs text-[#332A23]">
                            <input
                              type="checkbox"
                              checked={publishImmediately}
                              onChange={(e) => setPublishImmediately(e.target.checked)}
                            />
                            <span>Xuất bản ngay ra Thư viện tư liệu số công khai sau khi chấp nhận</span>
                          </label>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={processingId === sub.id}
                            onClick={() => handleApprove(sub)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Chấp nhận &amp; Lưu kho</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingId === sub.id}
                            onClick={() => handleStatusDecision(sub, 'needs_more_info')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#A77B38] text-[#FBF8F0] text-xs font-semibold"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span>Yêu cầu bổ sung</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingId === sub.id}
                            onClick={() => handleStatusDecision(sub, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-[#7D1F25]/50 text-[#7D1F25] text-xs font-semibold"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Từ chối</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelected(null)}
                            className="px-3 py-2 rounded border border-[#D7B875] text-xs"
                          >
                            Đóng
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(sub);
                            setReviewNote(sub.reviewNote || '');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Xử lý &amp; Duyệt hồ sơ</span>
                        </button>

                        {currentUser.role === 'super_admin' && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSub(sub)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Xóa</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteSub)}
        title="Xác nhận xóa hồ sơ đóng góp"
        message={`Bạn chắc chắn muốn xóa hồ sơ "${confirmDeleteSub?.title || ''}" và tệp đính kèm?`}
        confirmLabel="Xóa hồ sơ"
        onCancel={() => setConfirmDeleteSub(null)}
        onConfirm={() => {
          const target = confirmDeleteSub;
          setConfirmDeleteSub(null);
          if (target) handleDeleteSubmission(target);
        }}
      />
    </div>
  );
}
