import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { MediaItem } from '../types.ts';
import { MEDIA_CATEGORY_LABELS } from '../types.ts';
import { downloadMediaFile, resolveDisplayUrl } from '../lib/uploadClient.ts';
import { InteractionBar } from './InteractionBar.tsx';

function toYouTubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube-nocookie.com') && u.pathname.startsWith('/embed/')) {
      return url;
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (u.hostname.endsWith('youtube.com')) {
      const id = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean)[1];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function MediaLightboxModal({
  item,
  onClose,
  onPrev,
  onNext,
  currentIndex,
  totalCount,
  onSelectEvent,
}: {
  item: MediaItem;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  currentIndex?: number;
  totalCount?: number;
  onSelectEvent?: (eventId: string) => void;
}) {
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [loadingUrl, setLoadingUrl] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const canNav = Boolean(onPrev || onNext);

  const handleDownload = async () => {
    if (!resolvedUrl || downloading) return;
    setDownloading(true);
    setDownloadError('');
    try {
      await downloadMediaFile(resolvedUrl, item.title || 'tu-lieu-dinh-than-my-tho');
    } catch {
      setDownloadError('Không thể tải trực tiếp tệp này trong khung xem. Vui lòng thử lại hoặc mở nguồn gốc.');
    } finally {
      setDownloading(false);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && dialogRef.current?.requestFullscreen) {
        await dialogRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in restricted iframe contexts
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      } else if (e.key === 'ArrowLeft' && onPrev) {
        onPrev();
      } else if (e.key === 'ArrowRight' && onNext) {
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onPrev, onNext]);

  useEffect(() => {
    let active = true;
    setLoadingUrl(true);
    setZoom(1);
    setDownloadError('');
    resolveDisplayUrl(item.fileUrl)
      .then((u) => {
        if (active) setResolvedUrl(u || item.fileUrl);
      })
      .finally(() => {
        if (active) setLoadingUrl(false);
      });
    return () => {
      active = false;
    };
  }, [item.fileUrl]);

  const ytEmbed =
    item.storageSource === 'youtube_embed' ||
    item.fileUrl.includes('youtube') ||
    item.fileUrl.includes('youtu.be')
      ? toYouTubeEmbedUrl(item.fileUrl)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#5E1B16]/92 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="bg-[#FFFFFF] border border-[#B88A3B]/70 rounded-sm max-w-6xl w-full max-h-[94vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#B88A3B]/40 flex items-center justify-between gap-3 bg-[#5E1B16] text-[#FFFFFF]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#B88A3B] font-semibold">
              <span>{MEDIA_CATEGORY_LABELS[item.category]}</span>
              {typeof currentIndex === 'number' && typeof totalCount === 'number' && totalCount > 1 && (
                <span className="tabular-nums text-[#F8F3EA]/70">
                  · {currentIndex + 1} / {totalCount}
                </span>
              )}
            </div>
            <h3 className="font-serif-heritage text-base sm:text-xl font-medium text-[#FFFFFF] truncate mt-0.5">
              {item.title}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {item.mediaKind === 'image' && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  aria-label="Thu nhỏ"
                  className="p-2 rounded-sm border border-[#B88A3B]/40 text-[#F8F3EA] hover:bg-[#7A281E]"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="hidden sm:inline text-xs tabular-nums text-[#F8F3EA]/90 w-11 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  aria-label="Phóng to"
                  className="p-2 rounded-sm border border-[#B88A3B]/40 text-[#F8F3EA] hover:bg-[#7A281E]"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  aria-label="Khôi phục kích thước"
                  className="hidden sm:inline-flex p-2 rounded-sm border border-[#B88A3B]/40 text-[#F8F3EA] hover:bg-[#7A281E]"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              className="p-2 rounded-sm border border-[#B88A3B]/40 text-[#F8F3EA] hover:bg-[#7A281E]"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ"
              className="p-2 rounded-sm bg-[#B88A3B] text-[#5E1B16] hover:bg-[#9E732D]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          <div className="relative lg:col-span-8 bg-[#35100D] flex items-center justify-center min-h-[300px] sm:min-h-[460px] overflow-auto p-4">
            {canNav && onPrev && (
              <button
                type="button"
                onClick={onPrev}
                aria-label="Tư liệu trước"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-sm bg-[#5E1B16]/85 border border-[#B88A3B]/60 text-[#FFFFFF] hover:bg-[#7A281E] flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {loadingUrl ? (
              <p className="text-sm text-[#F8F3EA]">Đang tải tư liệu...</p>
            ) : item.mediaKind === 'image' ? (
              <img
                src={resolvedUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                style={{ transform: `scale(${zoom})`, transition: 'transform 160ms ease' }}
                className="max-h-[70vh] max-w-full object-contain origin-center"
              />
            ) : item.mediaKind === 'video' ? (
              ytEmbed ? (
                <div className="w-full aspect-video">
                  <iframe
                    src={ytEmbed}
                    title={item.title}
                    className="w-full h-full rounded-sm"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <video
                  src={resolvedUrl}
                  controls
                  preload="metadata"
                  className="max-h-[68vh] w-full rounded-sm bg-black"
                >
                  Trình duyệt không hỗ trợ phát trực tiếp video này.
                </video>
              )
            ) : (
              <div className="w-full text-center p-4 text-[#F8F3EA] space-y-4">
                <p className="text-sm">Tài liệu số hóa định dạng văn bản / PDF</p>
                {resolvedUrl.toLowerCase().includes('.pdf') && (
                  <iframe
                    src={resolvedUrl}
                    title={item.title}
                    className="w-full h-[58vh] bg-white rounded-sm"
                  />
                )}
              </div>
            )}

            {canNav && onNext && (
              <button
                type="button"
                onClick={onNext}
                aria-label="Tư liệu tiếp theo"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-sm bg-[#5E1B16]/85 border border-[#B88A3B]/60 text-[#FFFFFF] hover:bg-[#7A281E] flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-4 p-5 sm:p-6 space-y-5 text-sm text-[#2B1F19] bg-[#F8F3EA] border-t lg:border-t-0 lg:border-l border-[#DFD3BF]">
            {item.description && (
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5E1B16] mb-1.5">
                  Mô tả tư liệu
                </h4>
                <p className="leading-relaxed text-[#624E42]">{item.description}</p>
              </div>
            )}

            <dl className="divide-y divide-[#DFD3BF] border-y border-[#DFD3BF] text-xs">
              {item.capturedDate && (
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Thời gian ghi nhận</dt>
                  <dd className="text-[#5E1B16] font-medium text-right">{item.capturedDate}</dd>
                </div>
              )}
              {item.location && (
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Địa điểm</dt>
                  <dd className="text-right text-[#5E1B16] font-medium">{item.location}</dd>
                </div>
              )}
              {item.providerName && (
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Người cung cấp</dt>
                  <dd className="text-right text-[#5E1B16] font-medium">{item.providerName}</dd>
                </div>
              )}
              {item.origin && (
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Nguồn gốc</dt>
                  <dd className="text-right text-[#5E1B16] font-medium">{item.origin}</dd>
                </div>
              )}
              {item.eventName && (
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#624E42]">Sự kiện liên quan</dt>
                  <dd className="text-right font-medium">
                    {item.eventId && onSelectEvent ? (
                      <button
                        type="button"
                        onClick={() => onSelectEvent(item.eventId!)}
                        className="text-[#7A281E] hover:text-[#5E1B16] underline"
                      >
                        {item.eventName}
                      </button>
                    ) : (
                      <span className="text-[#5E1B16]">{item.eventName}</span>
                    )}
                  </dd>
                </div>
              )}
            </dl>

            <div className="pt-1 space-y-2">
              <div className="flex flex-wrap gap-2">
                {item.allowDownload && resolvedUrl && item.storageSource !== 'youtube_embed' && (
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={handleDownload}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-sm bg-[#5E1B16] text-[#FFFFFF] text-xs font-medium hover:bg-[#7A281E] transition-colors disabled:opacity-60"
                  >
                    <Download className="w-4 h-4 text-[#B88A3B]" />
                    <span>{downloading ? 'Đang tải...' : 'Tải tư liệu'}</span>
                  </button>
                )}
                {item.storageSource === 'external_url' && (
                  <a
                    href={item.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-sm border border-[#DFD3BF] bg-[#FFFFFF] text-[#5E1B16] text-xs font-medium hover:border-[#B88A3B] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4 text-[#B88A3B]" />
                    <span>Mở nguồn gốc</span>
                  </a>
                )}
              </div>
              {downloadError && <p className="text-xs text-[#8a3a2b]">{downloadError}</p>}
            </div>

            <div className="pt-4 border-t border-[#DFD3BF]">
              <InteractionBar
                targetType="media"
                targetId={item.id}
                targetTitle={item.title}
                shareText={item.description}
                compact
              />
            </div>

            {canNav && (
              <p className="text-[11px] text-[#624E42]/80">
                Mẹo: Dùng phím mũi tên ← / → để chuyển tư liệu, phím ESC để đóng.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
