import React, { useMemo, useState } from 'react';
import { FileText, FolderOpen, Image as ImageIcon, Search, Video } from 'lucide-react';
import type { FestivalEvent, MediaCategory, MediaCollection, MediaItem, MediaKind } from '../../types.ts';
import { MEDIA_CATEGORY_LABELS } from '../../types.ts';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';

export function LibraryPage({
  mediaItems,
  collections,
  festivals,
  loading,
  onSelectMedia,
}: {
  mediaItems: MediaItem[];
  collections: MediaCollection[];
  festivals: FestivalEvent[];
  loading: boolean;
  onSelectMedia: (item: MediaItem) => void;
}) {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | MediaKind>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MediaCategory>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [collectionFilter, setCollectionFilter] = useState<string>('all');

  const years = useMemo(() => {
    const s = new Set<number>();
    mediaItems.forEach((m) => {
      if (m.capturedYear) s.add(m.capturedYear);
    });
    return Array.from(s).sort((a, b) => b - a);
  }, [mediaItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mediaItems.filter((item) => {
      if (kindFilter !== 'all' && item.mediaKind !== kindFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (yearFilter !== 'all' && String(item.capturedYear || '') !== yearFilter) return false;
      if (eventFilter !== 'all' && item.eventId !== eventFilter) return false;
      if (collectionFilter !== 'all' && item.collectionId !== collectionFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.mediaCode.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.providerName || '').toLowerCase().includes(q)
      );
    });
  }, [mediaItems, search, kindFilter, categoryFilter, yearFilter, eventFilter, collectionFilter]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <SectionHeader
        kicker="Kho lưu trữ lâu dài"
        title="Thư viện tư liệu số Đình Thần Mỹ Thọ"
        subtitle="Tra cứu hình ảnh kiến trúc, lịch sử, lễ hội, video, sắc phong, văn bản Hán Nôm và hồ sơ trùng tu đã được phép công khai."
      />

      {collections.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25] mr-1">
            Bộ sưu tập:
          </span>
          <button
            type="button"
            onClick={() => setCollectionFilter('all')}
            className={`px-3 py-1.5 rounded text-xs font-medium ${
              collectionFilter === 'all'
                ? 'bg-[#7D1F25] text-[#FBF8F0]'
                : 'bg-[#F5EBD6] text-[#493326] hover:bg-[#D7B875]/40'
            }`}
          >
            Tất cả
          </button>
          {collections.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => setCollectionFilter(col.id || 'all')}
              className={`px-3 py-1.5 rounded text-xs font-medium ${
                collectionFilter === col.id
                  ? 'bg-[#7D1F25] text-[#FBF8F0]'
                  : 'bg-[#F5EBD6] text-[#493326] hover:bg-[#D7B875]/40'
              }`}
            >
              {col.title}
            </button>
          ))}
        </div>
      )}

      {/* Search and filters */}
      <div className="bg-[#F5EBD6]/70 border border-[#D7B875]/55 rounded-lg p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#493326]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên, mã tư liệu, nguồn..."
              className="w-full pl-10 pr-3 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/70 text-sm text-[#332A23] focus:outline-none focus:border-[#7D1F25]"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'all' | MediaKind)}
              aria-label="Lọc theo định dạng tư liệu"
              className="w-full px-3 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/70 text-sm text-[#332A23]"
            >
              <option value="all">Mọi định dạng</option>
              <option value="image">Hình ảnh</option>
              <option value="video">Video</option>
              <option value="document">Tài liệu / PDF</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | MediaCategory)}
              aria-label="Lọc theo danh mục tư liệu"
              className="w-full px-3 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/70 text-sm text-[#332A23]"
            >
              <option value="all">Tất cả 11 nhóm tư liệu</option>
              {(Object.keys(MEDIA_CATEGORY_LABELS) as MediaCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {MEDIA_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 grid grid-cols-2 gap-2">
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              aria-label="Lọc theo năm"
              className="w-full px-2.5 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/70 text-sm text-[#332A23]"
            >
              <option value="all">Mọi năm</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  Năm {y}
                </option>
              ))}
            </select>

            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              aria-label="Lọc theo sự kiện"
              className="w-full px-2.5 py-2.5 rounded-md bg-[#FBF8F0] border border-[#D7B875]/70 text-sm text-[#332A23]"
            >
              <option value="all">Mọi sự kiện</option>
              {festivals.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#493326]">Đang tải thư viện tư liệu số...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#F5EBD6]/45 border border-[#D7B875]/50 rounded-lg p-10 text-center max-w-xl mx-auto space-y-2">
          <FolderOpen className="w-8 h-8 text-[#7D1F25]/70 mx-auto" />
          <p className="text-sm text-[#493326]">
            {mediaItems.length === 0
              ? 'Thư viện tư liệu số hiện chưa có tư liệu công khai nào được xuất bản.'
              : 'Không có tư liệu nào phù hợp với bộ lọc hiện tại.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const KindIcon =
              item.mediaKind === 'video' ? Video : item.mediaKind === 'document' ? FileText : ImageIcon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMedia(item)}
                className="text-left group bg-[#FFFFFF] border border-[#D7B875]/50 rounded-lg overflow-hidden hover:border-[#7D1F25] transition-colors flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-[#332A23]/5 overflow-hidden">
                  <ResilientImage
                    src={item.thumbnailUrl || (item.mediaKind === 'image' ? item.fileUrl : undefined)}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    fallbackTitle={item.title}
                  />
                  <div className="absolute bottom-2 right-2 bg-[#332A23]/80 text-[#FBF8F0] px-2 py-1 rounded text-[11px] inline-flex items-center gap-1">
                    <KindIcon className="w-3.5 h-3.5" />
                    <span>
                      {item.mediaKind === 'video'
                        ? 'Video'
                        : item.mediaKind === 'document'
                          ? 'Tài liệu'
                          : 'Ảnh'}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-xs text-[#7D1F25] font-medium">
                    <span className="font-mono-code">{item.mediaCode}</span> · {MEDIA_CATEGORY_LABELS[item.category]}
                  </p>
                  <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23] mt-1 line-clamp-2">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="text-xs text-[#493326]/80 line-clamp-2 mt-1.5 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                  <div className="mt-auto pt-3 text-[11px] text-[#493326]/70 flex items-center justify-between gap-2">
                    <span>{item.providerName || item.origin || 'Ban Quản lý Đình'}</span>
                    {item.capturedYear && <span className="font-mono-code tabular-nums">{item.capturedYear}</span>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
