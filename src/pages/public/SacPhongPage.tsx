import React, { useState } from 'react';
import { Eye, FileDown, RotateCcw, ScrollText, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { SacPhongRecord } from '../../types.ts';
import { VERIFICATION_LABELS } from '../../types.ts';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';
import { RichTextContent } from '../../components/RichTextContent.tsx';
import { richTextToPlainText } from '../../lib/richText.ts';

const DOC_TYPE_LABELS: Record<SacPhongRecord['docType'], string> = {
  sac_phong: 'Sắc phong',
  han_nom: 'Văn bản Hán Nôm',
  bia_ky: 'Bia ký / Hoành phi / Câu đối',
  ho_so_co: 'Hồ sơ tư liệu cổ',
};

export function SacPhongPage({
  records,
  loading,
  onNavigate,
}: {
  records: SacPhongRecord[];
  loading: boolean;
  onNavigate: (path: string) => void;
}) {
  const [selected, setSelected] = useState<SacPhongRecord | null>(null);
  const [zoom, setZoom] = useState(1);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      <SectionHeader
        kicker="Lưu trữ cổ văn"
        title="Sắc phong – Tư liệu cổ"
        subtitle="Trưng bày nguyên bản ảnh chụp độ phân giải cao, văn bản Hán Nôm, bản phiên âm và bản dịch tiếng Việt đã được thẩm định."
      />

      {loading ? (
        <div className="py-12 text-center text-sm text-[#493326]">Đang tải hồ sơ sắc phong và tư liệu cổ...</div>
      ) : records.length === 0 ? (
        <div className="bg-[#F5EBD6]/60 border border-[#D7B875]/60 rounded-lg p-8 text-center max-w-2xl mx-auto space-y-3">
          <ScrollText className="w-8 h-8 text-[#7D1F25] mx-auto" />
          <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
            Chuyên mục Sắc phong – Tư liệu cổ đang được số hóa
          </h3>
          <p className="text-sm text-[#493326] leading-relaxed">
            Các tư liệu Hán Nôm, sắc phong, hoành phi và câu đối tại Đình Thần Mỹ Thọ chỉ được công bố bản phiên âm và bản dịch sau khi có sự xác minh của người có chuyên môn, không tự ý suy diễn nội dung cổ văn.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/lien-he')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7D1F25] text-[#FBF8F0] text-sm font-medium hover:bg-[#632027]"
          >
            Gửi tư liệu cổ để thẩm định
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {records.map((rec) => (
            <article
              key={rec.id}
              className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden flex flex-col"
            >
              {rec.originalImageUrl && (
                <div className="relative aspect-[16/10] bg-[#F5EBD6]/55 p-2 flex items-center justify-center overflow-hidden border-b border-[#D7B875]/35">
                  <ResilientImage
                    src={rec.originalImageUrl}
                    alt={rec.title}
                    className="w-full h-full object-contain"
                    fallbackTitle={rec.title}
                  />
                </div>
              )}

              <div className="p-6 flex-1 flex flex-col space-y-4">
                <div>
                  <p className="text-xs font-medium text-[#7D1F25]">
                    {DOC_TYPE_LABELS[rec.docType]} · {VERIFICATION_LABELS[rec.verificationStatus]}
                  </p>
                  <h3 className="font-serif-heritage text-2xl font-semibold text-[#332A23] mt-1">
                    {rec.title}
                  </h3>
                </div>

                {rec.description && (
                  <p className="text-sm text-[#493326] leading-relaxed line-clamp-3">
                    {richTextToPlainText(rec.description)}
                  </p>
                )}

                <dl className="grid grid-cols-2 gap-3 text-xs border-y border-[#D7B875]/35 py-3">
                  <div>
                    <dt className="text-[#493326]/70">Niên đại / Triều đại</dt>
                    <dd className="font-medium text-[#332A23] mt-0.5">
                      {[rec.era, rec.dynasty].filter(Boolean).join(' · ') || 'Chưa xác minh'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#493326]/70">Tình trạng bảo quản</dt>
                    <dd className="font-medium text-[#332A23] mt-0.5">
                      {rec.preservationState || 'Đang cập nhật'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#493326]/70">Người cung cấp</dt>
                    <dd className="font-medium text-[#332A23] mt-0.5">{rec.providerName || 'Đang cập nhật'}</dd>
                  </div>
                  <div>
                    <dt className="text-[#493326]/70">Người xác minh</dt>
                    <dd className="font-medium text-[#332A23] mt-0.5">{rec.verifierName || 'Đang xác minh'}</dd>
                  </div>
                </dl>

                <div className="pt-1 mt-auto flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setSelected(rec);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7D1F25] text-[#FBF8F0] text-xs font-medium hover:bg-[#632027]"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Xem chi tiết &amp; Phóng to bản gốc</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-[#332A23]/90 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FBF8F0] border border-[#D7B875]/60 rounded-lg max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-[#F5EBD6] border-b border-[#D7B875]/45 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#7D1F25]">
                  {DOC_TYPE_LABELS[selected.docType]}
                </p>
                <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
                  {selected.title}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {selected.originalImageUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                      className="p-2 rounded border border-[#D7B875] text-[#493326] hover:bg-[#FBF8F0]"
                      aria-label="Thu nhỏ"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <span className="text-xs tabular-nums w-12 text-center">{Math.round(zoom * 100)}%</span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))))}
                      className="p-2 rounded border border-[#D7B875] text-[#493326] hover:bg-[#FBF8F0]"
                      aria-label="Phóng to"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom(1)}
                      className="p-2 rounded border border-[#D7B875] text-[#493326] hover:bg-[#FBF8F0]"
                      aria-label="Mặc định"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-2 rounded bg-[#7D1F25] text-[#FBF8F0] hover:bg-[#632027]"
                  aria-label="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-6 bg-[#332A23] p-4 flex items-center justify-center overflow-auto min-h-[300px]">
                {selected.originalImageUrl ? (
                  <img
                    src={selected.originalImageUrl}
                    alt={selected.title}
                    referrerPolicy="no-referrer"
                    style={{ transform: `scale(${zoom})`, transition: 'transform 160ms ease' }}
                    className="max-h-[65vh] object-contain"
                  />
                ) : (
                  <p className="text-sm text-[#F5EBD6]">Chưa có ảnh chụp nguyên bản kèm theo hồ sơ.</p>
                )}
              </div>

              <div className="lg:col-span-6 p-6 space-y-5 text-sm text-[#332A23]">
                <dl className="grid grid-cols-2 gap-3 text-xs bg-[#F5EBD6]/55 p-4 rounded-md border border-[#D7B875]/40">
                  <div>
                    <dt className="text-[#493326]/70">Trạng thái xác minh</dt>
                    <dd className="font-semibold text-[#7D1F25] mt-0.5">
                      {VERIFICATION_LABELS[selected.verificationStatus]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#493326]/70">Nguồn gốc</dt>
                    <dd className="font-medium mt-0.5">{selected.origin || 'Đang cập nhật'}</dd>
                  </div>
                  <div>
                    <dt className="text-[#493326]/70">Niên đại / Triều đại</dt>
                    <dd className="font-medium mt-0.5">
                      {[selected.era, selected.dynasty].filter(Boolean).join(' · ') || 'Chưa xác minh'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#493326]/70">Người xác minh</dt>
                    <dd className="font-medium mt-0.5">{selected.verifierName || 'Đang chờ thẩm định'}</dd>
                  </div>
                </dl>

                {selected.hanNomText && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25] mb-1">
                      Nguyên văn Hán Nôm
                    </h4>
                    <div className="p-3.5 bg-[#FFFFFF] border border-[#D7B875]/45 rounded-md font-serif-heritage text-base leading-relaxed whitespace-pre-line">
                      {selected.hanNomText}
                    </div>
                  </div>
                )}

                {selected.transliteration && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25] mb-1">
                      Bản phiên âm
                    </h4>
                    <div className="p-3.5 bg-[#FFFFFF] border border-[#D7B875]/45 rounded-md leading-relaxed whitespace-pre-line">
                      {selected.transliteration}
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25] mb-1">
                    Bản dịch tiếng Việt
                  </h4>
                  <div className="p-3.5 bg-[#FFFFFF] border border-[#D7B875]/45 rounded-md leading-relaxed">
                    {selected.vietnameseTranslation ? (
                      <RichTextContent content={selected.vietnameseTranslation} />
                    ) : (
                      'Nội dung dịch nghĩa đang được Ban Quản lý và chuyên gia Hán Nôm thẩm định, chưa công bố chính thức.'
                    )}
                  </div>
                </div>

                {selected.relatedFileUrls && selected.relatedFileUrls.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25] mb-2">
                      Tài liệu đính kèm
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selected.relatedFileUrls.map((url, idx) => (
                        <a
                          key={idx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#A77B38] text-xs font-medium text-[#493326] hover:bg-[#F5EBD6]"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>Tài liệu {idx + 1}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
