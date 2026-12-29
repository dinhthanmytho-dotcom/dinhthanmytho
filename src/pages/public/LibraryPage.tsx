import React, { useMemo, useState } from 'react';
import {
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  Play,
  Presentation,
  Search,
  Video,
} from 'lucide-react';
import type { FestivalEvent, MediaCategory, MediaCollection, MediaItem } from '../../types.ts';
import { MEDIA_CATEGORY_LABELS } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { PageBanner } from '../../components/PageBanner.tsx';
import { ResilientImage } from '../../components/HeritageMotifs.tsx';
import { Pagination } from '../../components/Pagination.tsx';
import { CategorySlideshow, groupImagesByCategory } from '../../components/CategorySlideshow.tsx';

type LibraryTab = 'images' | 'videos' | 'documents' | 'collections';

const PAGE_SIZE = 12;

export function LibraryPage({
  mediaItems,
  collections,
  festivals,
  loading,
  onSelectMedia,
  onNavigate,
}: {
  mediaItems: MediaItem[];
  collections: MediaCollection[];
  festivals: FestivalEvent[];
  loading?: boolean;
  onSelectMedia: (item: MediaItem, list?: MediaItem[]) => void;
  onNavigate: (path: string) => void;
}) {
  const [tab, setTab] = useState<LibraryTab>('images');
  const [imageViewMode, setImageViewMode] = useState<'slideshow' | 'grid'>('slideshow');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MediaCategory>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [collectionFilter, setCollectionFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const imageCount = useMemo(() => mediaItems.filter((m) => m.mediaKind === 'image').length, [mediaItems]);
  const videoCount = useMemo(() => mediaItems.filter((m) => m.mediaKind === 'video').length, [mediaItems]);
  const docCount = useMemo(() => mediaItems.filter((m) => m.mediaKind === 'document').length, [mediaItems]);

  const years = useMemo(
    () =>
      Array.from(
        new Set(
          mediaItems
            .map((m) => m.capturedYear)
            .filter((y): y is number => typeof y === 'number' && y > 0)
        )
      ).sort((a, b) => b - a),
    [mediaItems]
  );

  const activeKindItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mediaItems.filter((m) => {
      if (tab === 'images' && m.mediaKind !== 'image') return false;
      if (tab === 'videos' && m.mediaKind !== 'video') return false;
      if (tab === 'documents' && m.mediaKind !== 'document') return false;
      if (tab === 'collections') return false;
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (yearFilter !== 'all' && String(m.capturedYear || '') !== yearFilter) return false;
      if (eventFilter !== 'all' && m.eventId !== eventFilter) return false;
      if (collectionFilter !== 'all' && m.collectionId !== collectionFilter) return false;
      if (!q) return true;
      return [m.title, m.description, m.location, m.eventName, MEDIA_CATEGORY_LABELS[m.category]]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [mediaItems, tab, categoryFilter, yearFilter, eventFilter, collectionFilter, search]);

  const availableCategories = useMemo(() => {
    const kind = tab === 'videos' ? 'video' : tab === 'documents' ? 'document' : 'image';
    return Array.from(
      new Set(mediaItems.filter((m) => m.mediaKind === kind).map((m) => m.category))
    );
  }, [mediaItems, tab]);

  const imageCategoryGroups = useMemo(
    () => (tab === 'images' ? groupImagesByCategory(activeKindItems) : []),
    [tab, activeKindItems]
  );

  const totalPages = Math.max(1, Math.ceil(activeKindItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = activeKindItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const switchTab = (next: LibraryTab) => {
    setTab(next);
    setCategoryFilter('all');
    setCollectionFilter('all');
    setPage(1);
  };

  return (
    <div className="bg-[#F8F3EA]">
      <PageBanner
        kicker="Lưu trữ trực quan công khai"
        title="Thư viện hình ảnh, video & tài liệu"
        subtitle="Khám phá tư liệu hình ảnh, video và bộ sưu tập chuyên đề đã được Ban Quản lý kiểm duyệt và công bố."
        breadcrumbs={[{ label: 'Thư viện' }]}
        onNavigate={onNavigate}
        backdropUrl={AUTHENTIC_TEMPLE_IMAGES.gate}
      />

      <section className="py-12 sm:py-16 bg-[#FFFFFF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          {/* Tabs */}
          <div className="flex flex-wrap justify-center gap-2 mb-8 border-b border-[#DFD3BF] pb-5">
            {[
              { id: 'images' as const, label: `Hình ảnh (${imageCount})`, icon: ImageIcon },
              { id: 'videos' as const, label: `Video (${videoCount})`, icon: Video },
              { id: 'documents' as const, label: `Tài liệu (${docCount})`, icon: FileText },
              { id: 'collections' as const, label: `Bộ sưu tập (${collections.length})`, icon: FolderOpen },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium rounded-sm border transition-colors ${
                    active
                      ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                      : 'bg-[#F8F3EA] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[#B88A3B]' : 'text-[#5E1B16]'}`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {tab === 'collections' ? (
            collections.length === 0 ? (
              <div className="bg-[#F8F3EA] border border-[#DFD3BF] p-10 text-center rounded-sm">
                <FolderOpen className="w-8 h-8 text-[#B88A3B] mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-sm text-[#624E42]">
                  Chưa có bộ sưu tập chuyên đề nào được công bố.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {collections.map((col) => {
                  const colCount = mediaItems.filter((m) => m.collectionId === col.id).length;
                  return (
                    <article
                      key={col.id || col.title}
                      className="bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden flex flex-col transition-colors"
                    >
                      <div className="bg-[#FFFFFF] p-3 flex items-center justify-center h-52 border-b border-[#DFD3BF]">
                        {col.coverImageUrl ? (
                          <ResilientImage
                            src={col.coverImageUrl}
                            alt={col.title}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <FolderOpen className="w-10 h-10 text-[#B88A3B]" strokeWidth={1.4} />
                        )}
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B88A3B] tabular-nums">
                            {colCount} tư liệu
                          </p>
                          <h2 className="mt-1 font-serif-heritage text-xl font-semibold text-[#5E1B16]">
                            {col.title}
                          </h2>
                          {col.description && (
                            <p className="mt-2 text-sm text-[#624E42] line-clamp-2">
                              {col.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setTab('images');
                            setCollectionFilter(col.id || 'all');
                            setPage(1);
                          }}
                          className="mt-4 text-left text-xs font-semibold text-[#5E1B16] hover:text-[#7A281E]"
                        >
                          Xem tư liệu trong bộ sưu tập →
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : (
            <>
              {/* Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#B88A3B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Tìm theo tên tư liệu..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8F3EA] border border-[#DFD3BF] focus:border-[#B88A3B] rounded-sm outline-none"
                  />
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value as 'all' | MediaCategory);
                    setPage(1);
                  }}
                  aria-label="Lọc theo danh mục"
                  className="px-3 py-2 text-sm bg-[#F8F3EA] border border-[#DFD3BF] rounded-sm text-[#2B1F19] outline-none"
                >
                  <option value="all">Tất cả danh mục</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {MEDIA_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>

                <select
                  value={yearFilter}
                  onChange={(e) => {
                    setYearFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Lọc theo năm"
                  className="px-3 py-2 text-sm bg-[#F8F3EA] border border-[#DFD3BF] rounded-sm text-[#2B1F19] outline-none"
                >
                  <option value="all">Tất cả các năm</option>
                  {years.map((y) => (
                    <option key={y} value={String(y)}>
                      Năm {y}
                    </option>
                  ))}
                </select>

                <select
                  value={eventFilter}
                  onChange={(e) => {
                    setEventFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Lọc theo sự kiện"
                  className="px-3 py-2 text-sm bg-[#F8F3EA] border border-[#DFD3BF] rounded-sm text-[#2B1F19] outline-none"
                >
                  <option value="all">Tất cả sự kiện</option>
                  {festivals.map((f) =>
                    f.id ? (
                      <option key={f.id} value={f.id}>
                        {f.title} ({f.year})
                      </option>
                    ) : null
                  )}
                </select>
              </div>

              {collectionFilter !== 'all' && (
                <div className="mb-6 flex items-center justify-between bg-[#F8F3EA] border border-[#B88A3B]/60 px-4 py-2.5 rounded-sm text-xs">
                  <span className="text-[#5E1B16]">
                    Đang lọc theo bộ sưu tập:{' '}
                    <strong>{collections.find((c) => c.id === collectionFilter)?.title}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setCollectionFilter('all')}
                    className="font-semibold text-[#7A281E] underline"
                  >
                    Bỏ lọc
                  </button>
                </div>
              )}

              {tab === 'images' && (
                <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-[#DFD3BF] pb-4">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter('all');
                        setPage(1);
                      }}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-sm border transition-colors ${
                        categoryFilter === 'all'
                          ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                          : 'bg-[#F8F3EA] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B]'
                      }`}
                    >
                      Tất cả danh mục ({imageCount})
                    </button>
                    {availableCategories.map((cat) => {
                      const cnt = mediaItems.filter((m) => m.mediaKind === 'image' && m.category === cat).length;
                      const active = categoryFilter === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setCategoryFilter(cat);
                            setPage(1);
                          }}
                          className={`px-3.5 py-1.5 text-xs font-medium rounded-sm border transition-colors ${
                            active
                              ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                              : 'bg-[#F8F3EA] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B]'
                          }`}
                        >
                          {MEDIA_CATEGORY_LABELS[cat]} ({cnt})
                        </button>
                      );
                    })}
                  </div>

                  <div className="inline-flex border border-[#DFD3BF] rounded-sm overflow-hidden shrink-0">
                    <button
                      type="button"
                      onClick={() => setImageViewMode('slideshow')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                        imageViewMode === 'slideshow'
                          ? 'bg-[#5E1B16] text-[#FFFFFF]'
                          : 'bg-[#FFFFFF] text-[#5E1B16] hover:bg-[#F8F3EA]'
                      }`}
                    >
                      <Presentation className="w-3.5 h-3.5 text-[#B88A3B]" />
                      <span>Slideshow</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageViewMode('grid')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-l border-[#DFD3BF] transition-colors ${
                        imageViewMode === 'grid'
                          ? 'bg-[#5E1B16] text-[#FFFFFF]'
                          : 'bg-[#FFFFFF] text-[#5E1B16] hover:bg-[#F8F3EA]'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5 text-[#B88A3B]" />
                      <span>Lưới ảnh</span>
                    </button>
                  </div>
                </div>
              )}

              {loading ? (
                <p className="text-center text-sm text-[#624E42] py-12">Đang tải thư viện tư liệu...</p>
              ) : activeKindItems.length === 0 ? (
                <div className="bg-[#F8F3EA] border border-[#DFD3BF] p-10 text-center rounded-sm">
                  <p className="text-sm text-[#624E42]">
                    Chưa có tư liệu phù hợp bộ lọc hiện tại.
                  </p>
                </div>
              ) : tab === 'images' && imageViewMode === 'slideshow' ? (
                <div className="space-y-10">
                  {imageCategoryGroups.map((group) => (
                    <CategorySlideshow
                      key={group.category}
                      kicker="Danh mục hình ảnh"
                      title={group.label}
                      items={group.items}
                      onOpenLightbox={onSelectMedia}
                    />
                  ))}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {pagedItems.map((m) => (
                      <button
                        key={m.id || m.mediaCode}
                        type="button"
                        onClick={() => onSelectMedia(m, activeKindItems)}
                        className="group text-left bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden flex flex-col transition-colors"
                      >
                        <div className="relative bg-[#FFFFFF] p-3 flex items-center justify-center h-48 border-b border-[#DFD3BF]">
                          {m.mediaKind === 'document' && !m.thumbnailUrl ? (
                            <FileText className="w-10 h-10 text-[#B88A3B]" strokeWidth={1.4} />
                          ) : (
                            <ResilientImage
                              src={m.thumbnailUrl || (m.mediaKind === 'image' ? m.fileUrl : undefined)}
                              alt={m.title}
                              className="max-h-full max-w-full object-contain group-hover:scale-[1.02] transition-transform"
                            />
                          )}
                          {m.mediaKind === 'video' && (
                            <span className="absolute inset-0 flex items-center justify-center bg-[#5E1B16]/25">
                              <span className="w-11 h-11 rounded-full bg-[#5E1B16]/90 border border-[#B88A3B] text-[#FFFFFF] flex items-center justify-center">
                                <Play className="w-5 h-5 ml-0.5 fill-current" />
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="p-4">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B88A3B]">
                            {MEDIA_CATEGORY_LABELS[m.category]}
                          </p>
                          <p className="mt-1 text-sm font-medium text-[#5E1B16] line-clamp-2 leading-snug">
                            {m.title}
                          </p>
                          {(m.capturedDate || m.capturedYear) && (
                            <p className="mt-1.5 text-xs text-[#624E42] tabular-nums">
                              {m.capturedDate || m.capturedYear}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>

                  <Pagination
                    currentPage={safePage}
                    totalPages={totalPages}
                    onPageChange={(p) => {
                      setPage(p);
                      window.scrollTo({ top: 240, behavior: 'smooth' });
                    }}
                  />
                </>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
