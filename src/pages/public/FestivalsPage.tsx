import React, { useMemo, useState } from 'react';
import { Calendar, Clock, Download, MapPin } from 'lucide-react';
import type { Article, FestivalEvent, MediaItem } from '../../types.ts';
import { formatDateOnlyVi } from '../../lib/errorMessages.ts';
import { downloadMediaFile } from '../../lib/uploadClient.ts';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';
import { RichTextContent } from '../../components/RichTextContent.tsx';

export function FestivalsPage({
  festivals,
  mediaItems,
  articles,
  loading,
  onSelectMedia,
  onNavigate,
}: {
  festivals: FestivalEvent[];
  mediaItems: MediaItem[];
  articles: Article[];
  loading: boolean;
  onSelectMedia: (item: MediaItem) => void;
  onNavigate: (path: string) => void;
}) {
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');

  const handleDownloadCover = async (ev: FestivalEvent) => {
    if (!ev.coverImageUrl || downloadingId) return;
    const key = ev.id || ev.title;
    setDownloadingId(key);
    setDownloadError('');
    try {
      await downloadMediaFile(ev.coverImageUrl, ev.title);
    } catch {
      setDownloadError('Chưa thể tải ảnh bìa sự kiện này.');
    } finally {
      setDownloadingId(null);
    }
  };

  const years = useMemo(() => {
    const set = new Set<number>(festivals.map((f) => f.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [festivals]);

  const filtered =
    selectedYear === 'all'
      ? festivals
      : festivals.filter((f) => String(f.year) === selectedYear);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      <SectionHeader
        kicker="Sinh hoạt lễ hội"
        title="Lễ hội – Sự kiện Đình Thần Mỹ Thọ"
        subtitle="Lịch lễ hội sắp diễn ra, chương trình hành lễ và tư liệu hình ảnh, video lưu trữ theo từng năm."
      />

      {years.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedYear('all')}
            className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
              selectedYear === 'all'
                ? 'bg-[#7D1F25] text-[#FBF8F0]'
                : 'bg-[#F5EBD6] text-[#493326] hover:bg-[#D7B875]/40'
            }`}
          >
            Tất cả các năm
          </button>
          {years.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(String(yr))}
              className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium tabular-nums transition-colors ${
                selectedYear === String(yr)
                  ? 'bg-[#7D1F25] text-[#FBF8F0]'
                  : 'bg-[#F5EBD6] text-[#493326] hover:bg-[#D7B875]/40'
              }`}
            >
              Năm {yr}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#493326]">Đang tải lịch lễ hội và sự kiện...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#F5EBD6]/60 border border-[#D7B875]/60 rounded-lg p-8 text-center max-w-2xl mx-auto space-y-3">
          <Calendar className="w-8 h-8 text-[#7D1F25] mx-auto" />
          <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
            Chưa có lịch sự kiện nào được công bố
          </h3>
          <p className="text-sm text-[#493326] leading-relaxed">
            Lịch tổ chức Lễ hội Kỳ yên và các sự kiện văn hóa cộng đồng của Đình Thần Mỹ Thọ sẽ được Ban Quản lý cập nhật chính thức tại chuyên mục này.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {filtered.map((ev) => {
            const linkedMedia = mediaItems.filter((m) => m.eventId === ev.id);
            const linkedNews = articles.filter((a) => a.articleType === 'le_hoi').slice(0, 2);

            return (
              <article
                key={ev.id}
                className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {ev.coverImageUrl && (
                    <div className="lg:col-span-5 bg-[#F5EBD6]/55 flex flex-col items-center justify-center gap-2.5 p-3 sm:p-4 border-b lg:border-b-0 lg:border-r border-[#D7B875]/35">
                      <ResilientImage
                        src={ev.coverImageUrl}
                        alt={ev.title}
                        className="w-full h-auto max-h-[520px] object-contain rounded"
                        fallbackTitle={ev.title}
                      />
                      <button
                        type="button"
                        disabled={downloadingId === (ev.id || ev.title)}
                        onClick={() => handleDownloadCover(ev)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A77B38]/70 bg-[#FBF8F0] hover:bg-[#F5EBD6] text-xs font-medium text-[#493326] transition-colors disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5 text-[#7D1F25]" />
                        <span>{downloadingId === (ev.id || ev.title) ? 'Đang tải...' : 'Tải ảnh'}</span>
                      </button>
                      {downloadError && downloadingId === null && (
                        <p className="text-[11px] text-[#7D1F25]">{downloadError}</p>
                      )}
                    </div>
                  )}

                  <div className={`${ev.coverImageUrl ? 'lg:col-span-7' : 'lg:col-span-12'} p-6 sm:p-8 space-y-4`}>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#7D1F25] font-medium">
                      <span className="tabular-nums">Năm {ev.year}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {ev.status === 'upcoming'
                          ? 'Sắp diễn ra'
                          : ev.status === 'ongoing'
                            ? 'Đang diễn ra'
                            : 'Đã tổ chức'}
                      </span>
                    </div>

                    <h3 className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#332A23]">
                      {ev.title}
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#F5EBD6]/55 p-3.5 rounded-md border border-[#D7B875]/40 text-[#493326]">
                      <div className="flex items-start gap-2">
                        <Calendar className="w-4 h-4 text-[#7D1F25] shrink-0 mt-0.5" />
                        <div>
                          <span className="block text-[#493326]/70">Ngày tổ chức</span>
                          <span className="font-medium text-[#332A23]">
                            {formatDateOnlyVi(ev.eventDate)}
                            {ev.lunarDate ? ` (${ev.lunarDate})` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Clock className="w-4 h-4 text-[#7D1F25] shrink-0 mt-0.5" />
                        <div>
                          <span className="block text-[#493326]/70">Thời gian</span>
                          <span className="font-medium text-[#332A23]">{ev.timeRange || 'Theo thông báo BQL'}</span>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-[#7D1F25] shrink-0 mt-0.5" />
                        <div>
                          <span className="block text-[#493326]/70">Địa điểm</span>
                          <span className="font-medium text-[#332A23]">{ev.location}</span>
                        </div>
                      </div>
                    </div>

                    {ev.content && (
                      <RichTextContent
                        content={ev.content}
                        className="text-sm sm:text-base text-[#332A23] leading-relaxed"
                      />
                    )}

                    {ev.program && (
                      <div className="pt-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25] mb-1.5">
                          Chương trình hoạt động
                        </h4>
                        <div className="text-sm text-[#493326] bg-[#FBF8F0] border border-[#D7B875]/40 rounded p-4 leading-relaxed">
                          <RichTextContent content={ev.program} />
                        </div>
                      </div>
                    )}

                    {linkedMedia.length > 0 && (
                      <div className="pt-3 border-t border-[#D7B875]/35">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25] mb-2.5">
                          Hình ảnh &amp; Video của lễ hội ({linkedMedia.length})
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {linkedMedia.slice(0, 8).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onSelectMedia(item)}
                              className="text-left group border border-[#D7B875]/45 rounded overflow-hidden hover:border-[#7D1F25]"
                            >
                              <div className="aspect-[4/3] bg-[#F5EBD6]/55 p-1 flex items-center justify-center">
                                <ResilientImage
                                  src={item.thumbnailUrl || (item.mediaKind === 'image' ? item.fileUrl : undefined)}
                                  alt={item.title}
                                  className="w-full h-full object-contain"
                                  fallbackTitle={item.title}
                                />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {linkedNews.length > 0 && (
                      <div className="pt-2 flex flex-wrap gap-3 text-xs">
                        {linkedNews.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => onNavigate('/tin-tuc')}
                            className="text-[#7D1F25] hover:underline font-medium"
                          >
                            Tin liên quan: {n.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
