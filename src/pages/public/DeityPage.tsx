import React, { useMemo, useState } from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import type { DeityRecord, MediaItem } from '../../types.ts';
import {
  DEITY_TYPE_LABELS,
  SOURCE_CLASSIFICATION_LABELS,
  VERIFICATION_LABELS,
} from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { PageBanner } from '../../components/PageBanner.tsx';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';
import { RichTextContent } from '../../components/RichTextContent.tsx';

type DeityFilter = 'all' | DeityRecord['recordType'];

export function DeityPage({
  records,
  mediaItems,
  loading,
  onSelectMedia,
  onNavigate,
}: {
  records: DeityRecord[];
  mediaItems: MediaItem[];
  loading?: boolean;
  onSelectMedia: (item: MediaItem, list?: MediaItem[]) => void;
  onNavigate: (path: string) => void;
}) {
  const [filter, setFilter] = useState<DeityFilter>('all');

  const deityMedia = useMemo(
    () => mediaItems.filter((m) => m.category === 'than_tich'),
    [mediaItems]
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return records;
    return records.filter((r) => r.recordType === filter);
  }, [records, filter]);

  const filterTabs: Array<{ id: DeityFilter; label: string }> = [
    { id: 'all', label: 'Tất cả' },
    { id: 'doi_tuong_tho', label: 'Đối tượng thờ tự' },
    { id: 'than_tich', label: 'Thần tích' },
    { id: 'truyen_thuyet', label: 'Truyền thuyết' },
    { id: 'khong_gian_tho', label: 'Không gian thờ tự' },
    { id: 'nghi_thuc', label: 'Nghi thức' },
  ];

  return (
    <div className="bg-[#F8F3EA]">
      <PageBanner
        kicker="Tín ngưỡng thờ Thành Hoàng Bổn Cảnh"
        title="Thần tích & Không gian thờ tự"
        subtitle="Tổng hợp hồ sơ đối tượng thờ tự, thần tích, truyền thuyết dân gian, không gian thờ tự và nghi thức hành lễ truyền thống."
        breadcrumbs={[{ label: 'Thần tích & thờ tự' }]}
        onNavigate={onNavigate}
        backdropUrl={AUTHENTIC_TEMPLE_IMAGES.mainHall}
      />

      <section className="py-14 sm:py-20 bg-[#FFFFFF] border-b border-[#DFD3BF]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8">
          <div className="flex flex-wrap justify-center gap-2 mb-12">
            {filterTabs.map((tab) => {
              const count =
                tab.id === 'all'
                  ? records.length
                  : records.filter((r) => r.recordType === tab.id).length;
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-4 py-2 text-xs font-medium rounded-sm border transition-colors ${
                    active
                      ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                      : 'bg-[#F8F3EA] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B]'
                  }`}
                >
                  {tab.label}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          {loading ? (
            <p className="text-center text-sm text-[#624E42] py-10">Đang tải tư liệu thần tích...</p>
          ) : filtered.length === 0 ? (
            <div className="bg-[#F8F3EA] border border-[#DFD3BF] p-10 text-center rounded-sm space-y-2">
              <BookOpen className="w-8 h-8 text-[#B88A3B] mx-auto" strokeWidth={1.5} />
              <p className="font-serif-heritage text-xl text-[#5E1B16]">
                Chưa có hồ sơ trong mục này
              </p>
              <p className="text-sm text-[#624E42]">
                Tư liệu đang được Ban Quản lý tiếp tục nghiên cứu, biên tập và xác minh trước khi công bố.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {filtered.map((rec) => (
                <article
                  key={rec.id || rec.title}
                  className="bg-[#F8F3EA] border border-[#DFD3BF] border-l-4 border-l-[#B88A3B] rounded-sm p-6 sm:p-8"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B88A3B]">
                      {DEITY_TYPE_LABELS[rec.recordType]}
                    </span>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span className="px-2.5 py-1 bg-[#FFFFFF] border border-[#DFD3BF] text-[#7A281E] rounded-sm">
                        {SOURCE_CLASSIFICATION_LABELS[rec.sourceClassification]}
                      </span>
                      <span className="px-2.5 py-1 bg-[#FFFFFF] border border-[#DFD3BF] text-[#624E42] rounded-sm">
                        {VERIFICATION_LABELS[rec.verificationStatus]}
                      </span>
                    </div>
                  </div>

                  <h2 className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#5E1B16] leading-snug">
                    {rec.title}
                  </h2>
                  {rec.deityName && (
                    <p className="mt-1 text-sm font-medium text-[#7A281E]">
                      Đối tượng thờ tự: {rec.deityName}
                    </p>
                  )}

                  {rec.imageUrls && rec.imageUrls.length > 0 && (
                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {rec.imageUrls.map((url, idx) => (
                        <figure
                          key={`${url}-${idx}`}
                          className="bg-[#FFFFFF] border border-[#DFD3BF] p-2.5 rounded-sm flex items-center justify-center"
                        >
                          <ResilientImage
                            src={url}
                            alt={`${rec.title} - ảnh ${idx + 1}`}
                            className="max-h-72 max-w-full object-contain"
                          />
                        </figure>
                      ))}
                    </div>
                  )}

                  <div className="mt-5 text-[15px] text-[#2B1F19]/90 leading-[1.85]">
                    <RichTextContent content={rec.content} />
                  </div>

                  {rec.ritualNotes && (
                    <div className="mt-5 bg-[#FFFFFF] border border-[#DFD3BF] p-4 rounded-sm">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#5E1B16] mb-1.5">
                        Ghi chú nghi thức
                      </h3>
                      <p className="text-sm text-[#624E42] leading-relaxed whitespace-pre-line">
                        {rec.ritualNotes}
                      </p>
                    </div>
                  )}

                  {(rec.source || (rec.attachmentUrls && rec.attachmentUrls.length > 0)) && (
                    <div className="mt-5 pt-4 border-t border-[#DFD3BF] flex flex-wrap items-center justify-between gap-3 text-xs text-[#624E42]">
                      {rec.source && (
                        <span>
                          <strong className="text-[#5E1B16]">Nguồn:</strong> {rec.source}
                        </span>
                      )}
                      {rec.attachmentUrls && rec.attachmentUrls.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {rec.attachmentUrls.map((url, idx) => (
                            <a
                              key={`${url}-${idx}`}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] text-[#5E1B16] rounded-sm"
                            >
                              <span>Tệp đính kèm {idx + 1}</span>
                              <ExternalLink className="w-3 h-3 text-[#B88A3B]" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {deityMedia.length > 0 && (
        <section className="py-16 bg-[#F8F3EA]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
            <SectionHeader kicker="Tư liệu kèm theo" title="Hình ảnh & tài liệu thần tích" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {deityMedia.map((m) => (
                <button
                  key={m.id || m.mediaCode}
                  type="button"
                  onClick={() => onSelectMedia(m, deityMedia)}
                  className="text-left bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden transition-colors"
                >
                  <div className="p-2.5 bg-[#F8F3EA] flex items-center justify-center h-44">
                    <ResilientImage
                      src={m.thumbnailUrl || m.fileUrl}
                      alt={m.title}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="p-3.5 border-t border-[#DFD3BF]">
                    <p className="text-sm font-medium text-[#5E1B16] line-clamp-2">{m.title}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
