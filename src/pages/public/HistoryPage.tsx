import React from 'react';
import { BookOpen, ExternalLink, History } from 'lucide-react';
import type { HistoryMilestone, MediaItem } from '../../types.ts';
import { VERIFICATION_LABELS } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { PageBanner } from '../../components/PageBanner.tsx';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';
import { RichTextContent } from '../../components/RichTextContent.tsx';

export function HistoryPage({
  milestones,
  mediaItems,
  loading,
  onSelectMedia,
  onNavigate,
}: {
  milestones: HistoryMilestone[];
  mediaItems: MediaItem[];
  loading?: boolean;
  onSelectMedia: (item: MediaItem, list?: MediaItem[]) => void;
  onNavigate: (path: string) => void;
}) {
  const historyPhotos = mediaItems.filter(
    (m) => m.mediaKind === 'image' && (m.category === 'lich_su' || m.category === 'trung_tu')
  );

  const sources = Array.from(
    new Set(
      milestones
        .map((m) => m.source?.trim())
        .filter((s): s is string => Boolean(s && s.length > 0))
    )
  );

  return (
    <div className="bg-[#F8F3EA]">
      <PageBanner
        kicker="Chuyên mục lịch sử"
        title="Lịch sử hình thành & phát triển"
        subtitle="Tổng hợp các dấu mốc lịch sử, quá trình trùng tu, bảo tồn và tư liệu tham khảo chính thống về Đình Thần Mỹ Thọ."
        breadcrumbs={[{ label: 'Lịch sử đình' }]}
        onNavigate={onNavigate}
        backdropUrl={AUTHENTIC_TEMPLE_IMAGES.mainHall}
      />

      {/* Dòng thời gian chi tiết */}
      <section className="py-16 sm:py-20 bg-[#FFFFFF] border-b border-[#DFD3BF]">
        <div className="max-w-[1040px] mx-auto px-4 sm:px-8">
          <SectionHeader
            kicker="Biên niên sự kiện"
            title="Dòng thời gian lịch sử"
            subtitle="Các giai đoạn phát triển được sắp xếp theo trình tự thời gian từ dữ liệu đã công bố."
          />

          {loading ? (
            <p className="text-center text-sm text-[#624E42] py-10">Đang tải tư liệu lịch sử...</p>
          ) : milestones.length === 0 ? (
            <div className="bg-[#F8F3EA] border border-[#DFD3BF] p-10 text-center rounded-sm space-y-2">
              <History className="w-8 h-8 text-[#B88A3B] mx-auto" strokeWidth={1.5} />
              <p className="font-serif-heritage text-xl text-[#5E1B16]">
                Đang cập nhật tư liệu lịch sử
              </p>
              <p className="text-sm text-[#624E42]">
                Ban Quản lý đang tiếp tục tổng hợp và đối chiếu các mốc thời gian trước khi công bố.
              </p>
            </div>
          ) : (
            <div className="relative pl-6 sm:pl-10 border-l-2 border-[#B88A3B]/60 space-y-10">
              {milestones.map((m, idx) => (
                <article
                  key={m.id || `${m.yearSort}-${idx}`}
                  className="relative bg-[#F8F3EA] border border-[#DFD3BF] rounded-sm p-6 sm:p-8"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-[33px] sm:-left-[49px] top-7 w-4 h-4 rounded-full bg-[#5E1B16] border-2 border-[#B88A3B]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B88A3B] tabular-nums">
                      {m.periodLabel || m.yearSort}
                    </span>
                    <span className="text-[11px] font-medium text-[#7A281E] bg-[#FFFFFF] border border-[#DFD3BF] px-2.5 py-1 rounded-sm">
                      {VERIFICATION_LABELS[m.verificationStatus]}
                    </span>
                  </div>

                  <h3 className="font-serif-heritage text-2xl font-semibold text-[#5E1B16] leading-snug">
                    {m.title}
                  </h3>

                  {m.imageUrl && (
                    <figure className="mt-5 bg-[#FFFFFF] border border-[#DFD3BF] p-3 rounded-sm">
                      <ResilientImage
                        src={m.imageUrl}
                        alt={m.title}
                        className="w-full max-h-[420px] object-contain mx-auto"
                      />
                    </figure>
                  )}

                  <div className="mt-4 text-[15px] text-[#2B1F19]/90 leading-[1.8]">
                    <RichTextContent content={m.content} />
                  </div>

                  {(m.source || m.referenceDocUrl) && (
                    <div className="mt-5 pt-4 border-t border-[#DFD3BF] flex flex-wrap items-center justify-between gap-3 text-xs text-[#624E42]">
                      {m.source && (
                        <span>
                          <strong className="text-[#5E1B16]">Nguồn tư liệu:</strong> {m.source}
                        </span>
                      )}
                      {m.referenceDocUrl && (
                        <a
                          href={m.referenceDocUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-[#7A281E] hover:underline"
                        >
                          <span>Xem tài liệu tham khảo</span>
                          <ExternalLink className="w-3.5 h-3.5 text-[#B88A3B]" />
                        </a>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Hình ảnh lịch sử & trùng tu (real records only) */}
      {historyPhotos.length > 0 && (
        <section className="py-16 sm:py-20 bg-[#F8F3EA] border-b border-[#DFD3BF]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
            <SectionHeader
              kicker="Tư liệu ảnh"
              title="Hình ảnh lịch sử & các đợt trùng tu"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {historyPhotos.map((item) => (
                <button
                  key={item.id || item.mediaCode}
                  type="button"
                  onClick={() => onSelectMedia(item, historyPhotos)}
                  className="text-left bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden transition-colors"
                >
                  <div className="p-3 bg-[#F8F3EA] flex items-center justify-center h-56">
                    <ResilientImage
                      src={item.thumbnailUrl || item.fileUrl}
                      alt={item.title}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="p-4 border-t border-[#DFD3BF]">
                    <p className="text-sm font-medium text-[#5E1B16] line-clamp-2">{item.title}</p>
                    {item.capturedDate && (
                      <p className="text-xs text-[#624E42] mt-1">{item.capturedDate}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Nguồn tài liệu tham khảo */}
      {sources.length > 0 && (
        <section className="py-14 bg-[#FFFFFF]">
          <div className="max-w-[1040px] mx-auto px-4 sm:px-8">
            <div className="flex items-center gap-2.5 mb-4">
              <BookOpen className="w-5 h-5 text-[#B88A3B]" />
              <h2 className="font-serif-heritage text-2xl font-semibold text-[#5E1B16]">
                Nguồn tài liệu tham khảo
              </h2>
            </div>
            <ul className="space-y-2 text-sm text-[#624E42] list-disc pl-6">
              {sources.map((src) => (
                <li key={src}>{src}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
