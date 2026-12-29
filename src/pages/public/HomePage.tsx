import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  Image as ImageIcon,
  MapPin,
  Newspaper,
  ScrollText,
  Video,
} from 'lucide-react';
import type {
  Article,
  DeityRecord,
  FestivalEvent,
  HistoryMilestone,
  MediaItem,
  SacPhongRecord,
  SiteSettings,
} from '../../types.ts';
import {
  ARTICLE_TYPE_LABELS,
  DEITY_TYPE_LABELS,
} from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { richTextToPlainText } from '../../lib/richText.ts';
import { LotusOrnament, ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';
import { TabbedCategorySlideshow } from '../../components/CategorySlideshow.tsx';

export function HomePage({
  settings,
  milestones,
  deityRecords,
  festivals,
  articles,
  mediaItems,
  sacPhongList,
  loading,
  onNavigate,
  onSelectArticle,
  onSelectEvent,
  onSelectSacPhong,
  onSelectMedia,
}: {
  settings: SiteSettings;
  milestones: HistoryMilestone[];
  deityRecords: DeityRecord[];
  festivals: FestivalEvent[];
  articles: Article[];
  mediaItems: MediaItem[];
  sacPhongList: SacPhongRecord[];
  loading?: boolean;
  onNavigate: (path: string) => void;
  onSelectArticle: (id: string) => void;
  onSelectEvent: (id: string) => void;
  onSelectSacPhong: (id: string) => void;
  onSelectMedia: (item: MediaItem, list?: MediaItem[]) => void;
}) {
  const [eventFilter, setEventFilter] = useState<'all' | 'upcoming' | 'past'>('all');

  const heroImage = settings.heroImageUrl || AUTHENTIC_TEMPLE_IMAGES.mainHall;
  const featuredMilestones = milestones.slice(0, 5);
  const featuredDeities = deityRecords.slice(0, 4);
  const featuredSacPhong = sacPhongList.slice(0, 4);

  const filteredFestivals = festivals.filter((f) => {
    if (eventFilter === 'all') return true;
    if (eventFilter === 'upcoming') return f.status === 'upcoming' || f.status === 'ongoing';
    return f.status === 'past';
  });
  const displayFestivals = filteredFestivals.slice(0, 4);

  const leadArticle = articles[0] || null;
  const recentArticles = articles.slice(1, 5);

  const featuredImages = mediaItems.filter((m) => m.mediaKind === 'image');
  const videoCount = mediaItems.filter((m) => m.mediaKind === 'video').length;
  const docCount = mediaItems.filter((m) => m.mediaKind === 'document').length;

  return (
    <div className="bg-[#F8F3EA]">
      {/* 1.2 Hero Banner */}
      <section className="relative bg-[#5E1B16] text-[#FFFFFF] overflow-hidden border-b-2 border-[#B88A3B]">
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={heroImage}
            alt={settings.siteName}
            className="w-full h-full object-cover object-center animate-hero-slow-zoom opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#5E1B16] via-[#5E1B16]/55 to-[#5E1B16]/35"
          />
        </div>

        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-8 min-h-[72vh] sm:min-h-[78vh] flex flex-col justify-end py-16 sm:py-24">
          <div className="max-w-3xl">
            <div className="flex items-center gap-3 mb-4">
              <span className="h-px w-10 bg-[#B88A3B]" aria-hidden="true" />
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#B88A3B]">
                Di tích lịch sử – văn hóa và tín ngưỡng truyền thống
              </p>
            </div>

            <h1 className="font-serif-heritage text-4xl sm:text-5xl lg:text-[60px] font-semibold tracking-[0.03em] uppercase leading-[1.12] text-[#FFFFFF]">
              {settings.siteName}
            </h1>

            <p className="mt-5 text-base sm:text-lg text-[#F8F3EA]/90 leading-relaxed max-w-2xl">
              {settings.slogan ||
                'Không gian lưu giữ lịch sử đình làng Nam Bộ, tín ngưỡng thờ Thành Hoàng Bổn Cảnh, hệ thống sắc phong và sinh hoạt cộng đồng tại Đồng Tháp.'}
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('/lich-su')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-sm bg-[#B88A3B] hover:bg-[#9E732D] text-[#5E1B16] text-sm font-semibold transition-colors"
              >
                <span>Khám phá lịch sử</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/le-hoi')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-sm border border-[#F8F3EA]/75 text-[#FFFFFF] hover:bg-[#FFFFFF]/10 text-sm font-medium transition-colors"
              >
                <CalendarDays className="w-4 h-4 text-[#B88A3B]" />
                <span>Tìm hiểu lễ hội</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 1.3 Tổng quan di tích (2-column editorial) */}
      <section className="py-16 sm:py-24 bg-[#FFFFFF] border-b border-[#DFD3BF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B88A3B] mb-2.5">
                Giới thiệu tổng quan
              </p>
              <h2 className="font-serif-heritage text-3xl sm:text-4xl font-semibold text-[#5E1B16] leading-[1.2]">
                Nơi kết nối cội nguồn và đời sống văn hóa Nam Bộ
              </h2>
              <div className="mt-4 flex items-center gap-3">
                <span className="h-px w-10 bg-[#B88A3B]" />
                <LotusOrnament className="w-6 h-4 text-[#B88A3B]" />
              </div>
            </div>

            <p className="text-[15px] sm:text-base text-[#2B1F19]/90 leading-[1.75]">
              {settings.seoDescription ||
                'Đình Thần Mỹ Thọ là thiết chế văn hóa – tín ngưỡng truyền thống gắn bó lâu đời với cộng đồng cư dân địa phương, lưu giữ nhiều giá trị về lịch sử khai khẩn, kiến trúc đình làng, sắc phong và lễ hội cổ truyền.'}
            </p>

            <div className="flex items-start gap-2.5 text-sm text-[#624E42] border-l-2 border-[#B88A3B] pl-4 py-1">
              <MapPin className="w-4 h-4 text-[#B88A3B] shrink-0 mt-0.5" />
              <span>{settings.address}</span>
            </div>

            {/* Real archive counts (no fake stats) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#DFD3BF]">
              <div>
                <p className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#5E1B16] tabular-nums">
                  {milestones.length}
                </p>
                <p className="text-xs text-[#624E42] mt-0.5">Mốc lịch sử</p>
              </div>
              <div>
                <p className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#5E1B16] tabular-nums">
                  {sacPhongList.length}
                </p>
                <p className="text-xs text-[#624E42] mt-0.5">Sắc phong &amp; tư liệu</p>
              </div>
              <div>
                <p className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#5E1B16] tabular-nums">
                  {festivals.length}
                </p>
                <p className="text-xs text-[#624E42] mt-0.5">Lễ hội &amp; sự kiện</p>
              </div>
              <div>
                <p className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#5E1B16] tabular-nums">
                  {mediaItems.length}
                </p>
                <p className="text-xs text-[#624E42] mt-0.5">Tư liệu số hóa</p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/gioi-thieu')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#5E1B16] hover:text-[#7A281E] border-b border-[#B88A3B] pb-1 transition-colors"
              >
                <span>Xem giới thiệu chi tiết</span>
                <ChevronRight className="w-4 h-4 text-[#B88A3B]" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <figure className="bg-[#F8F3EA] border border-[#DFD3BF] p-3 sm:p-4 rounded-sm">
              <div className="bg-[#FFFFFF] border border-[#DFD3BF]/70 flex items-center justify-center">
                <ResilientImage
                  src={AUTHENTIC_TEMPLE_IMAGES.gate}
                  alt={`Cổng ${settings.siteName}`}
                  className="w-full max-h-[420px] object-contain"
                />
              </div>
              <figcaption className="mt-3 text-xs text-[#624E42] text-center italic">
                Không gian kiến trúc {settings.siteName} – tư liệu hình ảnh thực tế của di tích
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 1.4 Dòng thời gian lịch sử */}
      <section className="py-16 sm:py-24 bg-[#F8F3EA] border-b border-[#DFD3BF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <SectionHeader
            kicker="Lịch sử hình thành"
            title="Dòng chảy lịch sử qua các thời kỳ"
            subtitle="Các dấu mốc hình thành, tu bổ và gìn giữ di tích Đình Thần Mỹ Thọ theo tư liệu đã công bố."
          />

          {loading ? (
            <p className="text-center text-sm text-[#624E42]">Đang tải các mốc lịch sử...</p>
          ) : featuredMilestones.length === 0 ? (
            <div className="max-w-xl mx-auto bg-[#FFFFFF] border border-[#DFD3BF] p-8 text-center rounded-sm">
              <p className="text-sm text-[#624E42]">
                Các mốc lịch sử chi tiết đang được Ban Quản lý cập nhật và xác minh.
              </p>
            </div>
          ) : (
            <div className="relative">
              <div
                aria-hidden="true"
                className="hidden md:block absolute left-1/2 top-0 bottom-0 w-px bg-[#B88A3B]/60 -translate-x-1/2"
              />
              <div className="space-y-8 md:space-y-10">
                {featuredMilestones.map((m, idx) => {
                  const isLeft = idx % 2 === 0;
                  return (
                    <div
                      key={m.id || `${m.yearSort}-${idx}`}
                      className="relative grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-12 items-start"
                    >
                      <span
                        aria-hidden="true"
                        className="hidden md:block absolute left-1/2 top-5 w-3.5 h-3.5 rounded-full bg-[#5E1B16] border-2 border-[#B88A3B] -translate-x-1/2 z-10"
                      />
                      <div className={isLeft ? 'md:text-right md:pr-4' : 'md:col-start-2 md:pl-4'}>
                        <article className="bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm p-5 sm:p-6 transition-colors">
                          <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B88A3B] mb-1.5 tabular-nums">
                            {m.periodLabel || m.yearSort}
                          </span>
                          <h3 className="font-serif-heritage text-xl font-semibold text-[#5E1B16] leading-snug">
                            {m.title}
                          </h3>
                          <p className="mt-2.5 text-sm text-[#624E42] leading-relaxed line-clamp-3">
                            {richTextToPlainText(m.content)}
                          </p>
                        </article>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-12 text-center">
            <button
              type="button"
              onClick={() => onNavigate('/lich-su')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-sm bg-[#5E1B16] hover:bg-[#7A281E] text-[#FFFFFF] text-sm font-medium transition-colors"
            >
              <span>Xem toàn bộ lịch sử đình</span>
              <ArrowRight className="w-4 h-4 text-[#B88A3B]" />
            </button>
          </div>
        </div>
      </section>

      {/* 1.5 Thần tích & Thờ tự */}
      <section className="py-16 sm:py-24 bg-[#FFFFFF] border-b border-[#DFD3BF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <SectionHeader
            kicker="Tín ngưỡng truyền thống"
            title="Thần tích & Không gian thờ tự"
            subtitle="Tìm hiểu đối tượng thờ tự, thần tích, truyền thuyết và nghi thức hành lễ tại Đình Thần Mỹ Thọ."
          />

          {loading ? (
            <p className="text-center text-sm text-[#624E42]">Đang tải hồ sơ thần tích...</p>
          ) : featuredDeities.length === 0 ? (
            <div className="max-w-xl mx-auto bg-[#F8F3EA] border border-[#DFD3BF] p-8 text-center rounded-sm">
              <BookOpen className="w-8 h-8 text-[#B88A3B] mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-[#624E42]">
                Hồ sơ thần tích và nghi thức thờ tự đang được biên tập và chuẩn hóa để công bố.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredDeities.map((item) => (
                <article
                  key={item.id || item.title}
                  className="bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm p-6 flex flex-col justify-between transition-colors"
                >
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B88A3B] mb-2">
                      {DEITY_TYPE_LABELS[item.recordType]}
                    </p>
                    <h3 className="font-serif-heritage text-lg font-semibold text-[#5E1B16] leading-snug">
                      {item.title}
                    </h3>
                    {item.deityName && (
                      <p className="text-xs text-[#7A281E] font-medium mt-1">{item.deityName}</p>
                    )}
                    <p className="mt-3 text-sm text-[#624E42] leading-relaxed line-clamp-3">
                      {richTextToPlainText(item.content)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/than-tich-tho-tu')}
                    className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#5E1B16] hover:text-[#7A281E]"
                  >
                    <span>Đọc chi tiết</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#B88A3B]" />
                  </button>
                </article>
              ))}
            </div>
          )}

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => onNavigate('/than-tich-tho-tu')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#5E1B16] hover:text-[#7A281E] border-b border-[#B88A3B] pb-1 transition-colors"
            >
              <span>Khám phá chuyên mục Thần tích &amp; thờ tự</span>
              <ArrowRight className="w-4 h-4 text-[#B88A3B]" />
            </button>
          </div>
        </div>
      </section>

      {/* 1.6 Sắc phong & Tư liệu cổ */}
      <section className="py-16 sm:py-24 bg-[#5E1B16] text-[#F8F3EA] border-b-2 border-[#B88A3B]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <SectionHeader
            dark
            kicker="Kho lưu trữ di sản số"
            title="Sắc phong & Tư liệu cổ"
            subtitle="Các bản sắc phong, văn bản Hán Nôm, bia ký và hồ sơ cổ được số hóa nhằm phục vụ bảo tồn và nghiên cứu."
          />

          {loading ? (
            <p className="text-center text-sm text-[#F8F3EA]/75">Đang tải danh mục sắc phong...</p>
          ) : featuredSacPhong.length === 0 ? (
            <div className="max-w-xl mx-auto border border-[#B88A3B]/40 bg-[#7A281E]/50 p-8 text-center rounded-sm">
              <ScrollText className="w-8 h-8 text-[#B88A3B] mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-[#F8F3EA]/85">
                Hồ sơ sắc phong và tư liệu cổ đang trong quá trình số hóa và xác minh thông tin.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredSacPhong.map((sp) => (
                <article
                  key={sp.id || sp.docCode}
                  className="bg-[#7A281E] border border-[#B88A3B]/35 hover:border-[#B88A3B] rounded-sm overflow-hidden flex flex-col transition-colors"
                >
                  <div className="bg-[#43120E] p-3 flex items-center justify-center h-48">
                    {sp.originalImageUrl ? (
                      <ResilientImage
                        src={sp.originalImageUrl}
                        alt={sp.title}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <ScrollText className="w-10 h-10 text-[#B88A3B]/70" strokeWidth={1.3} />
                    )}
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B88A3B] mb-1.5">
                        {sp.dynasty || sp.era || 'Tư liệu cổ'}
                      </p>
                      <h3 className="font-serif-heritage text-base font-semibold text-[#FFFFFF] leading-snug line-clamp-2">
                        {sp.title}
                      </h3>
                      {sp.description && (
                        <p className="mt-2 text-xs text-[#F8F3EA]/75 line-clamp-2 leading-relaxed">
                          {richTextToPlainText(sp.description)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => (sp.id ? onSelectSacPhong(sp.id) : onNavigate('/sac-phong-tu-lieu'))}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B88A3B] hover:text-[#FFFFFF] transition-colors"
                    >
                      <span>Xem tư liệu</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => onNavigate('/sac-phong-tu-lieu')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-sm bg-[#B88A3B] hover:bg-[#9E732D] text-[#5E1B16] text-sm font-semibold transition-colors"
            >
              <span>Mở kho Sắc phong &amp; Tư liệu cổ</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 1.7 Lễ hội & Sự kiện */}
      <section className="py-16 sm:py-24 bg-[#F8F3EA] border-b border-[#DFD3BF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <SectionHeader
            kicker="Sinh hoạt tín ngưỡng"
            title="Lễ hội & Sự kiện truyền thống"
            subtitle="Theo dõi lịch tổ chức các kỳ lễ, nghi thức và hoạt động cộng đồng tại Đình Thần Mỹ Thọ."
          />

          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {[
              { id: 'all' as const, label: 'Tất cả sự kiện' },
              { id: 'upcoming' as const, label: 'Sắp diễn ra' },
              { id: 'past' as const, label: 'Đã tổ chức' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEventFilter(tab.id)}
                className={`px-4 py-2 text-xs font-medium rounded-sm border transition-colors ${
                  eventFilter === tab.id
                    ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                    : 'bg-[#FFFFFF] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {displayFestivals.length === 0 ? (
            <div className="max-w-xl mx-auto bg-[#FFFFFF] border border-[#DFD3BF] p-8 text-center rounded-sm">
              <p className="text-sm text-[#624E42]">
                Chưa có sự kiện nào trong mục này được công bố.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {displayFestivals.map((ev) => (
                <article
                  key={ev.id || ev.title}
                  className="bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden flex flex-col sm:flex-row transition-colors"
                >
                  {ev.coverImageUrl && (
                    <div className="sm:w-44 bg-[#F8F3EA] p-2 flex items-center justify-center shrink-0 border-b sm:border-b-0 sm:border-r border-[#DFD3BF]">
                      <ResilientImage
                        src={ev.coverImageUrl}
                        alt={ev.title}
                        className="max-h-40 max-w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B88A3B] mb-1.5">
                        <span>{ev.status === 'upcoming' ? 'Sắp diễn ra' : ev.status === 'ongoing' ? 'Đang diễn ra' : 'Đã tổ chức'}</span>
                        {ev.lunarDate && <span className="text-[#624E42]">· {ev.lunarDate}</span>}
                      </div>
                      <h3 className="font-serif-heritage text-xl font-semibold text-[#5E1B16] leading-snug">
                        {ev.title}
                      </h3>
                      <div className="mt-2.5 space-y-1 text-xs text-[#624E42]">
                        <p className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#B88A3B]" />
                          <span>{ev.eventDate}{ev.timeRange ? ` (${ev.timeRange})` : ''}</span>
                        </p>
                        <p className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#B88A3B] shrink-0 mt-0.5" />
                          <span>{ev.location}</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => (ev.id ? onSelectEvent(ev.id) : onNavigate('/le-hoi'))}
                      className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#5E1B16] hover:text-[#7A281E]"
                    >
                      <span>Xem chi tiết lễ hội</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#B88A3B]" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => onNavigate('/le-hoi')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#5E1B16] hover:text-[#7A281E] border-b border-[#B88A3B] pb-1"
            >
              <span>Xem tất cả lễ hội &amp; sự kiện</span>
              <ArrowRight className="w-4 h-4 text-[#B88A3B]" />
            </button>
          </div>
        </div>
      </section>

      {/* 1.8 Tin tức & Hoạt động */}
      <section className="py-16 sm:py-24 bg-[#FFFFFF] border-b border-[#DFD3BF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <SectionHeader
            kicker="Cập nhật từ Ban Tế Tự"
            title="Tin tức & Hoạt động"
            subtitle="Thông báo, tin tức tu bổ, hoạt động văn hóa và sinh hoạt cộng đồng mới nhất."
          />

          {!leadArticle ? (
            <div className="max-w-xl mx-auto bg-[#F8F3EA] border border-[#DFD3BF] p-8 text-center rounded-sm">
              <Newspaper className="w-8 h-8 text-[#B88A3B] mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-[#624E42]">Chưa có bài viết tin tức nào được xuất bản.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <article className="lg:col-span-7 bg-[#F8F3EA] border border-[#DFD3BF] rounded-sm overflow-hidden flex flex-col">
                {leadArticle.coverImageUrl && (
                  <div className="bg-[#FFFFFF] border-b border-[#DFD3BF] p-3 flex items-center justify-center h-72 sm:h-80">
                    <ResilientImage
                      src={leadArticle.coverImageUrl}
                      alt={leadArticle.title}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                )}
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B88A3B] mb-2">
                      <span>{ARTICLE_TYPE_LABELS[leadArticle.articleType]}</span>
                      {leadArticle.publishedDate && (
                        <span className="text-[#624E42]">· {leadArticle.publishedDate}</span>
                      )}
                    </div>
                    <h3 className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#5E1B16] leading-snug">
                      {leadArticle.title}
                    </h3>
                    <p className="mt-3 text-sm sm:text-[15px] text-[#624E42] leading-relaxed line-clamp-3">
                      {leadArticle.summary || richTextToPlainText(leadArticle.content)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (leadArticle.id ? onSelectArticle(leadArticle.id) : onNavigate('/tin-tuc'))}
                    className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#5E1B16] hover:text-[#7A281E]"
                  >
                    <span>Đọc bài viết</span>
                    <ArrowRight className="w-4 h-4 text-[#B88A3B]" />
                  </button>
                </div>
              </article>

              <div className="lg:col-span-5 divide-y divide-[#DFD3BF] border-y border-[#DFD3BF] self-start">
                {recentArticles.length === 0 ? (
                  <p className="py-6 text-sm text-[#624E42]">Chưa có thêm bài viết khác.</p>
                ) : (
                  recentArticles.map((art) => (
                    <article key={art.id || art.slug} className="py-5 first:pt-4 last:pb-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B88A3B]">
                        {ARTICLE_TYPE_LABELS[art.articleType]}
                        {art.publishedDate ? ` · ${art.publishedDate}` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => (art.id ? onSelectArticle(art.id) : onNavigate('/tin-tuc'))}
                        className="mt-1.5 text-left font-serif-heritage text-lg font-semibold text-[#5E1B16] hover:text-[#7A281E] leading-snug block"
                      >
                        {art.title}
                      </button>
                      {(art.summary || art.content) && (
                        <p className="mt-1.5 text-xs text-[#624E42] line-clamp-2 leading-relaxed">
                          {art.summary || richTextToPlainText(art.content)}
                        </p>
                      )}
                    </article>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => onNavigate('/tin-tuc')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#5E1B16] hover:text-[#7A281E] border-b border-[#B88A3B] pb-1"
            >
              <span>Xem toàn bộ tin tức hoạt động</span>
              <ArrowRight className="w-4 h-4 text-[#B88A3B]" />
            </button>
          </div>
        </div>
      </section>

      {/* 1.9 Thư viện hình ảnh, video & tài liệu */}
      <section className="py-16 sm:py-24 bg-[#F8F3EA]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <SectionHeader
            kicker="Tư liệu trực quan"
            title="Thư viện hình ảnh & tư liệu số"
            subtitle="Những hình ảnh, video và tài liệu thực tế ghi lại kiến trúc, lễ hội và đời sống cộng đồng quanh Đình Thần Mỹ Thọ."
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
            <div className="bg-[#FFFFFF] border border-[#DFD3BF] p-5 rounded-sm flex items-center gap-4">
              <ImageIcon className="w-6 h-6 text-[#B88A3B] shrink-0" />
              <div>
                <p className="font-serif-heritage text-2xl font-semibold text-[#5E1B16] tabular-nums">
                  {featuredImages.length}
                </p>
                <p className="text-xs text-[#624E42]">Hình ảnh công khai</p>
              </div>
            </div>
            <div className="bg-[#FFFFFF] border border-[#DFD3BF] p-5 rounded-sm flex items-center gap-4">
              <Video className="w-6 h-6 text-[#B88A3B] shrink-0" />
              <div>
                <p className="font-serif-heritage text-2xl font-semibold text-[#5E1B16] tabular-nums">
                  {videoCount}
                </p>
                <p className="text-xs text-[#624E42]">Video tư liệu</p>
              </div>
            </div>
            <div className="bg-[#FFFFFF] border border-[#DFD3BF] p-5 rounded-sm flex items-center gap-4">
              <FileText className="w-6 h-6 text-[#B88A3B] shrink-0" />
              <div>
                <p className="font-serif-heritage text-2xl font-semibold text-[#5E1B16] tabular-nums">
                  {docCount}
                </p>
                <p className="text-xs text-[#624E42]">Tài liệu số hóa</p>
              </div>
            </div>
          </div>

          <TabbedCategorySlideshow
            items={featuredImages}
            onOpenLightbox={onSelectMedia}
            compact
          />

          <div className="mt-12 text-center">
            <button
              type="button"
              onClick={() => onNavigate('/thu-vien')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-sm bg-[#5E1B16] hover:bg-[#7A281E] text-[#FFFFFF] text-sm font-medium transition-colors"
            >
              <span>Khám phá toàn bộ Thư viện</span>
              <ArrowRight className="w-4 h-4 text-[#B88A3B]" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
