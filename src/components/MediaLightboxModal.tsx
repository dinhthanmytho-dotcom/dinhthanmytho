import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { MediaItem } from '../types.ts';
import { MEDIA_CATEGORY_LABELS } from '../types.ts';
import { formatBytesVi } from '../lib/errorMessages.ts';
import { resolveDisplayUrl } from '../lib/uploadClient.ts';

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
}: {
  item: MediaItem;
  onClose: () => void;
}) {
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [loadingUrl, setLoadingUrl] = useState(true);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let active = true;
    setLoadingUrl(true);
    setZoom(1);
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
    item.storageSource === 'youtube_embed' || item.fileUrl.includes('youtube') || item.fileUrl.includes('youtu.be')
      ? toYouTubeEmbedUrl(item.fileUrl)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#332A23]/90 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div className="bg-[#FBF8F0] border border-[#D7B875]/60 rounded-lg max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#D7B875]/40 flex items-center justify-between gap-4 bg-[#F5EBD6]/70">
          <div className="min-w-0">
            <p className="text-xs text-[#7D1F25] font-mono-code">
              {item.mediaCode} · {MEDIA_CATEGORY_LABELS[item.category]}
            </p>
            <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23] truncate">
              {item.title}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {item.mediaKind === 'image' && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  aria-label="Thu nhỏ"
                  className="p-2 rounded-md border border-[#D7B875]/60 text-[#493326] hover:bg-[#F5EBD6]"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono-code tabular-nums text-[#493326] w-12 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  aria-label="Phóng to"
                  className="p-2 rounded-md border border-[#D7B875]/60 text-[#493326] hover:bg-[#F5EBD6]"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  aria-label="Khôi phục kích thước"
                  className="p-2 rounded-md border border-[#D7B875]/60 text-[#493326] hover:bg-[#F5EBD6]"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ"
              className="p-2 rounded-md bg-[#7D1F25] text-[#FBF8F0] hover:bg-[#632027]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-8 bg-[#332A23] flex items-center justify-center min-h-[300px] sm:min-h-[420px] overflow-auto p-4">
            {loadingUrl ? (
              <p className="text-sm text-[#F5EBD6]">Đang tải tư liệu...</p>
            ) : item.mediaKind === 'image' ? (
              <img
                src={resolvedUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                style={{ transform: `scale(${zoom})`, transition: 'transform 160ms ease' }}
                className="max-h-[65vh] max-w-full object-contain origin-center"
              />
            ) : item.mediaKind === 'video' ? (
              ytEmbed ? (
                <div className="w-full aspect-video">
                  <iframe
                    src={ytEmbed}
                    title={item.title}
                    className="w-full h-full rounded"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <video
                  src={resolvedUrl}
                  controls
                  preload="metadata"
                  className="max-h-[65vh] w-full rounded bg-black"
                >
                  Trình duyệt không hỗ trợ phát trực tiếp video này.
                </video>
              )
            ) : (
              <div className="text-center p-6 text-[#F5EBD6] space-y-4">
                <p className="text-sm">Tài liệu số hóa định dạng văn bản / PDF</p>
                {resolvedUrl.toLowerCase().includes('.pdf') && (
                  <iframe
                    src={resolvedUrl}
                    title={item.title}
                    className="w-full h-[55vh] min-w-[280px] sm:min-w-[520px] bg-white rounded"
                  />
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 p-5 space-y-4 text-sm text-[#332A23] bg-[#FBF8F0] border-t lg:border-t-0 lg:border-l border-[#D7B875]/40">
            {item.description && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D1F25] mb-1">
                  Mô tả tư liệu
                </h4>
                <p className="leading-relaxed text-[#493326]">{item.description}</p>
              </div>
            )}

            <dl className="divide-y divide-[#D7B875]/30 border-y border-[#D7B875]/30 text-xs">
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#493326]/70">Mã tư liệu</dt>
                <dd className="font-mono-code font-medium">{item.mediaCode}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#493326]/70">Nguồn lưu trữ</dt>
                <dd className="text-right">
                  {item.storageSource === 'youtube_embed'
                    ? 'Nhúng từ YouTube'
                    : item.storageSource === 'external_url'
                      ? 'Liên kết ngoài'
                      : item.storageSource === 'camera_capture'
                        ? 'Chụp/Quay trực tiếp'
                        : 'Lưu trữ tại hệ thống'}
                </dd>
              </div>
              {item.capturedDate && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#493326]/70">Thời gian ghi nhận</dt>
                  <dd>{item.capturedDate}</dd>
                </div>
              )}
              {item.location && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#493326]/70">Địa điểm</dt>
                  <dd className="text-right">{item.location}</dd>
                </div>
              )}
              {item.providerName && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#493326]/70">Người cung cấp</dt>
                  <dd className="text-right">{item.providerName}</dd>
                </div>
              )}
              {item.origin && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#493326]/70">Nguồn gốc</dt>
                  <dd className="text-right">{item.origin}</dd>
                </div>
              )}
              {item.eventName && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#493326]/70">Sự kiện liên quan</dt>
                  <dd className="text-right">{item.eventName}</dd>
                </div>
              )}
              {item.fileSizeBytes && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#493326]/70">Dung lượng tệp</dt>
                  <dd className="font-mono-code">{formatBytesVi(item.fileSizeBytes)}</dd>
                </div>
              )}
            </dl>

            <div className="pt-2 flex flex-wrap gap-2">
              {item.allowDownload && resolvedUrl && item.storageSource !== 'youtube_embed' && (
                <a
                  href={resolvedUrl}
                  download
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7D1F25] text-[#FBF8F0] text-xs font-medium hover:bg-[#632027] transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Tải tư liệu</span>
                </a>
              )}
              {item.storageSource === 'external_url' && (
                <a
                  href={item.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#A77B38] text-[#493326] text-xs font-medium hover:bg-[#F5EBD6] transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Mở nguồn gốc</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
