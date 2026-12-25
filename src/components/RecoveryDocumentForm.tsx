import React from 'react';
import { AlertTriangle, CheckCircle2, FileJson } from 'lucide-react';
import {
  MEDIA_CATEGORY_LABELS,
  type MediaCategory,
  type MediaItem,
  type MediaKind,
  type StorageZone,
} from '../types.ts';
import {
  buildCommitteeMemberDocumentPayload,
  buildMediaItemDocumentPayload,
  EXPECTED_FIREBASE_PROJECT_ID,
  EXPECTED_FIRESTORE_DATABASE_ID,
  validateCommitteeMemberCreateDraft,
  validateMediaItemCreateDraft,
  type CommitteeMemberCreateDraft,
  type MediaItemCreateDraft,
} from '../lib/recoveryDocumentBuilder.ts';
import type { PreparedRecoveryAssets } from '../lib/imageRecovery.ts';

const MEDIA_KIND_OPTIONS: Array<{ value: MediaKind; label: string }> = [
  { value: 'image', label: 'Hình ảnh (image)' },
  { value: 'document', label: 'Tài liệu (document)' },
  { value: 'video', label: 'Video (video)' },
];

const MEDIA_STATUS_OPTIONS: Array<{ value: MediaItem['status']; label: string }> = [
  { value: 'draft', label: 'Bản nháp (draft)' },
  { value: 'pending_review', label: 'Chờ duyệt (pending_review)' },
  { value: 'published', label: 'Đã xuất bản (published)' },
  { value: 'hidden', label: 'Đang ẩn (hidden)' },
  { value: 'archived', label: 'Đã lưu trữ (archived)' },
];

const STORAGE_ZONE_OPTIONS: Array<{ value: StorageZone; label: string }> = [
  { value: 'public', label: 'Công khai (public)' },
  { value: 'internal', label: 'Nội bộ (internal)' },
  { value: 'archive', label: 'Lưu trữ (archive)' },
];

