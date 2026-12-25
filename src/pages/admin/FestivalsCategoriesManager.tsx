import React, { useEffect, useState } from 'react';
import { Edit3, Plus, Save, Trash2, Upload } from 'lucide-react';
import type { Category, FestivalEvent, StaffAccount } from '../../types.ts';
import {
  deleteDocumentById,
  fetchAllStaffCollection,
  generateDocId,
  logActivitySafe,
  saveDocumentWithId,
  slugifyVi,
} from '../../lib/db.ts';
import { formatDateOnlyVi, toVietnameseError } from '../../lib/errorMessages.ts';
import { uploadStaffFile } from '../../lib/uploadClient.ts';
import { sanitizeRichHtml } from '../../lib/richText.ts';
import { ConfirmModal } from '../../components/ConfirmModal.tsx';
import { RichTextEditor } from '../../components/RichTextEditor.tsx';

export function buildFestivalEventPayload(params: {
  editing: Partial<FestivalEvent>;
  currentUser: Pick<StaffAccount, 'uid' | 'role'>;
  originalEvent?: FestivalEvent;
}): { isNew: boolean; payload: Record<string, unknown> } {
  const { editing, currentUser, originalEvent } = params;
  const isNew = !editing.id;
  const canPublish = currentUser.role === 'super_admin' || currentUser.role === 'management_board';
  const preservedIsPublished = isNew
    ? false
    : Boolean(originalEvent ? originalEvent.isPublished : editing.isPublished);
  const payload: Record<string, unknown> = {
    title: (editing.title || '').trim(),
    year: Number(editing.year || new Date().getFullYear()),
    eventDate: (editing.eventDate || '').trim(),
    lunarDate: (editing.lunarDate || '').trim(),
    timeRange: (editing.timeRange || '').trim(),
    location: (editing.location || '').trim(),
    program: sanitizeRichHtml(editing.program || ''),
    content: sanitizeRichHtml(editing.content || ''),
    coverImageUrl: (editing.coverImageUrl || '').trim(),
    status: editing.status || 'upcoming',
    isPublished: canPublish ? Boolean(editing.isPublished) : preservedIsPublished,
  };
  if (isNew) payload.createdByUid = currentUser.uid;
  return { isNew, payload };
}

