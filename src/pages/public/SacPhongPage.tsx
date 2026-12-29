import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Minimize2,
  RotateCcw,
  ScrollText,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { MediaItem, SacPhongRecord } from '../../types.ts';
import { MEDIA_CATEGORY_LABELS, VERIFICATION_LABELS } from '../../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../../lib/db.ts';
import { richTextToPlainText } from '../../lib/richText.ts';
import { PageBanner } from '../../components/PageBanner.tsx';
import { ResilientImage, SectionHeader } from '../../components/HeritageMotifs.tsx';
import { InteractionBar } from '../../components/InteractionBar.tsx';

const DOC_TYPE_LABELS: Record<SacPhongRecord['docType'], string> = {
  sac_phong: 'Sắc phong',
  han_nom: 'Văn bản Hán Nôm',
  bia_ky: 'Bia ký',
  ho_so_co: 'Hồ sơ cổ',
};

type DocTypeFilter = 'all' | SacPhongRecord['docType'];

export function SacPhongPage({
  records,
  mediaItems,
  loading,
  initialSelectedId,
  onClearInitialSelected,
  onSelectMedia,
  onNavigate,
}: {
  records: SacPhongRecord[];
  mediaItems: MediaItem[];
  loading?: boolean;
  initialSelectedId?: string | null;
  onClearInitialSelected?: () => void;
  onSelectMedia: (item: MediaItem, list?: MediaItem[]) => void;
  onNavigate: (path: string) => void;
}) {
  const [filter, setFilter] = useState<DocTypeFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const archiveMedia = useMemo(
    () =>
      mediaItems.filter(
        (m) => m.category === 'sac_phong' || m.category === 'han_nom' || m.category === 'nghien_cuu'
      ),
    [mediaItems]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (filter !== 'all' && r.docType !== filter) return false;
      if (!q) return true;
      return [r.title, r.era, r.dynasty, r.origin, r.description, r.vietnameseTranslation, r.transliteration]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [records, filter, search]);

  useEffect(() => {
    if (!initialSelectedId || records.length === 0) return;
    const idx = filtered.findIndex((r) => r.id === initialSelectedId);
    if (idx >= 0) {
      setSelectedIndex(idx);
    } else {
      const globalRec = records.find((r) => r.id === initialSelectedId);
      if (globalRec) {
        setFilter('all');
        setSearch('');
        const newIdx = records.findIndex((r) => r.id === initialSelectedId);
        if (newIdx >= 0) setSelectedIndex(newIdx);
      }
    }
    onClearInitialSelected?.();
  }, [initialSelectedId, records, filtered, onClearInitialSelected]);

  const activeRecord = selectedIndex >= 0 ? filtered[selectedIndex] || null : null;

  return (
    <div className="bg-[#F8F3EA]">
      <PageBanner
        kicker="Kho lưu trữ tư liệu số"
        title="Sắc phong & Tư liệu cổ"
        subtitle="Lưu trữ, bảo tồn và tra cứu các bản sắc phong, văn bản Hán Nôm, bia ký và hồ sơ cổ của Đình Thần Mỹ Thọ."
        breadcrumbs={[{ label: 'Sắc phong & tư liệu cổ' }]}
        onNavigate={onNavigate}
        backdropUrl={AUTHENTIC_TEMPLE_IMAGES.mainHall}
      />

      {/* Overview real stats */}
      <section className="py-10 bg-[#5E1B16] text-[#F8F3EA] border-b border-[#B88A3B]/40">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
          {(Object.keys(DOC_TYPE_LABELS) as SacPhongRecord['docType'][]).map((typeKey) => {
            const count = records.filter((r) => r.docType === typeKey).length;
            return (
              <div key={typeKey}>
                <p className="font-serif-heritage text-3xl font-semibold text-[#B88A3B] tabular-nums">
                  {count}
                </p>
                <p className="text-xs text-[#F8F3EA]/85 mt-1">{DOC_TYPE_LABELS[typeKey]}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filter & Archive grid */}
      <section className="py-14 sm:py-20 bg-[#FFFFFF] border-b border-[#DFD3BF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-10">
            <div className="flex flex-wrap gap-2">
              {(['all', 'sac_phong', 'han_nom', 'bia_ky', 'ho_so_co'] as DocTypeFilter[]).map((key) => {
                const active = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setFilter(key);
                      setSelectedIndex(-1);
                    }}
                    className={`px-4 py-2 text-xs font-medium rounded-sm border transition-colors ${
                      active
                        ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                        : 'bg-[#F8F3EA] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B]'
                    }`}
                  >
                    {key === 'all' ? 'Tất cả tư liệu' : DOC_TYPE_LABELS[key]}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#B88A3B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSelectedIndex(-1);
                }}
                placeholder="Tìm theo tên, triều đại, niên đại..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8F3EA] border border-[#DFD3BF] focus:border-[#B88A3B] rounded-sm outline-none text-[#2B1F19]"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-center text-sm text-[#624E42] py-12">Đang tải kho tư liệu...</p>
          ) : filtered.length === 0 ? (
            <div className="bg-[#F8F3EA] border border-[#DFD3BF] p-10 text-center rounded-sm space-y-2">
              <ScrollText className="w-8 h-8 text-[#B88A3B] mx-auto" strokeWidth={1.5} />
              <p className="font-serif-heritage text-xl text-[#5E1B16]">
                Chưa tìm thấy tư liệu phù hợp
              </p>
              <p className="text-sm text-[#624E42]">
                Hồ sơ sắc phong và văn bản cổ đang được tiếp tục số hóa và xác minh.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((rec, idx) => (
                <article
                  key={rec.id || rec.docCode}
                  className="bg-[#F8F3EA] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm overflow-hidden flex flex-col transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className="w-full bg-[#5E1B16]/5 p-4 flex items-center justify-center h-60 border-b border-[#DFD3BF]"
                  >
                    {rec.originalImageUrl ? (
                      <ResilientImage
                        src={rec.originalImageUrl}
                        alt={rec.title}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <ScrollText className="w-12 h-12 text-[#B88A3B]" strokeWidth={1.3} />
                    )}
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-2">
                        <span className="font-semibold uppercase tracking-[0.14em] text-[#B88A3B]">
                          {DOC_TYPE_LABELS[rec.docType]}
                        </span>
                        {(rec.dynasty || rec.era) && (
                          <span className="text-[#624E42]">{rec.dynasty || rec.era}</span>
                        )}
                      </div>
                      <h2 className="font-serif-heritage text-xl font-semibold text-[#5E1B16] leading-snug">
                        {rec.title}
                      </h2>
                      {rec.description && (
                        <p className="mt-2 text-sm text-[#624E42] line-clamp-2 leading-relaxed">
                          {richTextToPlainText(rec.description)}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 pt-3 border-t border-[#DFD3BF] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#624E42]">
                        {VERIFICATION_LABELS[rec.verificationStatus]}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        className="text-xs font-semibold text-[#5E1B16] hover:text-[#7A281E] inline-flex items-center gap-1"
                      >
                        <span>Mở hồ sơ số</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#B88A3B]" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Linked archival media from media_items */}
      {archiveMedia.length > 0 && (
        <section className="py-16 bg-[#F8F3EA]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
            <SectionHeader
              kicker="Tư liệu số bổ trợ"
              title="Hình ảnh & tài liệu nghiên cứu liên quan"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {archiveMedia.map((m) => (
                <button
                  key={m.id || m.mediaCode}
                  type="button"
                  onClick={() => onSelectMedia(m, archiveMedia)}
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
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B88A3B]">
                      {MEDIA_CATEGORY_LABELS[m.category]}
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#5E1B16] line-clamp-2">
                      {m.title}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeRecord && (
        <SacPhongArchiveViewer
          record={activeRecord}
          currentIndex={selectedIndex}
          totalCount={filtered.length}
          onClose={() => setSelectedIndex(-1)}
          onPrev={
            filtered.length > 1
              ? () => setSelectedIndex((i) => (i - 1 + filtered.length) % filtered.length)
              : undefined
          }
          onNext={
            filtered.length > 1
              ? () => setSelectedIndex((i) => (i + 1) % filtered.length)
              : undefined
          }
        />
      )}
    </div>
  );
}

function SacPhongArchiveViewer({
  record,
  currentIndex,
  totalCount,
  onClose,
  onPrev,
  onNext,
}: {
  record: SacPhongRecord;
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setZoom(1);
  }, [record.id, record.docCode]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) onClose();
      else if (e.key === 'ArrowLeft' && onPrev) onPrev();
      else if (e.key === 'ArrowRight' && onNext) onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onPrev, onNext]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && dialogRef.current?.requestFullscreen) {
        await dialogRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted in iframe
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#5E1B16]/92 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={record.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="bg-[#FFFFFF] border border-[#B88A3B] rounded-sm w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-4 sm:px-6 py-3.5 bg-[#5E1B16] text-[#FFFFFF] flex items-center justify-between gap-3 border-b border-[#B88A3B]/40">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#B88A3B] font-semibold">
              {DOC_TYPE_LABELS[record.docType]}
              {totalCount > 1 ? ` · Hồ sơ ${currentIndex + 1} / ${totalCount}` : ''}
            </p>
            <h3 className="font-serif-heritage text-base sm:text-xl font-medium truncate">
              {record.title}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {record.originalImageUrl && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  aria-label="Thu nhỏ"
                  className="p-2 rounded-sm border border-[#B88A3B]/40 hover:bg-[#7A281E]"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="hidden sm:inline text-xs tabular-nums w-11 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  aria-label="Phóng to"
                  className="p-2 rounded-sm border border-[#B88A3B]/40 hover:bg-[#7A281E]"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  aria-label="Khôi phục kích thước"
                  className="hidden sm:inline-flex p-2 rounded-sm border border-[#B88A3B]/40 hover:bg-[#7A281E]"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              className="p-2 rounded-sm border border-[#B88A3B]/40 hover:bg-[#7A281E]"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hồ sơ"
              className="p-2 rounded-sm bg-[#B88A3B] text-[#5E1B16] hover:bg-[#9E732D]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          <div className="relative lg:col-span-7 bg-[#35100D] min-h-[280px] sm:min-h-[460px] flex items-center justify-center p-4 overflow-auto">
            {onPrev && (
              <button
                type="button"
                onClick={onPrev}
                aria-label="Hồ sơ trước"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-sm bg-[#5E1B16]/85 border border-[#B88A3B]/60 text-[#FFFFFF] hover:bg-[#7A281E] flex items-center justify-center"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            {record.originalImageUrl ? (
              <img
                src={record.originalImageUrl}
                alt={record.title}
                referrerPolicy="no-referrer"
                style={{ transform: `scale(${zoom})`, transition: 'transform 160ms ease' }}
                className="max-h-[70vh] max-w-full object-contain origin-center"
              />
            ) : (
              <div className="text-center text-[#F8F3EA]/80 space-y-2 p-6">
                <ScrollText className="w-12 h-12 text-[#B88A3B] mx-auto" strokeWidth={1.3} />
                <p className="text-sm">Chưa có ảnh chụp nguyên bản đính kèm cho hồ sơ này.</p>
              </div>
            )}
            {onNext && (
              <button
                type="button"
                onClick={onNext}
                aria-label="Hồ sơ tiếp theo"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-sm bg-[#5E1B16]/85 border border-[#B88A3B]/60 text-[#FFFFFF] hover:bg-[#7A281E] flex items-center justify-center"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#F8F3EA] p-5 sm:p-6 space-y-5 border-t lg:border-t-0 lg:border-l border-[#DFD3BF] text-sm">
            <dl className="divide-y divide-[#DFD3BF] border-y border-[#DFD3BF] text-xs">
              {record.dynasty && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Triều đại</dt>
                  <dd className="text-[#5E1B16] font-medium text-right">{record.dynasty}</dd>
                </div>
              )}
              {record.era && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Niên đại</dt>
                  <dd className="text-[#5E1B16] font-medium text-right">{record.era}</dd>
                </div>
              )}
              {record.origin && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Nguồn gốc</dt>
                  <dd className="text-[#5E1B16] font-medium text-right">{record.origin}</dd>
                </div>
              )}
              {record.preservationState && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Tình trạng bảo quản</dt>
                  <dd className="text-[#5E1B16] font-medium text-right">{record.preservationState}</dd>
                </div>
              )}
              {record.verifierName && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Đơn vị / người xác minh</dt>
                  <dd className="text-[#5E1B16] font-medium text-right">{record.verifierName}</dd>
                </div>
              )}
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#624E42]">Trạng thái thẩm định</dt>
                <dd className="text-[#5E1B16] font-medium text-right">
                  {VERIFICATION_LABELS[record.verificationStatus]}
                </dd>
              </div>
            </dl>

            {record.description && (
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5E1B16] mb-1.5">
                  Mô tả khái quát
                </h4>
                <p className="text-sm text-[#2B1F19]/90 leading-relaxed whitespace-pre-line">
                  {record.description}
                </p>
              </div>
            )}

            {record.hanNomText && (
              <div className="bg-[#FFFFFF] border border-[#DFD3BF] p-4 rounded-sm">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B88A3B] mb-2">
                  Nguyên văn Hán Nôm
                </h4>
                <p className="font-serif-heritage text-base text-[#5E1B16] leading-loose whitespace-pre-line">
                  {record.hanNomText}
                </p>
              </div>
            )}

            {record.transliteration && (
              <div className="bg-[#FFFFFF] border border-[#DFD3BF] p-4 rounded-sm">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B88A3B] mb-2">
                  Phiên âm
                </h4>
                <p className="font-serif-heritage italic text-sm text-[#2B1F19] leading-relaxed whitespace-pre-line">
                  {record.transliteration}
                </p>
              </div>
            )}

            {record.vietnameseTranslation && (
              <div className="bg-[#FFFFFF] border border-[#DFD3BF] border-l-4 border-l-[#B88A3B] p-4 rounded-sm">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5E1B16] mb-2">
                  Bản dịch nghĩa tiếng Việt
                </h4>
                <p className="font-serif-heritage text-[15px] text-[#2B1F19] leading-relaxed whitespace-pre-line">
                  {record.vietnameseTranslation}
                </p>
              </div>
            )}

            {record.relatedFileUrls && record.relatedFileUrls.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5E1B16]">
                  Tài liệu đính kèm
                </h4>
                <div className="flex flex-wrap gap-2">
                  {record.relatedFileUrls.map((url, idx) => (
                    <a
                      key={`${url}-${idx}`}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] text-[#5E1B16] rounded-sm"
                    >
                      <span>Mở tài liệu {idx + 1}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#B88A3B]" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-[#DFD3BF] space-y-3">
              <InteractionBar
                targetType="sac_phong"
                targetId={record.id}
                targetTitle={record.title}
                shareText={record.description}
                compact
              />
              <p className="text-[11px] text-[#624E42]">
                ESC để đóng · ← / → chuyển hồ sơ
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
