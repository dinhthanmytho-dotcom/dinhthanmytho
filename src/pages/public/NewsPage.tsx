import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Calendar, Newspaper, Search, User } from 'lucide-react';
import type { Article, ArticleType } from '../../types.ts';
import { ARTICLE_TYPE_LABELS } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { richTextToPlainText } from '../../lib/richText.ts';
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
  loading,
  initialSelectedId,
  onClearInitialSelected,
  onNavigate,
}: {
  articles: Article[];
  loading?: boolean;
  initialSelectedId?: string | null;
  onClearInitialSelected?: () => void;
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