export function FestivalsManager({ currentUser }: { currentUser: StaffAccount }) {
  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [editing, setEditing] = useState<Partial<FestivalEvent> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmEvent, setConfirmEvent] = useState<FestivalEvent | null>(null);

  const canPublish = currentUser.role === 'super_admin' || currentUser.role === 'management_board';

  const loadEvents = async () => {
    setLoading(true);
    try {
      const list = await fetchAllStaffCollection<FestivalEvent>('festivals_events', 100);
      list.sort((a, b) => b.year - a.year || b.eventDate.localeCompare(a.eventDate));
      setEvents(list);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách lễ hội.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    return () => {
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    };
  }, [coverPreviewUrl]);

  const resetEditor = (next: Partial<FestivalEvent> | null) => {
    setCoverPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setStatusMsg('');
    setErrorMsg('');
    setEditing(next);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title || !editing.eventDate || !editing.location) {
      setErrorMsg('Vui lòng nhập đầy đủ tên lễ hội, ngày tổ chức và địa điểm.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const originalEvent = editing.id ? events.find((item) => item.id === editing.id) : undefined;
      const { isNew, payload } = buildFestivalEventPayload({ editing, currentUser, originalEvent });
      const docId = editing.id || generateDocId('ev');
      await saveDocumentWithId('festivals_events', docId, payload, isNew);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: isNew ? 'Thêm lễ hội – sự kiện' : 'Cập nhật lễ hội – sự kiện',
        entityType: 'festivals_events',
        entityId: docId,
        result: 'success',
        summary: `${isNew ? 'Tạo' : 'Cập nhật'} sự kiện "${payload.title}".`,
      });
      resetEditor(null);
      await loadEvents();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Chưa thể lưu sự kiện.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ev: FestivalEvent) => {
    if (!ev.id) return;
    try {
      await deleteDocumentById('festivals_events', ev.id);
      await loadEvents();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xóa sự kiện.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">Quản lý Lễ hội – Sự kiện</h2>
          <p className="text-sm text-[#493326]/80">Cập nhật lịch lễ hội, chương trình hành lễ và lưu trữ sự kiện qua các năm.</p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() =>
              resetEditor({
                title: '',
                year: new Date().getFullYear(),
                eventDate: new Date().toISOString().split('T')[0],
                location: 'Đình Thần Mỹ Thọ, Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp',
                status: 'upcoming',
                isPublished: false,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm sự kiện mới</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25]">
          {errorMsg}
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSave} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#493326] mb-1">Tên lễ hội / sự kiện *</label>
              <input
                type="text"
                required
                value={editing.title || ''}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Năm tổ chức *</label>
              <input
                type="number"
                required
                value={editing.year || new Date().getFullYear()}
                onChange={(e) => setEditing({ ...editing, year: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm font-mono-code"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Ngày dương lịch *</label>
              <input
                type="date"
                required
                value={editing.eventDate || ''}
                onChange={(e) => setEditing({ ...editing, eventDate: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Ngày âm lịch</label>
              <input
                type="text"
                placeholder="Ví dụ: 16-18/3 ÂL"
                value={editing.lunarDate || ''}
                onChange={(e) => setEditing({ ...editing, lunarDate: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Giờ tổ chức</label>
              <input
                type="text"
                placeholder="Ví dụ: 07:00 - 17:00"
                value={editing.timeRange || ''}
                onChange={(e) => setEditing({ ...editing, timeRange: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Trạng thái</label>
              <select
                value={editing.status || 'upcoming'}
                onChange={(e) =>
                  setEditing({ ...editing, status: e.target.value as FestivalEvent['status'] })
                }
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              >
                <option value="upcoming">Sắp diễn ra</option>
                <option value="ongoing">Đang diễn ra</option>
                <option value="past">Đã tổ chức</option>
                <option value="hidden">Đang ẩn</option>
                <option value="archived">Đã lưu trữ</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Địa điểm *</label>
              <input
                type="text"
                required
                value={editing.location || ''}
                onChange={(e) => setEditing({ ...editing, location: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Ảnh bìa sự kiện</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editing.coverImageUrl || ''}
                  onChange={(e) => setEditing({ ...editing, coverImageUrl: e.target.value })}
                  className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
                <label
                  className={`px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium shrink-0 ${
                    uploadingCover ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5 inline mr-1" />
                  {uploadingCover ? 'Đang tải...' : 'Tải ảnh'}
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingCover}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setUploadingCover(true);
                      setErrorMsg('');
                      setStatusMsg('');
                      try {
                        const res = await uploadStaffFile(f, canPublish ? 'public' : 'internal');
                        if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
                        setCoverPreviewUrl(URL.createObjectURL(f));
                        setEditing((prev) => (prev ? { ...prev, coverImageUrl: res.fileUrl } : prev));
                        setStatusMsg(
                          canPublish
                            ? 'Đã xuất bản ảnh bìa lên GitHub Pages (lưu lâu dài). Hãy bấm "Lưu sự kiện"; ảnh có thể mất 30–60 giây để hiển thị công khai.'
                            : 'Đã tải ảnh lên vùng chờ duyệt nội bộ.',
                        );
                      } catch (err) {
                        setErrorMsg(toVietnameseError(err, 'Không thể tải ảnh bìa sự kiện.'));
                      } finally {
                        setUploadingCover(false);
                      }
                    }}
                  />
                </label>
              </div>
              {statusMsg && <p className="mt-1 text-[11px] text-[#1A5D38]">{statusMsg}</p>}
              {(coverPreviewUrl || editing.coverImageUrl) && (
                <div className="mt-2 p-2 rounded border border-[#D7B875]/50 bg-[#F5EBD6]/50 flex items-center justify-center">
                  <img
                    src={coverPreviewUrl || editing.coverImageUrl}
                    alt="Xem trước ảnh bìa sự kiện"
                    className="max-h-48 w-auto object-contain rounded"
                  />
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1.5">Nội dung giới thiệu</label>
            <RichTextEditor
              value={editing.content || ''}
              onChange={(nextHtml) => setEditing((prev) => (prev ? { ...prev, content: nextHtml } : prev))}
              placeholder="Giới thiệu ý nghĩa, thông tin tổ chức lễ hội..."
              minHeightClass="min-h-[180px]"
              canPublish={canPublish}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1.5">Chương trình lễ hội chi tiết</label>
            <RichTextEditor
              value={editing.program || ''}
              onChange={(nextHtml) => setEditing((prev) => (prev ? { ...prev, program: nextHtml } : prev))}
              placeholder="Lịch trình các phần lễ, phần hội chi tiết..."
              minHeightClass="min-h-[200px]"
              canPublish={canPublish}
            />
          </div>

          {canPublish && (
            <label className="inline-flex items-center gap-2 text-sm text-[#332A23]">
              <input
                type="checkbox"
                checked={Boolean(editing.isPublished)}
                onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })}
              />
              <span>Công khai sự kiện trên website</span>
            </label>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving || uploadingCover}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Đang lưu...' : uploadingCover ? 'Đang tải ảnh...' : 'Lưu sự kiện'}</span>
            </button>
            <button
              type="button"
              onClick={() => resetEditor(null)}
              className="px-4 py-2 rounded border border-[#D7B875] text-xs"
            >
              Hủy
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg divide-y divide-[#D7B875]/35">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#493326]">Đang tải danh sách sự kiện...</div>
          ) : events.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#493326]/80">Chưa có sự kiện nào được tạo.</div>
          ) : (
            events.map((ev) => (
              <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#7D1F25] font-medium">
                    Năm {ev.year} · {formatDateOnlyVi(ev.eventDate)} · {ev.isPublished ? 'Đã công khai' : 'Chưa công khai'}
                  </p>
                  <h4 className="font-serif-heritage text-lg font-semibold text-[#332A23]">{ev.title}</h4>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => resetEditor(ev)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D7B875] text-xs font-medium"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Sửa</span>
                  </button>
                  {canPublish && ev.id && (
                    <button
                      type="button"
                      onClick={() => setConfirmEvent(ev)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmEvent)}
        title="Xác nhận xóa sự kiện"
        message={`Bạn chắc chắn muốn xóa sự kiện "${confirmEvent?.title || ''}"?`}
        confirmLabel="Xóa sự kiện"
        onCancel={() => setConfirmEvent(null)}
        onConfirm={() => {
          const t = confirmEvent;
          setConfirmEvent(null);
          if (t) handleDelete(t);
        }}
      />
    </div>
  );
}

export function CategoriesManager({ currentUser }: { currentUser: StaffAccount }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [editing, setEditing] = useState<Partial<Category> | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmCat, setConfirmCat] = useState<Category | null>(null);

  const GROUP_LABELS: Record<Category['group'], string> = {
    article: 'Danh mục bài viết',
    media: 'Danh mục tư liệu',
    image: 'Danh mục hình ảnh',
    video: 'Danh mục video',
    event: 'Danh mục sự kiện',
    history: 'Danh mục tài liệu lịch sử',
  };

  const loadCats = async () => {
    setLoading(true);
    try {
      const list = await fetchAllStaffCollection<Category>('categories', 100);
      list.sort((a, b) => a.group.localeCompare(b.group) || a.sortOrder - b.sortOrder);
      setCategories(list);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh mục.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCats();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name) return;
    setErrorMsg('');
    try {
      const isNew = !editing.id;
      const docId = editing.id || generateDocId('cat');
      const payload: Record<string, unknown> = {
        name: editing.name.trim(),
        slug: (editing.slug || slugifyVi(editing.name)).trim(),
        group: editing.group || 'article',
        description: (editing.description || '').trim(),
        sortOrder: Number(editing.sortOrder || 1),
        isHidden: Boolean(editing.isHidden),
      };
      if (isNew) payload.createdByUid = currentUser.uid;
      await saveDocumentWithId('categories', docId, payload, isNew);
      setEditing(null);
      await loadCats();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể lưu danh mục.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">Quản lý Danh mục</h2>
          <p className="text-sm text-[#493326]/80">Quản lý nhóm danh mục bài viết, tư liệu, hình ảnh, video, sự kiện và lịch sử.</p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing({ name: '', slug: '', group: 'article', sortOrder: categories.length + 1, isHidden: false })}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm danh mục</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25]">
          {errorMsg}
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSave} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Tên danh mục *</label>
              <input
                type="text"
                required
                value={editing.name || ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value, slug: slugifyVi(e.target.value) })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Nhóm phân loại</label>
              <select
                value={editing.group || 'article'}
                onChange={(e) => setEditing({ ...editing, group: e.target.value as Category['group'] })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              >
                {(Object.keys(GROUP_LABELS) as Array<Category['group']>).map((g) => (
                  <option key={g} value={g}>
                    {GROUP_LABELS[g]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Thứ tự</label>
              <input
                type="number"
                value={editing.sortOrder || 1}
                onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm font-mono-code"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[#332A23]">
            <input
              type="checkbox"
              checked={Boolean(editing.isHidden)}
              onChange={(e) => setEditing({ ...editing, isHidden: e.target.checked })}
            />
            <span>Ẩn danh mục này khỏi trang công khai</span>
          </label>

          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold">
              Lưu danh mục
            </button>
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded border border-[#D7B875] text-xs">
              Hủy
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg divide-y divide-[#D7B875]/35">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#493326]">Đang tải danh mục...</div>
          ) : categories.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#493326]/80">Chưa có danh mục nào.</div>
          ) : (
            categories.map((cat) => (
              <div key={cat.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#7D1F25]">
                    {GROUP_LABELS[cat.group]} · Thứ tự {cat.sortOrder} · {cat.isHidden ? 'Đang ẩn' : 'Đang hiển thị'}
                  </p>
                  <p className="font-semibold text-[#332A23] text-sm">{cat.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(cat)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D7B875] text-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Sửa</span>
                  </button>
                  {currentUser.role === 'super_admin' && cat.id && (
                    <button
                      type="button"
                      onClick={() => setConfirmCat(cat)}
                      className="p-1.5 rounded border border-[#7D1F25]/40 text-[#7D1F25]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmCat)}
        title="Xác nhận xóa danh mục"
        message={`Bạn chắc chắn muốn xóa danh mục "${confirmCat?.name || ''}"?`}
        confirmLabel="Xóa danh mục"
        onCancel={() => setConfirmCat(null)}
        onConfirm={async () => {
          const t = confirmCat;
          setConfirmCat(null);
          if (t?.id) {
            await deleteDocumentById('categories', t.id);
            loadCats();
          }
        }}
      />
    </div>
  );
}
