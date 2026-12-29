import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Maximize2,
  MessageSquare,
  Pause,
  Play,
} from 'lucide-react';
import type { MediaCategory, MediaItem } from '../types.ts';
import { MEDIA_CATEGORY_LABELS } from '../types.ts';
import { ResilientImage } from './HeritageMotifs.tsx';
import { ShareButton } from './ShareButton.tsx';
import { buildPublicShareUrl } from '../lib/interactions.ts';

export interface MediaCategoryGroup {
  category: MediaCategory;
  label: string;
  items: MediaItem[];
}

export function groupImagesByCategory(items: MediaItem[]): MediaCategoryGroup[] {
  const map = new Map<MediaCategory, MediaItem[]>();
  for (const item of items) {
    if (item.mediaKind !== 'image') continue;
    const list = map.get(item.category) || [];
    list.push(item);
    map.set(item.category, list);
  }
  return Array.from(map.entries()).map(([category, groupItems]) => ({
    category,
    label: MEDIA_CATEGORY_LABELS[category],
    items: groupItems,
  }));
}

export function CategorySlideshow({
  title,
  kicker,
  items,
  onOpenLightbox,
  autoPlayMs = 5000,
  compact = false,
}: {
  title: string;
  kicker?: string;
  items: MediaItem[];
  onOpenLightbox: (item: MediaItem, list: MediaItem[]) => void;
  autoPlayMs?: number;
  compact?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return items.length > 1;
  });
  const [pausedByHover, setPausedByHover] = useState(false);

  const safeIndex = items.length > 0 ? index % items.length : 0;
  const activeItem = items[safeIndex] || null;

  useEffect(() => {
    setIndex(0);
  }, [items]);

  useEffect(() => {
    if (!playing || pausedByHover || items.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [playing, pausedByHover, items.length, autoPlayMs]);

  if (!activeItem) return null;

  const goPrev = () => setIndex((prev) => (prev - 1 + items.length) % items.length);
  const goNext = () => setIndex((prev) => (prev + 1) % items.length);

  return (
    <div
      className="bg-[#FFFFFF] border border-[#DFD3BF] border-t-2 border-t-[#B88A3B] rounded-sm shadow-xs"
      onMouseEnter={() => setPausedByHover(true)}
      onMouseLeave={() => setPausedByHover(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') goPrev();
        else if (e.key === 'ArrowRight') goNext();
      }}
      tabIndex={0}
      aria-label={`Trình chiếu ảnh danh mục ${title}`}
    >
      {/* Category header */}
      <div className="px-4 sm:px-6 py-3.5 bg-[#F8F3EA] border-b border-[#DFD3BF] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {kicker && (
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B88A3B]">
              {kicker}
            </p>
          )}
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h3 className="font-serif-heritage text-lg sm:text-xl font-semibold text-[#5E1B16]">
              {title}
            </h3>
            <span className="text-xs text-[#624E42] tabular-nums">
              ({items.length} ảnh)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {items.length > 1 && (
            <>
              <span className="text-xs font-medium text-[#5E1B16] tabular-nums px-2">
                {safeIndex + 1} / {items.length}
              </span>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? 'Tạm dừng trình chiếu' : 'Tự động chuyển ảnh'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-[#DFD3BF] bg-[#FFFFFF] text-[#5E1B16] hover:border-[#B88A3B] hover:bg-[#F8F3EA] rounded-sm transition-colors"
              >
                {playing ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-[#B88A3B]" />
                    <span className="hidden sm:inline">Tạm dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#B88A3B]" />
                    <span className="hidden sm:inline">Tự động</span>
                  </>
                )}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onOpenLightbox(activeItem, items)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#5E1B16] text-[#FFFFFF] hover:bg-[#43120E] rounded-sm transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#D1AE6E]" />
            <span className="hidden sm:inline">Xem lớn</span>
          </button>
        </div>
      </div>

      {/* Main slide stage */}
      <div
        className={`relative bg-[#35100D] flex items-center justify-center overflow-hidden ${
          compact ? 'h-[300px] sm:h-[400px] lg:h-[440px]' : 'h-[320px] sm:h-[440px] lg:h-[500px]'
        }`}
      >
        {items.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Ảnh trước"
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-sm bg-[#43120E]/85 border border-[#B88A3B]/70 text-[#FFFFFF] hover:bg-[#5E1B16] flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenLightbox(activeItem, items)}
          className="w-full h-full p-3 sm:p-5 flex items-center justify-center cursor-zoom-in"
          aria-label={`Mở ảnh ${activeItem.title}`}
        >
          <ResilientImage
            key={activeItem.id || activeItem.fileUrl}
            src={activeItem.fileUrl || activeItem.thumbnailUrl}
            alt={activeItem.title}
            className="max-h-full max-w-full object-contain transition-opacity duration-500"
          />
        </button>

        {items.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Ảnh tiếp theo"
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-sm bg-[#43120E]/85 border border-[#B88A3B]/70 text-[#FFFFFF] hover:bg-[#5E1B16] flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Progress dots */}
        {items.length > 1 && items.length <= 16 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-[#35100D]/75 px-3 py-1.5 rounded-sm border border-[#B88A3B]/40">
            {items.map((dotItem, i) => {
              const active = i === safeIndex;
              return (
                <button
                  key={dotItem.id || `${dotItem.mediaCode}-${i}`}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Chuyển đến ảnh ${i + 1}`}
                  aria-current={active ? 'true' : undefined}
                  className={`h-2 rounded-sm transition-all ${
                    active ? 'w-6 bg-[#D1AE6E]' : 'w-2 bg-[#F8F3EA]/45 hover:bg-[#F8F3EA]/80'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Caption bar */}
      <div className="px-4 sm:px-6 py-4 bg-[#FFFFFF] border-t border-[#DFD3BF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-serif-heritage text-base sm:text-lg font-semibold text-[#5E1B16] leading-snug">
            {activeItem.title}
          </h4>
          {activeItem.description && (
            <p className="mt-1 text-xs sm:text-sm text-[#624E42] line-clamp-2 leading-relaxed">
              {activeItem.description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(activeItem.capturedDate || activeItem.location) && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#624E42] mr-1">
              {activeItem.capturedDate && (
                <span className="tabular-nums font-medium text-[#5E1B16]">
                  {activeItem.capturedDate}
                </span>
              )}
              {activeItem.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#B88A3B]" />
                  <span>{activeItem.location}</span>
                </span>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => onOpenLightbox(activeItem, items)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm border border-[#DFD3BF] bg-[#F8F3EA] hover:border-[#B88A3B] text-[#5E1B16] transition-colors"
          >
            <Heart className="w-3.5 h-3.5 text-[#B88A3B]" />
            <MessageSquare className="w-3.5 h-3.5 text-[#B88A3B]" />
            <span>Thích · Bình luận</span>
          </button>
          <ShareButton
            title={activeItem.title}
            text={activeItem.description}
            url={buildPublicShareUrl('media', activeItem.id)}
          />
        </div>
      </div>

      {/* Thumbnail strip */}
      {items.length > 1 && (
        <div className="px-4 sm:px-6 py-3 bg-[#F8F3EA] border-t border-[#DFD3BF] flex items-center gap-2.5 overflow-x-auto">
          {items.map((thumb, i) => {
            const active = i === safeIndex;
            return (
              <button
                key={thumb.id || `${thumb.mediaCode}-thumb-${i}`}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Chọn ảnh ${i + 1}: ${thumb.title}`}
                className={`relative shrink-0 w-20 h-14 sm:w-24 sm:h-16 p-1 bg-[#FFFFFF] border-2 rounded-sm flex items-center justify-center transition-all ${
                  active
                    ? 'border-[#B88A3B] ring-1 ring-[#5E1B16]/40 opacity-100'
                    : 'border-[#DFD3BF] opacity-70 hover:opacity-100 hover:border-[#B88A3B]/60'
                }`}
              >
                <ResilientImage
                  src={thumb.thumbnailUrl || thumb.fileUrl}
                  alt={thumb.title}
                  className="max-h-full max-w-full object-contain"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TabbedCategorySlideshow({
  items,
  onOpenLightbox,
  compact = false,
}: {
  items: MediaItem[];
  onOpenLightbox: (item: MediaItem, list: MediaItem[]) => void;
  compact?: boolean;
}) {
  const groups = useMemo(() => groupImagesByCategory(items), [items]);
  const [selectedCategory, setSelectedCategory] = useState<'all' | MediaCategory>('all');

  if (groups.length === 0) {
    return (
      <div className="bg-[#FFFFFF] border border-[#DFD3BF] p-10 text-center rounded-sm">
        <p className="text-sm text-[#624E42]">Kho hình ảnh công khai đang được Ban Quản lý cập nhật.</p>
      </div>
    );
  }

  const activeGroup =
    selectedCategory === 'all'
      ? { label: 'Tất cả hình ảnh', items: items.filter((m) => m.mediaKind === 'image') }
      : groups.find((g) => g.category === selectedCategory) || groups[0];

  return (
    <div className="space-y-6">
      {/* Category selector bar */}
      <div
        role="tablist"
        aria-label="Chọn danh mục hình ảnh"
        className="flex flex-wrap justify-center gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategory === 'all'}
          onClick={() => setSelectedCategory('all')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-sm border transition-colors ${
            selectedCategory === 'all'
              ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
              : 'bg-[#FFFFFF] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B] hover:text-[#5E1B16]'
          }`}
        >
          Tất cả ({items.filter((m) => m.mediaKind === 'image').length})
        </button>

        {groups.map((group) => {
          const active = selectedCategory === group.category;
          return (
            <button
              key={group.category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(group.category)}
              className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-sm border transition-colors ${
                active
                  ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B] hover:text-[#5E1B16]'
              }`}
            >
              {group.label} ({group.items.length})
            </button>
          );
        })}
      </div>

      <CategorySlideshow
        key={selectedCategory}
        kicker="Trình chiếu theo danh mục"
        title={activeGroup.label}
        items={activeGroup.items}
        onOpenLightbox={onOpenLightbox}
        compact={compact}
      />
    </div>
  );
}