export function RecoveryDocumentForm({
  collectionName,
  docId,
  fallbackHint,
  mediaDraft,
  committeeDraft,
  onChangeMedia,
  onChangeCommittee,
  preparedAssets,
  managerUid,
  managerName,
  disabled,
}: {
  collectionName: 'media_items' | 'committee_members';
  docId: string;
  fallbackHint: string;
  mediaDraft: MediaItemCreateDraft;
  committeeDraft: CommitteeMemberCreateDraft;
  onChangeMedia: (next: MediaItemCreateDraft) => void;
  onChangeCommittee: (next: CommitteeMemberCreateDraft) => void;
  preparedAssets?: PreparedRecoveryAssets;
  managerUid: string;
  managerName: string;
  disabled?: boolean;
}) {
  const errors =
    collectionName === 'media_items'
      ? validateMediaItemCreateDraft(mediaDraft)
      : validateCommitteeMemberCreateDraft(committeeDraft);

  let previewObject: Record<string, unknown> | null = null;
  if (errors.length === 0) {
    try {
      const publicUrl =
        preparedAssets?.publicUrl || '<URL GitHub Pages sau khi tải & xác minh bước 1>';
      const sizeBytes = preparedAssets?.sizeBytes || 1;
      const mimeType = preparedAssets?.mimeType || 'image/jpeg';
      const payload =
        collectionName === 'media_items'
          ? buildMediaItemDocumentPayload({
              draft: mediaDraft,
              publicUrl,
              fileSizeBytes: sizeBytes,
              mimeType,
              managerUid,
              managerName,
              createdAtValue: 'serverTimestamp()',
              updatedAtValue: 'serverTimestamp()',
            })
          : buildCommitteeMemberDocumentPayload({
              draft: committeeDraft,
              avatarUrl: publicUrl,
              createdByUid: managerUid,
              createdAtValue: 'serverTimestamp()',
              updatedAtValue: 'serverTimestamp()',
            });
      previewObject = {
        _target: {
          projectId: EXPECTED_FIREBASE_PROJECT_ID,
          databaseId: EXPECTED_FIRESTORE_DATABASE_ID,
          collection: collectionName,
          docId,
          mode: 'setDoc (refuses overwrite if exists)',
        },
        ...(preparedAssets
          ? {
              _verifiedAssets: {
                driveExternalId: preparedAssets.driveRef.externalId,
                drivePath: preparedAssets.driveRef.storagePath,
                githubPath: preparedAssets.githubRef.storagePath,
                sha256: preparedAssets.sha256,
              },
            }
          : {}),
        documentData: payload,
      };
    } catch {
      previewObject = null;
    }
  }

  return (
    <div className="rounded-lg border border-[#A77B38]/70 bg-[#FBF8F0] p-4 space-y-4">
      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-[#7D1F25]">
          Biểu mẫu metadata bắt buộc — Tạo mới đúng ID gốc
        </p>
        <p className="text-[11px] text-[#493326]/85 leading-relaxed">
          Document ID sẽ giữ cố định là <code>{docId}</code> (không tự sinh ID mới, từ chối ghi đè nếu document đã tồn tại).
          Hệ thống <strong>không tự điền sẵn</strong> tiêu đề, mô tả, tác giả, ngày tháng hay họ tên để tránh sai lệch lịch sử.
        </p>
        <p className="text-[11px] text-[#493326]/70">
          Gợi ý đối chiếu ngoài lề (chỉ tham khảo, không tự ghi): <em>{fallbackHint}</em>
        </p>
      </div>

      {collectionName === 'media_items' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Mã tư liệu (mediaCode) *</span>
            <input
              type="text"
              disabled={disabled}
              value={mediaDraft.mediaCode}
              onChange={(e) => onChangeMedia({ ...mediaDraft, mediaCode: e.target.value })}
              placeholder="Nhập mã tư liệu do bạn xác nhận"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Loại tư liệu (mediaKind) *</span>
            <select
              disabled={disabled}
              value={mediaDraft.mediaKind}
              onChange={(e) =>
                onChangeMedia({ ...mediaDraft, mediaKind: e.target.value as MediaKind | '' })
              }
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            >
              <option value="">-- Chọn loại tư liệu --</option>
              {MEDIA_KIND_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold text-[#332A23]">Tiêu đề tư liệu (title) *</span>
            <input
              type="text"
              disabled={disabled}
              value={mediaDraft.title}
              onChange={(e) => onChangeMedia({ ...mediaDraft, title: e.target.value })}
              placeholder="Nhập tiêu đề chính xác từ tư liệu gốc"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Nhóm chuyên mục (category) *</span>
            <select
              disabled={disabled}
              value={mediaDraft.category}
              onChange={(e) =>
                onChangeMedia({ ...mediaDraft, category: e.target.value as MediaCategory | '' })
              }
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            >
              <option value="">-- Chọn chuyên mục --</option>
              {(Object.entries(MEDIA_CATEGORY_LABELS) as Array<[MediaCategory, string]>).map(
                ([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Vùng lưu trữ (storageZone) *</span>
            <select
              disabled={disabled}
              value={mediaDraft.storageZone}
              onChange={(e) =>
                onChangeMedia({ ...mediaDraft, storageZone: e.target.value as StorageZone })
              }
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            >
              {STORAGE_ZONE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Trạng thái (status) *</span>
            <select
              disabled={disabled}
              value={mediaDraft.status}
              onChange={(e) =>
                onChangeMedia({ ...mediaDraft, status: e.target.value as MediaItem['status'] })
              }
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            >
              {MEDIA_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Năm tư liệu (tùy chọn)</span>
            <input
              type="text"
              inputMode="numeric"
              disabled={disabled}
              value={mediaDraft.capturedYear}
              onChange={(e) => onChangeMedia({ ...mediaDraft, capturedYear: e.target.value })}
              placeholder="VD: 2026 (để trống nếu chưa rõ)"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Ngày chụp/lập (tùy chọn)</span>
            <input
              type="text"
              disabled={disabled}
              value={mediaDraft.capturedDate}
              onChange={(e) => onChangeMedia({ ...mediaDraft, capturedDate: e.target.value })}
              placeholder="Để trống nếu chưa xác minh"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Người/đơn vị cung cấp (tùy chọn)</span>
            <input
              type="text"
              disabled={disabled}
              value={mediaDraft.providerName}
              onChange={(e) => onChangeMedia({ ...mediaDraft, providerName: e.target.value })}
              placeholder="Để trống nếu chưa xác minh"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Địa điểm (tùy chọn)</span>
            <input
              type="text"
              disabled={disabled}
              value={mediaDraft.location}
              onChange={(e) => onChangeMedia({ ...mediaDraft, location: e.target.value })}
              placeholder="Để trống nếu chưa xác minh"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Xuất xứ / nguồn (tùy chọn)</span>
            <input
              type="text"
              disabled={disabled}
              value={mediaDraft.origin}
              onChange={(e) => onChangeMedia({ ...mediaDraft, origin: e.target.value })}
              placeholder="Để trống nếu chưa xác minh"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold text-[#332A23]">Mô tả (tùy chọn)</span>
            <textarea
              rows={2}
              disabled={disabled}
              value={mediaDraft.description}
              onChange={(e) => onChangeMedia({ ...mediaDraft, description: e.target.value })}
              placeholder="Để trống nếu chưa có mô tả xác thực"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <div className="sm:col-span-2 flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#332A23]">
              <input
                type="checkbox"
                disabled={disabled}
                checked={mediaDraft.isFeatured}
                onChange={(e) => onChangeMedia({ ...mediaDraft, isFeatured: e.target.checked })}
              />
              <span>Hiển thị nổi bật</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[#332A23]">
              <input
                type="checkbox"
                disabled={disabled}
                checked={mediaDraft.allowDownload}
                onChange={(e) => onChangeMedia({ ...mediaDraft, allowDownload: e.target.checked })}
              />
              <span>Cho phép tải xuống</span>
            </label>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Họ và tên (fullName) *</span>
            <input
              type="text"
              disabled={disabled}
              value={committeeDraft.fullName}
              onChange={(e) => onChangeCommittee({ ...committeeDraft, fullName: e.target.value })}
              placeholder="Nhập đúng họ tên thành viên"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Chức vụ (position) *</span>
            <input
              type="text"
              disabled={disabled}
              value={committeeDraft.position}
              onChange={(e) => onChangeCommittee({ ...committeeDraft, position: e.target.value })}
              placeholder="Nhập đúng chức vụ xác nhận"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Nhiệm kỳ (termLabel) *</span>
            <input
              type="text"
              disabled={disabled}
              value={committeeDraft.termLabel}
              onChange={(e) => onChangeCommittee({ ...committeeDraft, termLabel: e.target.value })}
              placeholder="VD: 2026 - 2031"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Năm bắt đầu nhiệm kỳ (termStartYear) *</span>
            <input
              type="text"
              inputMode="numeric"
              disabled={disabled}
              value={committeeDraft.termStartYear}
              onChange={(e) =>
                onChangeCommittee({ ...committeeDraft, termStartYear: e.target.value })
              }
              placeholder="VD: 2026"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Thứ tự hiển thị (sortOrder) *</span>
            <input
              type="text"
              inputMode="numeric"
              disabled={disabled}
              value={committeeDraft.sortOrder}
              onChange={(e) => onChangeCommittee({ ...committeeDraft, sortOrder: e.target.value })}
              placeholder="VD: 1, 2, 3..."
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#332A23]">Ghi chú liên hệ (không ghi công khai)</span>
            <input
              type="text"
              disabled
              value=""
              onChange={() => {}}
              placeholder="Lưu nội bộ tại Quản trị → Ban Tế tự sau khi tạo"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#F5EBD6]/60 text-[#493326]/70 cursor-not-allowed"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold text-[#332A23]">Ghi chú giới thiệu (tùy chọn)</span>
            <textarea
              rows={2}
              disabled={disabled}
              value={committeeDraft.bioNote}
              onChange={(e) => onChangeCommittee({ ...committeeDraft, bioNote: e.target.value })}
              placeholder="Để trống nếu chưa có thông tin xác nhận"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FFFFFF] text-[#332A23] disabled:opacity-60"
            />
          </label>

          <div className="sm:col-span-2 flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#332A23]">
              <input
                type="checkbox"
                disabled={disabled}
                checked={committeeDraft.isCurrentTerm}
                onChange={(e) =>
                  onChangeCommittee({ ...committeeDraft, isCurrentTerm: e.target.checked })
                }
              />
              <span>Nhiệm kỳ hiện tại</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[#332A23]">
              <input
                type="checkbox"
                disabled={disabled}
                checked={committeeDraft.isPublished}
                onChange={(e) =>
                  onChangeCommittee({ ...committeeDraft, isPublished: e.target.checked })
                }
              />
              <span>Xuất bản công khai ngay khi tạo</span>
            </label>
          </div>
        </div>
      )}

      {/* Validation Status */}
      {errors.length > 0 ? (
        <div className="rounded border border-[#7D1F25]/40 bg-[#7D1F25]/10 p-3 text-xs text-[#7D1F25] space-y-1">
          <p className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Cần hoàn tất {errors.length} mục bắt buộc trước khi xác nhận tạo document:</span>
          </p>
          <ul className="list-disc pl-5 space-y-0.5">
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#332A23] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#A77B38]" />
            <span>Metadata hợp lệ theo đúng cấu trúc Firestore Rules hiện tại.</span>
          </p>
          {previewObject && (
            <div className="rounded border border-[#D7B875] bg-[#FFFFFF] p-3 space-y-1.5">
              <p className="text-[11px] font-semibold text-[#332A23] flex items-center gap-1.5">
                <FileJson className="w-3.5 h-3.5 text-[#7D1F25]" />
                <span>Xem trước document hoàn chỉnh (chưa ghi Firestore):</span>
              </p>
              <pre className="text-[11px] font-mono-code text-[#493326] overflow-x-auto max-h-64 whitespace-pre-wrap break-all leading-relaxed">
                {JSON.stringify(previewObject, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
