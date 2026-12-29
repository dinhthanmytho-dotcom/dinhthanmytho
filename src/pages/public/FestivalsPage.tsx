import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock, MapPin, Newspaper } from 'lucide-react';
import type { Article, FestivalEvent, MediaItem } from '../../types.ts';
import { ARTICLE_TYPE_LABELS } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { richTextToPlainText } from '../../lib/richText.ts';
import { PageBanner } from '../../components/PageBanner.tsx';
import { ResilientImage } from '../../components/HeritageMotifs.tsx';
import { RichTextContent } from '../../components/RichTextContent.tsx';
import { ShareButton } from '../../components/ShareButton.tsx';
import { InteractionBar } from '../../components/InteractionBar.tsx';
import { buildPublicShareUrl } from '../../lib/interactions.ts';

type StatusFilter = 'all' | 'upcoming' | 'ongoing' | 'past';

const STATUS_LABELS: Record<Exclude<StatusFilter, 'all'>, string> = {
  upcoming: 'Sắp diễn ra',
  ongoing: 'Đang diễn ra',
  past: 'Đã tổ chức',
};

export function FestivalsPage({
  festivals,
  mediaItems,
  articles,
  loading,
  initialSelectedId,
  onClearInitialSelected,
  onSelectMedia,
  onSelectArticle,
  onNavigate,
}: {
  festivals: FestivalEvent[];
  mediaItems: MediaItem[];
  articles: Article[];
  loading?: boolean;
  initialSelectedId?: string | null;
  onClearInitialSelected?: () => void;
  onSelectMedia: (item: MediaItem, list?: MediaItem[]) => void;
  onSelectArticle: (id: string) => void;
  onNavigate: (path: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<FestivalEvent | null>(null);

  useEffect(() => {
    if (!initialSelectedId || festivals.length === 0) return;
    const found = festivals.find((f) => f.id === initialSelectedId);
    if (found) setSelectedEvent(found);
    onClearInitialSelected?.();
  }, [initialSelectedId, festivals, onClearInitialSelected]);

  const years = useMemo(
    () =>
      Array.from(new Set(festivals.map((f) => f.year)))
        .filter(Boolean)
        .sort((a, b) => b - a),
    [festivals]
  );

  const filtered = useMemo(() => {
    return festivals.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (yearFilter !== 'all' && String(f.year) !== yearFilter) return false;
      return true;
    });
  }, [festivals, statusFilter, yearFilter]);

  const featuredEvent = useMemo(
    () => festivals.find((f) => f.status === 'upcoming' || f.status === 'ongoing') || festivals[0] || null,
    [festivals]
  );

  const relatedMedia = useMemo(() => {
    if (!selectedEvent) return [];
    return mediaItems.filter(
      (m) =>
        (selectedEvent.id && m.eventId === selectedEvent.id) ||
        (m.eventName && m.eventName.toLowerCase() === selectedEvent.title.toLowerCase()) ||
        (m.category === 'le_hoi' && m.capturedYear === selectedEvent.year)
    );
  }, [selectedEvent, mediaItems]);

  const relatedArticles = useMemo(() => {
    if (!selectedEvent) return [];
    const titleLower = selectedEvent.title.toLowerCase();
    return articles.filter(
      (a) =>
        a.articleType === 'le_hoi' ||
        a.title.toLowerCase().includes(titleLower)
    ).slice(0, 4);
  }, [selectedEvent, articles]);

  if (selectedEvent) {
    return (
      <div className="bg-[#F8F3EA]">
        <PageBanner
          kicker={
            selectedEvent.status === 'upcoming'
              ? 'Lễ hội sắp diễn ra'
              : selectedEvent.status === 'ongoing'
                ? 'Đang diễn ra'
                : 'Lễ hội đã tổ chức'
          }
          title={selectedEvent.title}
          subtitle={
            [selectedEvent.lunarDate, selectedEvent.eventDate, selectedEvent.location]
              .filter(Boolean)
              .join(' · ')
          }
          breadcrumbs={[
            { label: 'Lễ hội & sự kiện', path: '/le-hoi' },
            { label: selectedEvent.title },
          ]}
          onNavigate={(path) => {
            setSelectedEvent(null);
            if (path !== '/le-hoi') onNavigate(path);
          }}
          backdropUrl={selectedEvent.coverImageUrl || AUTHENTIC_TEMPLE_IMAGES.mainHall}
        />

        <section className="py-12 sm:py-16 bg-[#FFFFFF]">
          <div className="max-w-[1040px] mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFD3BF] pb-4">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="inline-flex items-center gap-2 text-sm font-medium text-[#5E1B16] hover:text-[#7A281E]"
              >
                <ArrowLeft className="w-4 h-4 text-[#B88A3B]" />
                <span>Quay lại danh sách lễ hội</span>
              </button>
              <ShareButton
                title={selectedEvent.title}
                text={selectedEvent.location}
                url={buildPublicShareUrl('festival', selectedEvent.id)}
              />
            </div>

            {selectedEvent.coverImageUrl && (
              <figure className="bg-[#F8F3EA] border border-[#DFD3BF] p-3 rounded-sm">
                <ResilientImage
                  src={selectedEvent.coverImageUrl}
                  alt={selectedEvent.title}
                  className="w-full max-h-[460px] object-contain mx-auto"
                />
              </figure>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-[#F8F3EA] border border-[#DFD3BF] p-5 rounded-sm text-sm">
              <div>
                <dt className="text-[11px] uppercase tracking-[0.14em] text-[#B88A3B] font-semibold">
                  Ngày dương lịch
                </dt>
                <dd className="mt-1 font-medium text-[#5E1B16]">{selectedEvent.eventDate}</dd>
              </div>
              {selectedEvent.lunarDate && (
                <div>
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-[#B88A3B] font-semibold">
                    Ngày âm lịch
                  </dt>
                  <dd className="mt-1 font-medium text-[#5E1B16]">{selectedEvent.lunarDate}</dd>
                </div>
              )}
              {selectedEvent.timeRange && (
                <div>
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-[#B88A3B] font-semibold">
                    Thời gian
                  </dt>
                  <dd className="mt-1 font-medium text-[#5E1B16]">{selectedEvent.timeRange}</dd>
                </div>
              )}
              <div>
                <dt className="text-[11px] uppercase tracking-[0.14em] text-[#B88A3B] font-semibold">
                  Địa điểm
                </dt>
                <dd className="mt-1 font-medium text-[#5E1B16]">{selectedEvent.location}</dd>
              </div>
            </dl>

            {selectedEvent.program && (
              <div className="bg-[#F8F3EA] border border-[#DFD3BF] border-l-4 border-l-[#B88A3B] p-6 rounded-sm">
                <h2 className="font-serif-heritage text-xl font-semibold text-[#5E1B16] mb-3">
                  Chương trình nghi lễ &amp; hoạt động
                </h2>
                <div className="text-[15px] text-[#2B1F19] leading-[1.8]">
                  <RichTextContent content={selectedEvent.program} />
                </div>
              </div>
            )}

            {selectedEvent.content && (
              <div className="text-[15px] text-[#2B1F19]/90 leading-[1.85]">
                <RichTextContent content={selectedEvent.content} />
              </div>
            )}

            <InteractionBar
              targetType="festival"
              targetId={selectedEvent.id}
              targetTitle={selectedEvent.title}
              shareText={selectedEvent.location}
              defaultCommentsOpen
            />

            {relatedMedia.length > 0 && (
              <div className="pt-6 border-t border-[#DFD3BF]">
                <h3 className="font-serif-heritage text-2xl font-semibold text-[#5E1B16] mb-5">
                  Hình ảnh &amp; tư liệu lễ hội
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {relatedMedia.map((m) => (
                    <button
                      key={m.id || m.mediaCode}
                      type="button"
                      onClick={() => onSelectMedia(m, relatedMedia)}
                      className="text-left bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden"
                    >
                      <div className="p-2.5 bg-[#FFFFFF] flex items-center justify-center h-48">
                        <ResilientImage
                          src={m.thumbnailUrl || m.fileUrl}
                          alt={m.title}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <p className="p-3 text-xs font-medium text-[#5E1B16] line-clamp-2">{m.title}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {relatedArticles.length > 0 && (
              <div className="pt-6 border-t border-[#DFD3BF]">
                <h3 className="font-serif-heritage text-2xl font-semibold text-[#5E1B16] mb-4">
                  Bài viết liên quan
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {relatedArticles.map((a) => (
                    <button
                      key={a.id || a.slug}
                      type="button"
                      onClick={() => a.id && onSelectArticle(a.id)}
                      className="text-left p-4 bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm flex items-start gap-3"
                    >
                      <Newspaper className="w-4 h-4 text-[#B88A3B] shrink-0 mt-1" />
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.14em] text-[#B88A3B] font-semibold">
                          {ARTICLE_TYPE_LABELS[a.articleType]}
                        </p>
                        <p className="font-serif-heritage text-base font-semibold text-[#5E1B16] mt-0.5">
                          {a.title}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F3EA]">
      <PageBanner
        kicker="Sinh hoạt truyền thống"
        title="Lễ hội & Sự kiện"
        subtitle="Lịch tổ chức các kỳ lễ truyền thống, chương trình nghi thức và tư liệu các mùa lễ hội tại Đình Thần Mỹ Thọ."
        breadcrumbs={[{ label: 'Lễ hội & sự kiện' }]}
        onNavigate={onNavigate}
        backdropUrl={AUTHENTIC_TEMPLE_IMAGES.mainHall}
      />

      {/* Featured Event Spotlight */}
      {featuredEvent && !loading && (
        <section className="py-12 bg-[#FFFFFF] border-b border-[#DFD3BF]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
            <div className="bg-[#F8F3EA] border border-[#DFD3BF] border-l-4 border-l-[#B88A3B] rounded-sm grid grid-cols-1 lg:grid-cols-12">
              {featuredEvent.coverImageUrl && (
                <div className="lg:col-span-5 bg-[#FFFFFF] p-4 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-[#DFD3BF]">
                  <ResilientImage
                    src={featuredEvent.coverImageUrl}
                    alt={featuredEvent.title}
                    className="max-h-72 max-w-full object-contain"
                  />
                </div>
              )}
              <div className={`${featuredEvent.coverImageUrl ? 'lg:col-span-7' : 'lg:col-span-12'} p-6 sm:p-8 flex flex-col justify-between`}>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B88A3B] mb-2">
                    Sự kiện tiêu biểu ·{' '}
                    {featuredEvent.status === 'upcoming'
                      ? 'Sắp diễn ra'
                      : featuredEvent.status === 'ongoing'
                        ? 'Đang diễn ra'
                        : 'Đã tổ chức'}
                  </p>
                  <h2 className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#5E1B16]">
                    {featuredEvent.title}
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#624E42]">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="w-4 h-4 text-[#B88A3B]" />
                      {featuredEvent.eventDate}
                      {featuredEvent.lunarDate ? ` (${featuredEvent.lunarDate})` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#B88A3B]" />
                      {featuredEvent.location}
                    </span>
                  </div>
                  {(featuredEvent.program || featuredEvent.content) && (
                    <p className="mt-4 text-sm text-[#2B1F19]/85 line-clamp-3 leading-relaxed">
                      {richTextToPlainText(featuredEvent.program || featuredEvent.content || '')}
                    </p>
                  )}
                </div>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(featuredEvent)}
                    className="px-5 py-2.5 rounded-sm bg-[#5E1B16] hover:bg-[#7A281E] text-[#FFFFFF] text-xs font-semibold transition-colors"
                  >
                    Xem chương trình chi tiết
                  </button>
                  <ShareButton
                    title={featuredEvent.title}
                    text={featuredEvent.location}
                    url={buildPublicShareUrl('festival', featuredEvent.id)}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Filters & Event List */}
      <section className="py-14 sm:py-20 bg-[#F8F3EA]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
            <div className="flex flex-wrap gap-2">
              {(['all', 'upcoming', 'ongoing', 'past'] as StatusFilter[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-4 py-2 text-xs font-medium rounded-sm border transition-colors ${
                    statusFilter === key
                      ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                      : 'bg-[#FFFFFF] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B]'
                  }`}
                >
                  {key === 'all' ? 'Tất cả' : STATUS_LABELS[key]}
                </button>
              ))}
            </div>

            {years.length > 0 && (
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                aria-label="Lọc theo năm"
                className="px-3 py-2 text-xs bg-[#FFFFFF] border border-[#DFD3BF] rounded-sm text-[#5E1B16] outline-none"
              >
                <option value="all">Tất cả các năm</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>
                    Năm {y}
                  </option>
                ))}
              </select>
            )}
          </div>

          {loading ? (
            <p className="text-center text-sm text-[#624E42] py-10">Đang tải danh sách lễ hội...</p>
          ) : filtered.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#DFD3BF] p-10 text-center rounded-sm">
              <CalendarDays className="w-8 h-8 text-[#B88A3B] mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-[#624E42]">
                Không có lễ hội hoặc sự kiện nào phù hợp bộ lọc hiện tại.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filtered.map((ev) => (
                <article
                  key={ev.id || ev.title}
                  className="bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm flex flex-col transition-colors"
                >
                  {ev.coverImageUrl && (
                    <div className="bg-[#F8F3EA] p-3 flex items-center justify-center h-52 border-b border-[#DFD3BF]">
                      <ResilientImage
                        src={ev.coverImageUrl}
                        alt={ev.title}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] mb-2">
                        <span className="text-[#B88A3B]">
                          {ev.status === 'upcoming'
                            ? 'Sắp diễn ra'
                            : ev.status === 'ongoing'
                              ? 'Đang diễn ra'
                              : 'Đã tổ chức'}
                        </span>
                        <span className="text-[#624E42] tabular-nums">Năm {ev.year}</span>
                      </div>
                      <h3 className="font-serif-heritage text-xl font-semibold text-[#5E1B16] leading-snug">
                        {ev.title}
                      </h3>
                      <div className="mt-3 space-y-1.5 text-xs text-[#624E42]">
                        <p className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#B88A3B]" />
                          <span>
                            {ev.eventDate}
                            {ev.lunarDate ? ` · ${ev.lunarDate}` : ''}
                            {ev.timeRange ? ` (${ev.timeRange})` : ''}
                          </span>
                        </p>
                        <p className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#B88A3B] shrink-0 mt-0.5" />
                          <span>{ev.location}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#DFD3BF] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(ev)}
                        className="text-xs font-semibold text-[#5E1B16] hover:text-[#7A281E]"
                      >
                        Xem chi tiết →
                      </button>
                      <ShareButton
                        title={ev.title}
                        text={ev.location}
                        url={buildPublicShareUrl('festival', ev.id)}
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
