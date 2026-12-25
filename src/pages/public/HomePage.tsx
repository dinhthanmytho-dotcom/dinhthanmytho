import React from 'react';
import { ArrowRight, BookOpen, Calendar, ExternalLink, FileText, Landmark, MapPin, ScrollText, Users } from 'lucide-react';
import type {
  Article,
  FestivalEvent,
  HistoryMilestone,
  MediaItem,
  SacPhongRecord,
  SiteSettings,
} from '../../types.ts';
import {
  ARTICLE_TYPE_LABELS,
  MEDIA_CATEGORY_LABELS,
  VERIFICATION_LABELS,
} from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { formatDateOnlyVi } from '../../lib/errorMessages.ts';
import { richTextToPlainText } from '../../lib/richText.ts';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';

export function HomePage({
  settings,
  milestones,
  festivals,
  articles,
  mediaItems,
  sacPhongList,
  onNavigate,
  onSelectMedia,
}: {
  settings: SiteSettings;
  milestones: HistoryMilestone[];
  festivals: FestivalEvent[];
  articles: Article[];
  mediaItems: MediaItem[];
  sacPhongList: SacPhongRecord[];
  onNavigate: (path: string) => void;
  onSelectMedia: (item: MediaItem) => void;
}) {
  const featuredMedia = mediaItems.filter((m) => m.isFeatured).slice(0, 6);
  const displayMedia = featuredMedia.length > 0 ? featuredMedia : mediaItems.slice(0, 6);

  return (
    <div>
      {/* Hero Banner with authentic Đình Thần Mỹ Thọ photo */}
      <section className="relative bg-[#332A23] text-[#FBF8F0] overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={settings.heroImageUrl || AUTHENTIC_TEMPLE_IMAGES.mainHall}
            alt="Chánh điện Đình Thần Mỹ Thọ tại Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp"
            className="w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#332A23] via-[#332A23]/60 to-[#332A23]/30" />
        </div>

        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 py-20 sm:py-28 lg:py-32">
          <div className="max-w-3xl space-y-5">
            <div className="flex items-center gap-2 text-xs sm:text-sm tracking-[0.16em] uppercase text-[#D7B875] font-medium">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>{settings.address}</span>
            </div>

            <h1 className="font-serif-heritage text-4xl sm:text-5xl lg:text-6xl font-bold text-[#FBF8F0] leading-[1.12] text-balance">
              {settings.siteName}
            </h1>

            <p className="text-sm sm:text-base font-semibold tracking-wide text-[#D7B875]">
              {settings.slogan}
            </p>

            <p className="text-base sm:text-lg text-[#F5EBD6]/95 leading-relaxed max-w-2xl">
              Không gian sinh hoạt tín ngưỡng, lưu giữ ký ức khẩn hoang và truyền thống văn hóa đình làng Nam Bộ của cộng đồng nhân dân Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp.
            </p>

            <div className="pt-3 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('/lich-su')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] font-medium text-sm transition-colors border border-[#D7B875]/40"
              >
                <BookOpen className="w-4 h-4" />
                <span>Xem lịch sử đình</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/thu-vien')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#FBF8F0]/10 hover:bg-[#FBF8F0]/20 text-[#FBF8F0] font-medium text-sm transition-colors border border-[#D7B875]/60 backdrop-blur-xs"
              >
                <span>Khám phá thư viện tư liệu</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Khái quát & Cổng Tam Quan */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7D1F25]">
              Giới thiệu khái quát
            </p>
            <h2 className="font-serif-heritage text-3xl sm:text-4xl font-semibold text-[#332A23] text-balance">
              Di sản tinh thần gắn kết bao thế hệ người dân Mỹ Thọ
            </h2>
            <p className="text-base text-[#493326] leading-relaxed">
              Tọa lạc trên tuyến Quốc lộ 30 thuộc Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp, Đình Thần Mỹ Thọ là điểm tựa tâm linh trang nghiêm, nơi quy tụ bà con trong các dịp lễ Kỳ yên cầu quốc thái dân an, tri ân tiền hiền, hậu hiền có công khai khẩn đất phương Nam.
            </p>
            <p className="text-base text-[#493326] leading-relaxed">
              Cổng thông tin và kho lưu trữ tư liệu số được xây dựng nhằm số hóa, bảo vệ nguyên trạng các hình ảnh kiến trúc, sắc phong, văn bản Hán Nôm, tư liệu lễ hội và tiếp nhận đóng góp quý báu từ cộng đồng.
            </p>

            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#D7B875]/40">
              <div className="pt-3">
                <p className="text-xs uppercase tracking-wider text-[#A77B38] font-semibold">Vị trí di tích</p>
                <p className="text-sm text-[#332A23] mt-1">{settings.address}</p>
              </div>
              <div className="pt-3">
                <p className="text-xs uppercase tracking-wider text-[#A77B38] font-semibold">Vai trò cộng đồng</p>
                <p className="text-sm text-[#332A23] mt-1">Tín ngưỡng dân gian · Lễ hội truyền thống · Giáo dục cội nguồn</p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/gioi-thieu')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#7D1F25] hover:text-[#632027]"
              >
                <span>Tìm hiểu chi tiết, Ban Tế tự &amp; Mạnh thường quân</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <figure className="h-full flex flex-col bg-[#F5EBD6] border border-[#D7B875]/60 rounded-lg overflow-hidden">
              <div className="flex-1 flex items-center justify-center p-2 bg-[#F5EBD6]">
                <img
                  src={AUTHENTIC_TEMPLE_IMAGES.gate}
                  alt="Cổng Tam Quan Đình Thần Mỹ Thọ với đôi câu đối Hán Nôm và Đông Môn - Tây Môn"
                  className="w-full h-auto max-h-[460px] object-contain rounded"
                />
              </div>
              <figcaption className="px-4 py-3 text-xs text-[#493326] italic border-t border-[#D7B875]/40 bg-[#FBF8F0]">
                Ảnh thực tế Cổng Tam Quan Đình Thần Mỹ Thọ tại Quốc lộ 30, Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6"><div className="heritage-divider" /></div>

      {/* Lịch sử hình thành */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <SectionHeader
          kicker="Dòng thời gian di sản"
          title="Lịch sử hình thành & phát triển"
          subtitle="Các mốc lịch sử được Ban Quản lý đối chiếu từ tư liệu lưu trữ, bia ký và nhân chứng địa phương."
        />

        {milestones.length === 0 ? (
          <div className="bg-[#F5EBD6]/55 border border-[#D7B875]/50 rounded-lg p-8 text-center max-w-2xl mx-auto">
            <Landmark className="w-8 h-8 text-[#7D1F25]/70 mx-auto mb-3" />
            <p className="text-sm text-[#493326] leading-relaxed">
              Các mốc lịch sử chi tiết của Đình Thần Mỹ Thọ đang được Ban Quản lý tiếp tục sưu tầm, đối chiếu và cập nhật vào cơ sở dữ liệu chính thức.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/lich-su')}
              className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#7D1F25] hover:underline"
            >
              <span>Xem trang Dòng thời gian lịch sử</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {milestones.slice(0, 3).map((m) => (
              <article
                key={m.id}
                className="bg-[#FFFFFF] border border-[#D7B875]/45 rounded-lg overflow-hidden flex flex-col"
              >
                {m.imageUrl && (
                  <div className="aspect-[4/3] bg-[#F5EBD6]/55 p-1.5 flex items-center justify-center border-b border-[#D7B875]/30">
                    <ResilientImage
                      src={m.imageUrl}
                      alt={m.title}
                      className="w-full h-full object-contain"
                      fallbackTitle={m.title}
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-[#7D1F25] font-medium mb-1.5">
                    <span>{m.periodLabel}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="text-[#493326]/75">{VERIFICATION_LABELS[m.verificationStatus]}</span>
                  </div>
                  <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23] mb-2">
                    {m.title}
                  </h3>
                  <p className="text-sm text-[#493326]/90 line-clamp-3 leading-relaxed flex-1">
                    {m.content}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="text-center mt-8">
          <button
            type="button"
            onClick={() => onNavigate('/lich-su')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-[#7D1F25] text-[#7D1F25] hover:bg-[#7D1F25] hover:text-[#FBF8F0] text-sm font-medium transition-colors"
          >
            <span>Xem toàn bộ dòng thời gian</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Lễ hội truyền thống & Tư liệu văn hóa */}
      <section className="bg-[#F5EBD6]/60 border-y border-[#D7B875]/40 py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7D1F25]">
                Sinh hoạt tín ngưỡng
              </p>
              <h2 className="font-serif-heritage text-3xl font-semibold text-[#332A23] mt-1">
                Lễ hội truyền thống
              </h2>
            </div>

            {festivals.length === 0 ? (
              <div className="bg-[#FBF8F0] border border-[#D7B875]/50 rounded-lg p-6">
                <Calendar className="w-6 h-6 text-[#A77B38] mb-2" />
                <p className="text-sm text-[#493326] leading-relaxed">
                  Lịch tổ chức lễ hội Kỳ yên và các sự kiện văn hóa hàng năm đang được Ban Quản lý cập nhật trên hệ thống.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {festivals.slice(0, 3).map((ev) => (
                  <div
                    key={ev.id}
                    className="bg-[#FBF8F0] border border-[#D7B875]/50 rounded-lg p-4 flex items-start gap-4"
                  >
                    <div className="w-16 shrink-0 text-center py-2 px-1 rounded bg-[#7D1F25] text-[#FBF8F0]">
                      <span className="block text-xs opacity-85">Năm</span>
                      <span className="font-serif-heritage text-base font-bold tabular-nums">{ev.year}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#7D1F25] font-medium">
                        {formatDateOnlyVi(ev.eventDate)}
                        {ev.lunarDate ? ` · ${ev.lunarDate}` : ''}
                      </p>
                      <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23] mt-0.5">
                        {ev.title}
                      </h3>
                      <p className="text-xs text-[#493326]/80 mt-1">{ev.location}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/le-hoi')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#7D1F25] hover:underline"
            >
              <span>Xem lịch lễ hội &amp; sự kiện qua các năm</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7D1F25]">
                Di sản Hán Nôm &amp; Bảo tồn
              </p>
              <h2 className="font-serif-heritage text-3xl font-semibold text-[#332A23] mt-1">
                Sắc phong &amp; Tư liệu văn hóa
              </h2>
            </div>

            {sacPhongList.length === 0 ? (
              <div className="bg-[#FBF8F0] border border-[#D7B875]/50 rounded-lg p-6">
                <ScrollText className="w-6 h-6 text-[#A77B38] mb-2" />
                <p className="text-sm text-[#493326] leading-relaxed">
                  Hồ sơ sắc phong, hoành phi, câu đối Hán Nôm và bản dịch tiếng Việt đang được kiểm kê, số hóa và thẩm định nguyên bản.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {sacPhongList.slice(0, 3).map((sp) => (
                  <div
                    key={sp.id}
                    className="bg-[#FBF8F0] border border-[#D7B875]/50 rounded-lg p-4"
                  >
                    <p className="text-xs font-medium text-[#A77B38]">
                      {sp.dynasty || sp.era || 'Đang cập nhật niên đại'} · {VERIFICATION_LABELS[sp.verificationStatus]}
                    </p>
                    <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23] mt-1">
                      {sp.title}
                    </h3>
                    {sp.description && (
                      <p className="text-sm text-[#493326]/85 line-clamp-2 mt-1">{richTextToPlainText(sp.description)}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/sac-phong')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#7D1F25] hover:underline"
            >
              <span>Tra cứu sắc phong &amp; văn bản Hán Nôm</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Tin tức và hoạt động */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7D1F25]">
              Cập nhật mới nhất
            </p>
            <h2 className="font-serif-heritage text-3xl font-semibold text-[#332A23] mt-1">
              Tin tức &amp; Hoạt động
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/tin-tuc')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#7D1F25] hover:underline"
          >
            <span>Xem tất cả bài viết</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {articles.length === 0 ? (
          <div className="bg-[#F5EBD6]/45 border border-[#D7B875]/45 rounded-lg p-8 text-center">
            <FileText className="w-7 h-7 text-[#7D1F25]/70 mx-auto mb-2" />
            <p className="text-sm text-[#493326]">
              Hiện chưa có bài viết nào được xuất bản. Ban Quản lý sẽ cập nhật thông báo và tin tức hoạt động tại đây.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {articles.slice(0, 3).map((art) => (
              <article
                key={art.id}
                onClick={() => onNavigate('/tin-tuc')}
                className="cursor-pointer bg-[#FFFFFF] border border-[#D7B875]/45 rounded-lg overflow-hidden hover:border-[#7D1F25]/50 transition-colors flex flex-col"
              >
                {art.coverImageUrl && (
                  <div className="aspect-[4/3] bg-[#F5EBD6]/55 p-1.5 flex items-center justify-center border-b border-[#D7B875]/30">
                    <ResilientImage
                      src={art.coverImageUrl}
                      alt={art.title}
                      className="w-full h-full object-contain"
                      fallbackTitle={art.title}
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-[#493326]/75 mb-1.5">
                    <span className="text-[#7D1F25] font-medium">{ARTICLE_TYPE_LABELS[art.articleType]}</span>
                    {art.publishedDate && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{formatDateOnlyVi(art.publishedDate)}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23] mb-2">
                    {art.title}
                  </h3>
                  <p className="text-sm text-[#493326]/85 line-clamp-3 leading-relaxed">
                    {art.summary || richTextToPlainText(art.content)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Thư viện tư liệu nổi bật */}
      <section className="bg-[#F5EBD6]/45 border-t border-[#D7B875]/40 py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <SectionHeader
            kicker="Kho lưu trữ số"
            title="Thư viện tư liệu nổi bật"
            subtitle="Hình ảnh kiến trúc, lễ hội, video và tài liệu lịch sử được Ban Quản lý cho phép công khai."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayMedia.length > 0 ? (
              displayMedia.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectMedia(item)}
                  className="text-left group bg-[#FBF8F0] border border-[#D7B875]/50 rounded-lg overflow-hidden hover:border-[#7D1F25] transition-colors"
                >
                  <div className="aspect-[4/3] bg-[#F5EBD6]/60 p-1.5 flex items-center justify-center overflow-hidden border-b border-[#D7B875]/30">
                    <ResilientImage
                      src={item.thumbnailUrl || (item.mediaKind === 'image' ? item.fileUrl : undefined)}
                      alt={item.title}
                      className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-200"
                      fallbackTitle={item.title}
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-[#7D1F25] font-medium">
                      {MEDIA_CATEGORY_LABELS[item.category]}
                    </p>
                    <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23] mt-1 line-clamp-1">
                      {item.title}
                    </h3>
                    {item.location && (
                      <p className="text-xs text-[#493326]/75 mt-1 truncate">{item.location}</p>
                    )}
                  </div>
                </button>
              ))
            ) : (
              <>
                <div className="bg-[#FBF8F0] border border-[#D7B875]/50 rounded-lg overflow-hidden">
                  <div className="aspect-[4/3] bg-[#F5EBD6]/55 p-1.5 flex items-center justify-center border-b border-[#D7B875]/30">
                    <img
                      src={AUTHENTIC_TEMPLE_IMAGES.mainHall}
                      alt="Chánh điện Đình Thần Mỹ Thọ"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-[#7D1F25] font-medium">Ảnh tư liệu thực tế</p>
                    <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23] mt-1">
                      Chánh điện Đình Thần Mỹ Thọ
                    </h3>
                  </div>
                </div>
                <div className="bg-[#FBF8F0] border border-[#D7B875]/50 rounded-lg overflow-hidden">
                  <div className="aspect-[4/3] bg-[#F5EBD6]/55 p-1.5 flex items-center justify-center border-b border-[#D7B875]/30">
                    <img
                      src={AUTHENTIC_TEMPLE_IMAGES.gate}
                      alt="Cổng Tam Quan Đình Thần Mỹ Thọ"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-[#7D1F25] font-medium">Ảnh tư liệu thực tế</p>
                    <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23] mt-1">
                      Cổng Tam Quan Đình Thần Mỹ Thọ
                    </h3>
                  </div>
                </div>
                <div className="bg-[#FBF8F0] border border-[#D7B875]/50 rounded-lg p-6 flex flex-col justify-center items-center text-center">
                  <Users className="w-8 h-8 text-[#7D1F25] mb-3" />
                  <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23]">
                    Chung tay góp tư liệu quý
                  </h3>
                  <p className="text-xs text-[#493326]/85 mt-2 leading-relaxed">
                    Quý vị có ảnh cũ, video lễ hội hoặc gia phả liên quan đến đình có thể gửi trực tuyến cho Ban Quản lý.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/lien-he')}
                    className="mt-4 px-4 py-2 rounded-md bg-[#7D1F25] text-[#FBF8F0] text-xs font-medium hover:bg-[#632027]"
                  >
                    Gửi tư liệu ngay
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="text-center mt-8">
            <button
              type="button"
              onClick={() => onNavigate('/thu-vien')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#7D1F25] text-[#FBF8F0] hover:bg-[#632027] text-sm font-medium transition-colors"
            >
              <span>Mở toàn bộ Thư viện tư liệu số</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Bản đồ chỉ đường trực tiếp */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7D1F25]">
              Vị trí &amp; Chỉ đường
            </p>
            <h2 className="font-serif-heritage text-3xl font-semibold text-[#332A23]">
              Đường đến {settings.siteName}
            </h2>
            <p className="text-sm text-[#493326]/90 leading-relaxed flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#7D1F25] shrink-0 mt-1" />
              <span>{settings.address}</span>
            </p>
            <p className="text-sm text-[#493326]/85 leading-relaxed">
              Đình tọa lạc ngay tuyến Quốc lộ 30, thuận tiện cho bà con và khách thập phương về chiêm bái, tham dự các mùa lễ hội truyền thống.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  settings.address || 'Đình Thần Mỹ Thọ, Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp',
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold transition-colors"
              >
                <MapPin className="w-4 h-4" />
                <span>Mở chỉ đường trên Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => onNavigate('/lien-he')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-[#A77B38] text-[#493326] hover:bg-[#F5EBD6] text-xs font-semibold transition-colors"
              >
                <span>Liên hệ &amp; Gửi tư liệu</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-lg overflow-hidden border border-[#D7B875]/70 bg-[#F5EBD6]/40 shadow-sm">
              <iframe
                title={`Bản đồ vị trí ${settings.siteName}`}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(
                  `Đình Thần Mỹ Thọ, ${settings.address || 'Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp'}`,
                )}&t=&z=16&ie=UTF8&iwloc=&output=embed`}
                className="w-full h-[320px] sm:h-[360px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
