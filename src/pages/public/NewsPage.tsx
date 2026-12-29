import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Calendar, CalendarDays, Images, MapPin, Newspaper, Play, Search, User } from 'lucide-react';
import type { Article, ArticleType, FestivalEvent, MediaItem } from '../../types.ts';
import { ARTICLE_TYPE_LABELS, MEDIA_CATEGORY_LABELS } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { richTextToPlainText } from '../../lib/richText.ts';
import { findRelatedEventForArticle, findRelatedMediaForArticle } from '../../lib/eventLinks.ts';
import { PageBanner } from '../../components/PageBanner.tsx';
import { ResilientImage } from '../../components/HeritageMotifs.tsx';
import { RichTextContent } from '../../components/RichTextContent.tsx';
import { ShareButton } from '../../components/ShareButton.tsx';
import { InteractionBar } from '../../components/InteractionBar.tsx';
import { buildPublicShareUrl } from '../../lib/interactions.ts';
import { Pagination } from '../../components/Pagination.tsx';

const PAGE_SIZE = 9;

export function NewsPage({
  articles,
  festivals = [],
  mediaItems = [],
  loading,
  initialSelectedId,
  onClearInitialSelected,
  onSelectEvent,
  onSelectMedia,
  onNavigate,
}: {
  articles: Article[];
  festivals?: FestivalEvent[];
  mediaItems?: MediaItem[];
  loading?: boolean;
  initialSelectedId?: string | null;
  onClearInitialSelected?: () => void;
  onSelectEvent?: (eventId: string) => void;
  onSelectMedia?: (item: MediaItem, list?: MediaItem[]) => void;
  onNavigate: (path: string) => void;
}) {
  const [typeFilter, setTypeFilter] = useState<'all' | ArticleType>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  useEffect(() => {
    if (!initialSelectedId || articles.length === 0) return;
    const found = articles.find((a) => a.id === initialSelectedId);
    if (found) setSelectedArticle(found);
    onClearInitialSelected?.();
  }, [initialSelectedId, articles, onClearInitialSelected]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (typeFilter !== 'all' && a.articleType !== typeFilter) return false;
      if (!q) return true;
      return [a.title, a.summary, a.content, a.categoryName, a.keywords]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [articles, typeFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedArticles = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const featuredLead = safePage === 1 && !search.trim() && typeFilter === 'all' ? pagedArticles[0] || null : null;
  const gridArticles = featuredLead ? pagedArticles.slice(1) : pagedArticles;

  const relatedEvent = useMemo(() => {
    if (!selectedArticle) return null;
    return findRelatedEventForArticle(selectedArticle, festivals);
  }, [selectedArticle, festivals]);

  const relatedMedia = useMemo(() => {
    if (!selectedArticle) return [];
    return findRelatedMediaForArticle(selectedArticle, relatedEvent, mediaItems);
  }, [selectedArticle, relatedEvent, mediaItems]);

  const relatedArticles = useMemo(() => {
    if (!selectedArticle) return [];
    return articles
      .filter((a) => a.id !== selectedArticle.id)
      .sort((a, b) => Number(b.articleType === selectedArticle.articleType) - Number(a.articleType === selectedArticle.articleType))
      .slice(0, 3);
  }, [selectedArticle, articles]);

  if (selectedArticle) {
    return (
      <div className="bg-[#F8F3EA]">
        <PageBanner
          kicker={ARTICLE_TYPE_LABELS[selectedArticle.articleType]}
          title={selectedArticle.title}
          subtitle={selectedArticle.summary}
          breadcrumbs={[
            { label: 'Tin tức hoạt động', path: '/tin-tuc' },
            { label: selectedArticle.title },
          ]}
          onNavigate={(path) => {
            setSelectedArticle(null);
            if (path !== '/tin-tuc') onNavigate(path);
          }}
          backdropUrl={selectedArticle.coverImageUrl || AUTHENTIC_TEMPLE_IMAGES.mainHall}
        />

        <article className="py-12 sm:py-16 bg-[#FFFFFF]">
          <div className="max-w-[860px] mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFD3BF] pb-4">
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="inline-flex items-center gap-2 text-sm font-medium text-[#5E1B16] hover:text-[#7A281E]"
              >
                <ArrowLeft className="w-4 h-4 text-[#B88A3B]" />
                <span>Quay lại tin tức</span>
              </button>
              <ShareButton
                title={selectedArticle.title}
                text={selectedArticle.summary}
                url={buildPublicShareUrl('article', selectedArticle.id)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#624E42]">
              {selectedArticle.publishedDate && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B88A3B]" />
                  <span>{selectedArticle.publishedDate}</span>
                </span>
              )}
              {selectedArticle.authorName && (
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#B88A3B]" />
                  <span>{selectedArticle.authorName}</span>
                </span>
              )}
              {selectedArticle.source && <span>Nguồn: {selectedArticle.source}</span>}
            </div>

            {selectedArticle.coverImageUrl && (
              <figure className="bg-[#F8F3EA] border border-[#DFD3BF] p-3 rounded-sm">
                <ResilientImage
                  src={selectedArticle.coverImageUrl}
                  alt={selectedArticle.title}
                  className="w-full max-h-[480px] object-contain mx-auto"
                />
              </figure>
            )}

            <div className="text-[15px] sm:text-base text-[#2B1F19] leading-[1.85]">
              <RichTextContent content={selectedArticle.content} />
            </div>

            {relatedEvent && (
              <div className="bg-[#F8F3EA] border border-[#DFD3BF] border-l-4 border-l-[#B88A3B] rounded-sm p-5 sm:p-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B88A3B] mb-2">
                  Lễ hội / Sự kiện liên quan
                </p>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  {relatedEvent.coverImageUrl && (
                    <div className="w-full sm:w-40 h-28 bg-[#FFFFFF] border border-[#DFD3BF] rounded-sm p-1.5 flex items-center justify-center shrink-0">
                      <ResilientImage
                        src={relatedEvent.coverImageUrl}
                        alt={relatedEvent.title}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="font-serif-heritage text-xl sm:text-2xl font-semibold text-[#5E1B16] leading-snug">
                      {relatedEvent.title}
                    </h2>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#624E42]">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-[#B88A3B]" />
                        <span>
                          {relatedEvent.eventDate}
                          {relatedEvent.lunarDate ? ` (${relatedEvent.lunarDate})` : ''}
                        </span>
                      </span>
                      {relatedEvent.location && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#B88A3B]" />
                          <span>{relatedEvent.location}</span>
                        </span>
                      )}
                    </div>
                    {relatedEvent.id && onSelectEvent && (
                      <button
                        type="button"
                        onClick={() => onSelectEvent(relatedEvent.id!)}
                        className="inline-flex items-center gap-1.5 mt-1 px-4 py-2 rounded-sm bg-[#5E1B16] hover:bg-[#7A281E] text-[#FFFFFF] text-xs font-semibold transition-colors"
                      >
                        <span>Xem thông tin &amp; chương trình lễ hội →</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {relatedMedia.length > 0 && (
              <div className="pt-6 border-t border-[#DFD3BF] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Images className="w-5 h-5 text-[#B88A3B]" />
                    <h2 className="font-serif-heritage text-2xl font-semibold text-[#5E1B16]">
                      Hình ảnh &amp; video lễ hội liên quan ({relatedMedia.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/thu-vien')}
                    className="text-xs font-medium text-[#7A281E] hover:underline"
                  >
                    Xem toàn bộ thư viện →
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {relatedMedia.slice(0, 9).map((m) => (
                    <button
                      key={m.id || m.mediaCode}
                      type="button"
                      onClick={() => onSelectMedia?.(m, relatedMedia)}
                      className="text-left bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden transition-colors"
                    >
                      <div className="relative p-2 bg-[#FFFFFF] flex items-center justify-center h-36 sm:h-40 border-b border-[#DFD3BF]">
                        <ResilientImage
                          src={m.thumbnailUrl || m.fileUrl}
                          alt={m.title}
                          className="max-h-full max-w-full object-contain"
                        />
                        {m.mediaKind === 'video' && (
                          <span className="absolute bottom-2 right-2 w-7 h-7 rounded-sm bg-[#5E1B16]/90 text-[#FFFFFF] flex items-center justify-center">
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </span>
                        )}
                      </div>
                      <div className="p-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#B88A3B]">
                          {MEDIA_CATEGORY_LABELS[m.category]}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-[#5E1B16] line-clamp-2">
                          {m.title}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <InteractionBar
              targetType="article"
              targetId={selectedArticle.id}
              targetTitle={selectedArticle.title}
              shareText={selectedArticle.summary}
              defaultCommentsOpen
            />

            {relatedArticles.length > 0 && (
              <div className="pt-10 border-t border-[#DFD3BF]">
                <h2 className="font-serif-heritage text-2xl font-semibold text-[#5E1B16] mb-5">
                  Bài viết liên quan
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {relatedArticles.map((art) => (
                    <button
                      key={art.id || art.slug}
                      type="button"
                      onClick={() => {
                        setSelectedArticle(art);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-left bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm p-4 transition-colors"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B88A3B]">
                        {ARTICLE_TYPE_LABELS[art.articleType]}
                      </p>
                      <p className="mt-1 font-serif-heritage text-base font-semibold text-[#5E1B16] line-clamp-2 leading-snug">
                        {art.title}
                      </p>
                      {art.publishedDate && (
                        <p className="mt-2 text-xs text-[#624E42]">{art.publishedDate}</p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F3EA]">
      <PageBanner
        kicker="Thông tin & thông báo"
        title="Tin tức & Hoạt động"
        subtitle="Cập nhật hoạt động Ban Tế Tự, công tác tu bổ, lễ hội và sinh hoạt cộng đồng tại Đình Thần Mỹ Thọ."
        breadcrumbs={[{ label: 'Tin tức hoạt động' }]}
        onNavigate={onNavigate}
        backdropUrl={AUTHENTIC_TEMPLE_IMAGES.mainHall}
      />

      <section className="py-14 sm:py-20 bg-[#FFFFFF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-10">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setPage(1);
                }}
                className={`px-3.5 py-2 text-xs font-medium rounded-sm border transition-colors ${
                  typeFilter === 'all'
                    ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                    : 'bg-[#F8F3EA] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B]'
                }`}
              >
                Tất cả ({articles.length})
              </button>
              {(Object.keys(ARTICLE_TYPE_LABELS) as ArticleType[]).map((key) => {
                const count = articles.filter((a) => a.articleType === key).length;
                if (count === 0) return null;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setTypeFilter(key);
                      setPage(1);
                    }}
                    className={`px-3.5 py-2 text-xs font-medium rounded-sm border transition-colors ${
                      typeFilter === key
                        ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                        : 'bg-[#F8F3EA] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B]'
                    }`}
                  >
                    {ARTICLE_TYPE_LABELS[key]} ({count})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="w-4 h-4 text-[#B88A3B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm kiếm bài viết..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8F3EA] border border-[#DFD3BF] focus:border-[#B88A3B] rounded-sm outline-none"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-center text-sm text-[#624E42] py-12">Đang tải danh sách bài viết...</p>
          ) : filtered.length === 0 ? (
            <div className="bg-[#F8F3EA] border border-[#DFD3BF] p-10 text-center rounded-sm space-y-2">
              <Newspaper className="w-8 h-8 text-[#B88A3B] mx-auto" strokeWidth={1.5} />
              <p className="font-serif-heritage text-xl text-[#5E1B16]">
                Chưa có bài viết phù hợp
              </p>
              <p className="text-sm text-[#624E42]">
                Vui lòng thử từ khóa hoặc danh mục khác.
              </p>
            </div>
          ) : (
            <div className="space-y-10">
              {featuredLead && (
                <article className="bg-[#F8F3EA] border border-[#DFD3BF] rounded-sm grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
                  {featuredLead.coverImageUrl && (
                    <div className="lg:col-span-6 bg-[#FFFFFF] p-4 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-[#DFD3BF]">
                      <ResilientImage
                        src={featuredLead.coverImageUrl}
                        alt={featuredLead.title}
                        className="max-h-80 max-w-full object-contain"
                      />
                    </div>
                  )}
                  <div className={`${featuredLead.coverImageUrl ? 'lg:col-span-6' : 'lg:col-span-12'} p-6 sm:p-8 flex flex-col justify-between`}>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B88A3B]">
                        Bài viết mới nhất · {ARTICLE_TYPE_LABELS[featuredLead.articleType]}
                      </p>
                      <h2 className="mt-2 font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#5E1B16] leading-snug">
                        {featuredLead.title}
                      </h2>
                      {featuredLead.publishedDate && (
                        <p className="mt-2 text-xs text-[#624E42]">{featuredLead.publishedDate}</p>
                      )}
                      {(() => {
                        const leadEv = findRelatedEventForArticle(featuredLead, festivals);
                        if (!leadEv) return null;
                        return (
                          <button
                            type="button"
                            onClick={() => leadEv.id && onSelectEvent?.(leadEv.id)}
                            className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#7A281E] hover:underline"
                          >
                            <CalendarDays className="w-3.5 h-3.5 text-[#B88A3B]" />
                            <span>Lễ hội: {leadEv.title}</span>
                          </button>
                        );
                      })()}
                      <p className="mt-4 text-sm sm:text-[15px] text-[#2B1F19]/85 line-clamp-4 leading-relaxed">
                        {featuredLead.summary || richTextToPlainText(featuredLead.content)}
                      </p>
                    </div>
                    <div className="mt-6">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedArticle(featuredLead);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-5 py-2.5 rounded-sm bg-[#5E1B16] hover:bg-[#7A281E] text-[#FFFFFF] text-xs font-semibold transition-colors"
                      >
                        Đọc chi tiết
                      </button>
                    </div>
                  </div>
                </article>
              )}

              {gridArticles.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {gridArticles.map((art) => (
                    <article
                      key={art.id || art.slug}
                      className="bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden flex flex-col transition-colors"
                    >
                      {art.coverImageUrl && (
                        <div className="bg-[#FFFFFF] p-3 flex items-center justify-center h-48 border-b border-[#DFD3BF]">
                          <ResilientImage
                            src={art.coverImageUrl}
                            alt={art.title}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      )}
                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B88A3B]">
                            {ARTICLE_TYPE_LABELS[art.articleType]}
                            {art.publishedDate ? ` · ${art.publishedDate}` : ''}
                          </p>
                          <h3 className="mt-1.5 font-serif-heritage text-xl font-semibold text-[#5E1B16] leading-snug line-clamp-2">
                            {art.title}
                          </h3>
                          {(() => {
                            const cardEv = findRelatedEventForArticle(art, festivals);
                            if (!cardEv) return null;
                            return (
                              <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#7A281E]">
                                <CalendarDays className="w-3 h-3 text-[#B88A3B] shrink-0" />
                                <span className="truncate">{cardEv.title}</span>
                              </p>
                            );
                          })()}
                          <p className="mt-2 text-sm text-[#624E42] line-clamp-3 leading-relaxed">
                            {art.summary || richTextToPlainText(art.content)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedArticle(art);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="mt-5 text-left text-xs font-semibold text-[#5E1B16] hover:text-[#7A281E]"
                        >
                          Đọc bài viết →
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <Pagination currentPage={safePage} totalPages={totalPages} onPageChange={(p) => { setPage(p); window.scrollTo({ top: 260, behavior: 'smooth' }); }} />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
