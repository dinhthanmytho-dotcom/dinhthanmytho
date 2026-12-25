import React, { useState } from 'react';
import { BookMarked, FileDown, Flame } from 'lucide-react';
import type { DeityRecord } from '../../types.ts';
import {
  DEITY_TYPE_LABELS,
  SOURCE_CLASSIFICATION_LABELS,
  VERIFICATION_LABELS,
} from '../../types.ts';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';
import { RichTextContent } from '../../components/RichTextContent.tsx';

export function DeityPage({
  records,
  loading,
  onNavigate,
}: {
  records: DeityRecord[];
  loading: boolean;
  onNavigate: (path: string) => void;
}) {
  const [filterType, setFilterType] = useState<string>('all');

  const filtered =
    filterType === 'all' ? records : records.filter((r) => r.recordType === filterType);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      <SectionHeader
        kicker="Tín ngưỡng & Nghi lễ"
        title="Thần tích – Thờ tự"
        subtitle="Phân tách minh bạch giữa tài liệu lịch sử đã được xác minh, truyền thuyết truyền khẩu và tư liệu đang tiếp tục nghiên cứu."
      />

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setFilterType('all')}
          className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
            filterType === 'all'
              ? 'bg-[#7D1F25] text-[#FBF8F0]'
              : 'bg-[#F5EBD6] text-[#493326] hover:bg-[#D7B875]/40'
          }`}
        >
          Tất cả ({records.length})
        </button>
        {(Object.keys(DEITY_TYPE_LABELS) as Array<DeityRecord['recordType']>).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilterType(key)}
            className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
              filterType === key
                ? 'bg-[#7D1F25] text-[#FBF8F0]'
                : 'bg-[#F5EBD6] text-[#493326] hover:bg-[#D7B875]/40'
            }`}
          >
            {DEITY_TYPE_LABELS[key]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#493326]">Đang tải hồ sơ thờ tự...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#F5EBD6]/60 border border-[#D7B875]/60 rounded-lg p-8 text-center max-w-2xl mx-auto space-y-3">
          <Flame className="w-8 h-8 text-[#7D1F25] mx-auto" />
          <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
            Hồ sơ Thần tích – Thờ tự đang được cập nhật
          </h3>
          <p className="text-sm text-[#493326] leading-relaxed">
            Nội dung về đối tượng thờ tự, thần tích, truyền thuyết dân gian và nghi thức tế tự truyền thống tại Đình Thần Mỹ Thọ sẽ được Ban Tế tự thẩm định trước khi công bố.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/lien-he')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7D1F25] text-[#FBF8F0] text-sm font-medium hover:bg-[#632027]"
          >
            Đóng góp tư liệu thờ tự
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {filtered.map((rec) => (
            <article
              key={rec.id}
              className="bg-[#FFFFFF] border border-[#D7B875]/50 rounded-lg p-6 sm:p-8 space-y-5"
            >
              <div className="border-b border-[#D7B875]/35 pb-4 space-y-2">
                <div className="text-xs text-[#493326]/80 flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#7D1F25]">{DEITY_TYPE_LABELS[rec.recordType]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{SOURCE_CLASSIFICATION_LABELS[rec.sourceClassification]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{VERIFICATION_LABELS[rec.verificationStatus]}</span>
                </div>
                <h3 className="font-serif-heritage text-2xl sm:text-3xl font-semibold text-[#332A23]">
                  {rec.title}
                </h3>
                {rec.deityName && (
                  <p className="text-sm font-medium text-[#A77B38]">
                    Đối tượng tôn thờ: {rec.deityName}
                  </p>
                )}
              </div>

              <RichTextContent
                content={rec.content}
                className="text-base text-[#332A23] leading-relaxed"
              />

              {rec.ritualNotes && (
                <div className="bg-[#F5EBD6]/55 border border-[#D7B875]/50 rounded-md p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25] mb-1.5">
                    Ghi chú nghi thức truyền thống
                  </h4>
                  <RichTextContent
                    content={rec.ritualNotes}
                    className="text-sm text-[#493326] leading-relaxed"
                  />
                </div>
              )}

              {rec.imageUrls && rec.imageUrls.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                  {rec.imageUrls.map((imgUrl, idx) => (
                    <div
                      key={`${rec.id}_img_${idx}`}
                      className="aspect-[4/3] bg-[#F5EBD6]/55 p-1.5 flex items-center justify-center rounded-md border border-[#D7B875]/40"
                    >
                      <ResilientImage
                        src={imgUrl}
                        alt={`${rec.title} - ảnh ${idx + 1}`}
                        className="w-full h-full object-contain"
                        fallbackTitle={rec.title}
                      />
                    </div>
                  ))}
                </div>
              )}

              {rec.attachmentUrls && rec.attachmentUrls.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-2">
                  {rec.attachmentUrls.map((url, idx) => (
                    <a
                      key={`${rec.id}_att_${idx}`}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A77B38] bg-[#FBF8F0] hover:bg-[#F5EBD6] text-xs font-medium text-[#493326]"
                    >
                      <FileDown className="w-3.5 h-3.5 text-[#7D1F25]" />
                      <span>Tài liệu đính kèm {idx + 1}</span>
                    </a>
                  ))}
                </div>
              )}

              {rec.source && (
                <p className="text-xs text-[#493326]/75 flex items-center gap-1.5 pt-2 border-t border-[#D7B875]/30">
                  <BookMarked className="w-3.5 h-3.5 text-[#A77B38]" />
                  <span>Nguồn tư liệu: {rec.source}</span>
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
