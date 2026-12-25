import React from 'react';
import { BookOpen, ExternalLink, Landmark } from 'lucide-react';
import type { HistoryMilestone } from '../../types.ts';
import { VERIFICATION_LABELS } from '../../types.ts';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';
import { RichTextContent } from '../../components/RichTextContent.tsx';

export function HistoryPage({
  milestones,
  loading,
  onNavigate,
}: {
  milestones: HistoryMilestone[];
  loading: boolean;
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <SectionHeader
        kicker="Dòng thời gian"
        title="Lịch sử hình thành Đình Thần Mỹ Thọ"
        subtitle="Mỗi mốc lịch sử đều ghi rõ nguồn cung cấp, tài liệu tham khảo và trạng thái xác minh thực tế."
      />

      {loading ? (
        <div className="py-12 text-center text-sm text-[#493326]">Đang tải dữ liệu dòng thời gian...</div>
      ) : milestones.length === 0 ? (
        <div className="bg-[#F5EBD6]/60 border border-[#D7B875]/60 rounded-lg p-8 text-center max-w-2xl mx-auto space-y-3">
          <Landmark className="w-8 h-8 text-[#7D1F25] mx-auto" />
          <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
            Hồ sơ dòng thời gian đang được bổ sung
          </h3>
          <p className="text-sm text-[#493326] leading-relaxed">
            Ban Quản lý Đình Thần Mỹ Thọ đang tổng hợp và đối chiếu các mốc niên đại từ tài liệu địa chí, bia ký và tư liệu của các bậc cao niên để bảo đảm tính chính xác tuyệt đối trước khi công bố.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/lien-he')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7D1F25] text-[#FBF8F0] text-sm font-medium hover:bg-[#632027]"
          >
            Đóng góp tư liệu lịch sử
          </button>
        </div>
      ) : (
        <div className="relative space-y-8 before:hidden md:before:block before:absolute before:left-[180px] before:top-2 before:bottom-2 before:w-px before:bg-[#A77B38]/40">
          {milestones.map((m, idx) => (
            <div key={m.id} className="md:grid md:grid-cols-[160px_40px_1fr] gap-4 items-start">
              <div className="md:text-right pb-2 md:pb-0">
                <span className="font-serif-heritage text-lg font-bold text-[#7D1F25] block">
                  {m.periodLabel}
                </span>
                <span className="text-xs text-[#493326]/75">
                  Mốc {String(idx + 1).padStart(2, '0')} · {VERIFICATION_LABELS[m.verificationStatus]}
                </span>
              </div>

              <div className="hidden md:flex justify-center pt-1.5 relative z-10">
                <span className="w-3.5 h-3.5 rounded-full bg-[#7D1F25] border-2 border-[#FBF8F0] ring-2 ring-[#A77B38]" />
              </div>

              <article className="bg-[#FFFFFF] border border-[#D7B875]/50 rounded-lg p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D7B875]/30 pb-3">
                  <h3 className="font-serif-heritage text-2xl font-semibold text-[#332A23]">
                    {m.title}
                  </h3>
                  <span className="text-xs font-medium text-[#7D1F25]">
                    {VERIFICATION_LABELS[m.verificationStatus]}
                  </span>
                </div>

                {m.imageUrl && (
                  <div className="bg-[#F5EBD6]/50 p-2 rounded-md border border-[#D7B875]/35 flex items-center justify-center">
                    <ResilientImage
                      src={m.imageUrl}
                      alt={m.title}
                      className="w-full h-auto max-h-[520px] object-contain rounded"
                      fallbackTitle={m.title}
                    />
                  </div>
                )}

                <RichTextContent
                  content={m.content}
                  className="text-sm sm:text-base text-[#332A23] leading-relaxed"
                />

                {(m.source || m.referenceDocUrl) && (
                  <div className="pt-3 border-t border-[#D7B875]/30 text-xs text-[#493326]/85 flex flex-wrap items-center justify-between gap-3">
                    {m.source && (
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#A77B38]" />
                        Nguồn: {m.source}
                      </span>
                    )}
                    {m.referenceDocUrl && (
                      <a
                        href={m.referenceDocUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#7D1F25] font-medium hover:underline"
                      >
                        <span>Xem tài liệu tham khảo</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </article>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
