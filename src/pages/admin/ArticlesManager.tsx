import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Link as LinkIcon,
  List,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Article, ArticleType, Category, ContentStatus, StaffAccount } from '../../types.ts';
import { ARTICLE_TYPE_LABELS, CONTENT_STATUS_LABELS } from '../../types.ts';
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
import { ConfirmModal } from '../../components/ConfirmModal.tsx';

export function ArticlesManager({
  currentUser,
  mode = 'articles',
}: {
  currentUser: StaffAccount;
  mode?: 'articles' | 'news';
}) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [editing, setEditing] = useState<Partial<Article> | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [confirmDeleteArt, setConfirmDeleteArt] = useState<Article | null>(null);

  const contentRef = useRef<HTMLTextAreaElement | null>(null);

  const canPublish = currentUser.role === 'super_admin' || currentUser.role === 'management_board';
  const canDelete = currentUser.role === 'super_admin' || currentUser.role === 'management_board';

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [arts, cats] = await Promise.all([
        fetchAllStaffCollection<Article>('articles', 150),
        fetchAllStaffCollection<Category>('categories', 100),
      ]);
      setArticles(arts);
      setCategories(cats.filter((c) => c.group === 'article'));
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách bài viết.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openNew = () => {
    setPreviewMode(false);
    setEditing({
      title: '',
      slug: '',
      summary: '',
      content: '',
      coverImageUrl: '',
      categoryId: '',
      categoryName: '',
      articleType: mode === 'news' ? 'thong_bao' : 'tin_tuc',
      source: 'Ban Quản lý Đình Thần Mỹ Thọ',
      publishedDate: new Date().toISOString().split('T')[0],
      status: 'draft',
      keywords: '',
      seoDescription: '',
    });
  };

  const insertSnippet = (snippet: string) => {
    if (!editing) return;
    const el = contentRef.current;
    const current = editing.content || '';
    if (!el) {
      setEditing({ ...editing, content: current + snippet });
      return;
    }
    const start = el.selectionStart || current.length;
    const end = el.selectionEnd || current.length;
    const next = current.slice(0, start) + snippet + current.slice(end);
    setEditing({ ...editing, content: next });
  };

  const handleCoverUpload = async (file: File) => {
    if (!editing) return;
    setUploadingCover(true);
    setErrorMsg('');
    try {
      const uploaded = await uploadStaffFile(file, canPublish ? 'public' : 'internal');
      setEditing({ ...editing, coverImageUrl: uploaded.fileUrl });
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải ảnh đại diện.'));
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSave = async (targetStatus: ContentStatus) => {
    if (!editing) return;
    if (!editing.title || editing.title.trim().length < 2 || !editing.content || editing.content.trim().length < 2) {
      setErrorMsg('Vui lòng nhập đầy đủ tiêu đề và nội dung bài viết.');
      return;
    }
    if (targetStatus === 'published' && !canPublish) {
      setErrorMsg('Bạn chỉ có quyền lưu bản nháp hoặc gửi duyệt; Ban Quản lý sẽ duyệt xuất bản.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const isNew = !editing.id;
      const docId = editing.id || generateDocId('art');
      const selectedCat = categories.find((c) => c.id === editing.categoryId);

      const payload: Record<string, unknown> = {
        title: editing.title.trim(),
        slug: (editing.slug || slugifyVi(editing.title)).trim(),
        summary: (editing.summary || '').trim(),
        content: editing.content.trim(),
        coverImageUrl: (editing.coverImageUrl || '').trim(),
        categoryId: editing.categoryId || '',
        categoryName: selectedCat?.name || editing.categoryName || '',
        articleType: editing.articleType || 'tin_tuc',
        source: (editing.source || '').trim(),
        publishedDate: editing.publishedDate || new Date().toISOString().split('T')[0],
        status: targetStatus,
        keywords: (editing.keywords || '').trim(),
        seoDescription: (editing.seoDescription || '').trim(),
      };

      if (isNew) {
        payload.authorUid = currentUser.uid;
        payload.authorName = currentUser.displayName;
      }

      await saveDocumentWithId('articles', docId, payload, isNew);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: isNew ? 'Tạo bài viết mới' : 'Cập nhật bài viết',
        entityType: 'articles',
        entityId: docId,
        result: 'success',
        summary: `${isNew ? 'Tạo' : 'Cập nhật'} bài viết "${payload.title}" (${CONTENT_STATUS_LABELS[targetStatus]}).`,
      });

      setStatusMsg(`Đã lưu bài viết ở trạng thái "${CONTENT_STATUS_LABELS[targetStatus]}".`);
      setEditing(null);
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Chưa thể lưu bài viết. Dữ liệu chưa được ghi nhận.'));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (art: Article, nextStatus: ContentStatus) => {
    if (!art.id) return;
    setErrorMsg('');
    try {
      await saveDocumentWithId('articles', art.id, { status: nextStatus }, false);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: `Chuyển trạng thái bài viết sang ${CONTENT_STATUS_LABELS[nextStatus]}`,
        entityType: 'articles',
        entityId: art.id,
        result: 'success',
        summary: `Bài viết "${art.title}" chuyển sang ${CONTENT_STATUS_LABELS[nextStatus]}.`,
      });
      setStatusMsg(`Đã cập nhật "${art.title}" sang ${CONTENT_STATUS_LABELS[nextStatus]}.`);
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể thay đổi trạng thái bài viết.'));
    }
  };

  const handleDelete = async (art: Article) => {
    if (!art.id) return;
    try {
      await deleteDocumentById('articles', art.id);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Xóa bài viết',
        entityType: 'articles',
        entityId: art.id,
        result: 'success',
        summary: `Đã xóa bài viết "${art.title}".`,
      });
      setStatusMsg(`Đã xóa bài viết "${art.title}".`);
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xóa bài viết này.'));
    }
  };

  const filtered = articles.filter((a) => {
    if (mode === 'news' && !['tin_tuc', 'thong_bao', 'hoat_dong_bql', 'hoat_dong_cong_dong'].includes(a.articleType)) {
      return false;
    }
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.authorName.toLowerCase().includes(q);
  });

  if (editing) {
    return (
      <div className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D7B875]/40 pb-4">
          <h3 className="font-serif-heritage text-xl font-bold text-[#332A23]">
            {editing.id ? 'Chỉnh sửa bài viết' : 'Soạn bài viết mới'}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A77B38] text-xs font-medium text-[#493326] hover:bg-[#F5EBD6]"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{previewMode ? 'Quay lại soạn thảo' : 'Xem trước'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3 py-1.5 rounded border border-[#D7B875] text-xs text-[#493326] hover:bg-[#F5EBD6]"
            >
              Hủy
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25]">
            {errorMsg}
          </div>
        )}

        {previewMode ? (
          <div className="p-6 bg-[#FBF8F0] border border-[#D7B875]/50 rounded-md space-y-4">
            <p className="text-xs text-[#7D1F25] font-medium">
              {ARTICLE_TYPE_LABELS[(editing.articleType || 'tin_tuc') as ArticleType]} · {editing.publishedDate}
            </p>
            <h1 className="font-serif-heritage text-3xl font-bold text-[#332A23]">
              {editing.title || 'Tiêu đề bài viết'}
            </h1>
            {editing.summary && <p className="text-sm font-medium text-[#493326]">{editing.summary}</p>}
            {editing.coverImageUrl && (
              <img src={editing.coverImageUrl} alt={editing.title} className="w-full max-h-80 object-cover rounded" />
            )}
            <div className="text-sm text-[#332A23] leading-relaxed whitespace-pre-line">{editing.content}</div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">Tiêu đề bài viết *</label>
                <input
                  type="text"
                  value={editing.title || ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      title: e.target.value,
                      slug: editing.id ? editing.slug : slugifyVi(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">Đường dẫn thân thiện</label>
                <input
                  type="text"
                  value={editing.slug || ''}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm font-mono-code"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">Loại nội dung</label>
                <select
                  value={editing.articleType || 'tin_tuc'}
                  onChange={(e) => setEditing({ ...editing, articleType: e.target.value as ArticleType })}
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                >
                  {(Object.keys(ARTICLE_TYPE_LABELS) as ArticleType[]).map((t) => (
                    <option key={t} value={t}>
                      {ARTICLE_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">Danh mục</label>
                <select
                  value={editing.categoryId || ''}
                  onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                >
                  <option value="">-- Chọn danh mục --</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">Ngày đăng</label>
                <input
                  type="date"
                  value={editing.publishedDate || ''}
                  onChange={(e) => setEditing({ ...editing, publishedDate: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">Ảnh đại diện (URL hoặc tải lên)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editing.coverImageUrl || ''}
                    onChange={(e) => setEditing({ ...editing, coverImageUrl: e.target.value })}
                    placeholder="Đường dẫn ảnh hoặc tải từ thiết bị"
                    className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium cursor-pointer hover:bg-[#D7B875]/40 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingCover ? 'Đang tải...' : 'Tải ảnh'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleCoverUpload(f);
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">Nguồn thông tin</label>
                <input
                  type="text"
                  value={editing.source || ''}
                  onChange={(e) => setEditing({ ...editing, source: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Tóm tắt ngắn</label>
              <textarea
                rows={2}
                value={editing.summary || ''}
                onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Nội dung bài viết *</label>
              <div className="flex flex-wrap gap-1.5 mb-2 p-2 rounded-t border border-b-0 border-[#D7B875] bg-[#F5EBD6]/70">
                <button
                  type="button"
                  onClick={() => insertSnippet('\n\n## Tiêu đề mục\n')}
                  className="px-2.5 py-1 rounded bg-[#FBF8F0] border border-[#D7B875] text-xs font-medium"
                >
                  + Tiêu đề mục
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('\n- Nội dung gạch đầu dòng\n')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#FBF8F0] border border-[#D7B875] text-xs font-medium"
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Danh sách</span>
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('\n[Tên liên kết](https://)\n')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#FBF8F0] border border-[#D7B875] text-xs font-medium"
                >
                  <LinkIcon className="w-3.5 h-3.5" />
                  <span>Liên kết</span>
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('\n[Chú thích hình ảnh]\n')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#FBF8F0] border border-[#D7B875] text-xs font-medium"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Chú thích ảnh</span>
                </button>
              </div>
              <textarea
                ref={contentRef}
                rows={10}
                value={editing.content || ''}
                onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-b border border-[#D7B875] bg-[#FBF8F0] text-sm leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#D7B875]/35">
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">Từ khóa tìm kiếm (SEO)</label>
                <input
                  type="text"
                  value={editing.keywords || ''}
                  onChange={(e) => setEditing({ ...editing, keywords: e.target.value })}
                  placeholder="Đình Thần Mỹ Thọ, lễ hội..."
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#493326] mb-1">Mô tả SEO</label>
                <input
                  type="text"
                  value={editing.seoDescription || ''}
                  onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('draft')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#A77B38] text-[#493326] hover:bg-[#F5EBD6] text-xs font-semibold"
              >
                <Save className="w-4 h-4" />
                <span>Lưu bản nháp</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('pending_review')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#A77B38] hover:bg-[#8E662C] text-[#FBF8F0] text-xs font-semibold"
              >
                <Send className="w-4 h-4" />
                <span>Gửi duyệt</span>
              </button>
              {canPublish && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave('published')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Duyệt &amp; Xuất bản</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">
            {mode === 'news' ? 'Quản lý Tin tức – Thông báo' : 'Quản lý Bài viết'}
          </h2>
          <p className="text-sm text-[#493326]/80">
            Soạn thảo, gửi duyệt, xuất bản, ẩn hoặc lưu trữ bài viết theo quy trình phân quyền.
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tạo bài viết mới</span>
        </button>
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

      <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#493326]/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tiêu đề hoặc tác giả..."
            className="w-full pl-9 pr-3 py-2 rounded border border-[#D7B875]/70 bg-[#FBF8F0] text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ContentStatus)}
          className="px-3 py-2 rounded border border-[#D7B875]/70 bg-[#FBF8F0] text-sm"
        >
          <option value="all">Mọi trạng thái</option>
          {(Object.keys(CONTENT_STATUS_LABELS) as ContentStatus[]).map((st) => (
            <option key={st} value={st}>
              {CONTENT_STATUS_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#493326]">Đang tải danh sách bài viết...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#493326]/80">
            Chưa có bài viết nào trong danh sách hiện tại.
          </div>
        ) : (
          <div className="divide-y divide-[#D7B875]/35">
            {filtered.map((art) => (
              <div
                key={art.id}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FBF8F0]/70"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs text-[#493326]/75 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#7D1F25]">
                      {CONTENT_STATUS_LABELS[art.status]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ARTICLE_TYPE_LABELS[art.articleType]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{art.authorName}</span>
                    {art.publishedDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateOnlyVi(art.publishedDate)}</span>
                      </>
                    )}
                  </div>
                  <h4 className="font-serif-heritage text-lg font-semibold text-[#332A23] truncate">
                    {art.title}
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewMode(false);
                      setEditing(art);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D7B875] text-xs font-medium text-[#493326] hover:bg-[#F5EBD6]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Sửa</span>
                  </button>

                  {canPublish && art.status !== 'published' && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(art, 'published')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-medium hover:bg-[#632027]"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Xuất bản</span>
                    </button>
                  )}

                  {canPublish && art.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(art, 'hidden')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#A77B38] text-xs font-medium text-[#493326] hover:bg-[#F5EBD6]"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Ẩn</span>
                    </button>
                  )}

                  {canPublish && art.status !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(art, 'archived')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D7B875] text-xs text-[#493326] hover:bg-[#F5EBD6]"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Lưu trữ</span>
                    </button>
                  )}

                  {canPublish && art.status === 'archived' && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(art, 'draft')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#A77B38] text-xs text-[#493326] hover:bg-[#F5EBD6]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Khôi phục</span>
                    </button>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteArt(art)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25] hover:bg-[#7D1F25]/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(confirmDeleteArt)}
        title="Xác nhận xóa bài viết"
        message={`Bạn chắc chắn muốn xóa vĩnh viễn bài viết "${confirmDeleteArt?.title || ''}"? Thao tác này không thể hoàn tác.`}
        confirmLabel="Xóa vĩnh viễn"
        onCancel={() => setConfirmDeleteArt(null)}
        onConfirm={() => {
          const target = confirmDeleteArt;
          setConfirmDeleteArt(null);
          if (target) handleDelete(target);
        }}
      />
    </div>
  );
}
