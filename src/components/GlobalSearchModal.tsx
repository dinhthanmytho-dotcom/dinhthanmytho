import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  FileText,
  History,
  Image as ImageIcon,
  Newspaper,
  ScrollText,
  Search,
  Video,
  X,
} from 'lucide-react';
import type {
  Article,
  DeityRecord,
  FestivalEvent,
  HistoryMilestone,
  MediaItem,
  SacPhongRecord,
} from '../types.ts';
import { MEDIA_CATEGORY_LABELS } from '../types.ts';

function normalizeVi(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function GlobalSearchModal({
  open,
  onClose,
  articles,
  festivals,
  sacPhongList,
  deityRecords,
  milestones,
  mediaItems,
  onNavigate,
  onSelectArticle,
  onSelectEvent,
  onSelectSacPhong,
  onSelectMedia,
}: {
  open: boolean;
  onClose: () => void;
  articles: Article[];
  festivals: FestivalEvent[];
  sacPhongList: SacPhongRecord[];
  deityRecords: DeityRecord[];
  milestones: HistoryMilestone[];
  mediaItems: MediaItem[];
  onNavigate: (path: string) => void;
  onSelectArticle: (id: string) => void;
  onSelectEvent: (id: string) => void;
  onSelectSacPhong: (id: string) => void;
  onSelectMedia: (item: MediaItem, list: MediaItem[]) => void;
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const trimmed = query.trim();
  const qNorm = normalizeVi(trimmed);

  const results = useMemo(() => {
    if (!qNorm) {
      return {
        articles: [] as Article[],
        festivals: [] as FestivalEvent[],
        sacPhong: [] as SacPhongRecord[],
        deity: [] as DeityRecord[],
        history: [] as HistoryMilestone[],
        images: [] as MediaItem[],
        videos: [] as MediaItem[],
        documents: [] as MediaItem[],
      };
    }

    const hit = (...fields: Array<string | number | undefined>) =>
      fields.some((f) => f !== undefined && normalizeVi(String(f)).includes(qNorm));

    return {
      articles: articles.filter((a) => hit(a.title, a.summary, a.content, a.categoryName, a.keywords)).slice(0, 6),
      festivals: festivals.filter((f) => hit(f.title, f.location, f.lunarDate, f.eventDate, f.program, f.content, f.year)).slice(0, 6),
      sacPhong: sacPhongList.filter((s) => hit(s.title, s.era, s.dynasty, s.description, s.origin, s.vietnameseTranslation, s.transliteration)).slice(0, 6),
      deity: deityRecords.filter((d) => hit(d.title, d.deityName, d.content, d.ritualNotes, d.source)).slice(0, 6),
      history: milestones.filter((h) => hit(h.title, h.periodLabel, h.content, h.yearSort, h.source)).slice(0, 6),
      images: mediaItems.filter((m) => m.mediaKind === 'image' && hit(m.title, m.description, MEDIA_CATEGORY_LABELS[m.category], m.eventName, m.location, m.capturedYear)).slice(0, 8),
      videos: mediaItems.filter((m) => m.mediaKind === 'video' && hit(m.title, m.description, MEDIA_CATEGORY_LABELS[m.category], m.eventName, m.capturedYear)).slice(0, 6),
      documents: mediaItems.filter((m) => m.mediaKind === 'document' && hit(m.title, m.description, MEDIA_CATEGORY_LABELS[m.category], m.origin, m.capturedYear)).slice(0, 6),
    };
  }, [qNorm, articles, festivals, sacPhongList, deityRecords, milestones, mediaItems]);

  const totalCount =
    results.articles.length +
    results.festivals.length +
    results.sacPhong.length +
    results.deity.length +
    results.history.length +
    results.images.length +
    results.videos.length +
    results.documents.length;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#5E1B16]/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm toàn website"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFFFFF] border border-[#B88A3B]/60 rounded-sm shadow-2xl w-full max-w-3xl max-h-[82vh] flex flex-col overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#5E1B16] text-[#FFFFFF] flex items-center gap-3">
          <Search className="w-5 h-5 text-[#B88A3B] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm bài viết, lễ hội, sắc phong, thần tích, lịch sử, hình ảnh, video, tài liệu..."
            className="flex-1 bg-transparent text-sm sm:text-base text-[#FFFFFF] placeholder:text-[#F8F3EA]/60 outline-none min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs text-[#F8F3EA]/75 hover:text-[#FFFFFF] px-2 py-1"
            >
              Xóa
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tìm kiếm"
            className="p-1.5 rounded-sm text-[#F8F3EA]/85 hover:bg-[#7A281E] hover:text-[#FFFFFF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#F8F3EA]/50 p-4 sm:p-6 space-y-6">
          {!trimmed ? (
            <div className="text-center py-8 space-y-4">
              <p className="text-sm text-[#624E42]">
                Nhập từ khóa (có dấu hoặc không dấu) để tìm kiếm trên toàn bộ dữ liệu công khai của Đình Thần Mỹ Thọ.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {['Kỳ Yên', 'Thành Hoàng', 'Sắc phong', 'Kiến trúc', 'Lịch sử'].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setQuery(suggestion)}
                    className="px-3.5 py-1.5 text-xs font-medium bg-[#FFFFFF] border border-[#DFD3BF] text-[#5E1B16] hover:border-[#B88A3B] hover:bg-[#F8F3EA] rounded-sm transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : totalCount === 0 ? (
            <div className="text-center py-10 space-y-2">
              <p className="font-serif-heritage text-lg text-[#5E1B16]">
                Không tìm thấy kết quả phù hợp
              </p>
              <p className="text-xs text-[#624E42]">
                Thử từ khóa ngắn gọn hơn hoặc kiểm tra lại chính tả cho “{trimmed}”.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <p className="text-xs text-[#624E42]">
                Tìm thấy <strong className="text-[#5E1B16] tabular-nums">{totalCount}</strong> kết quả công khai cho “{trimmed}”
              </p>

              {results.articles.length > 0 && (
                <SearchGroup
                  title="Bài viết & Tin tức"
                  icon={<Newspaper className="w-4 h-4 text-[#B88A3B]" />}
                  count={results.articles.length}
                >
                  {results.articles.map((a) => (
                    <button
                      key={a.id || a.slug}
                      type="button"
                      onClick={() => {
                        if (a.id) onSelectArticle(a.id);
                        onNavigate('/tin-tuc');
                        onClose();
                      }}
                      className="w-full text-left p-3 bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm transition-colors"
                    >
                      <p className="font-medium text-sm text-[#5E1B16]">{a.title}</p>
                      {(a.summary || a.publishedDate) && (
                        <p className="text-xs text-[#624E42] line-clamp-1 mt-0.5">
                          {a.publishedDate ? `${a.publishedDate} · ` : ''}
                          {a.summary || ''}
                        </p>
                      )}
                    </button>
                  ))}
                </SearchGroup>
              )}

              {results.festivals.length > 0 && (
                <SearchGroup
                  title="Lễ hội & Sự kiện"
                  icon={<CalendarDays className="w-4 h-4 text-[#B88A3B]" />}
                  count={results.festivals.length}
                >
                  {results.festivals.map((f) => (
                    <button
                      key={f.id || f.title}
                      type="button"
                      onClick={() => {
                        if (f.id) onSelectEvent(f.id);
                        onNavigate('/le-hoi');
                        onClose();
                      }}
                      className="w-full text-left p-3 bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm transition-colors"
                    >
                      <p className="font-medium text-sm text-[#5E1B16]">{f.title}</p>
                      <p className="text-xs text-[#624E42] mt-0.5">
                        {f.lunarDate ? `${f.lunarDate} · ` : ''}
                        {f.eventDate} · {f.location}
                      </p>
                    </button>
                  ))}
                </SearchGroup>
              )}

              {results.sacPhong.length > 0 && (
                <SearchGroup
                  title="Sắc phong & Tư liệu cổ"
                  icon={<ScrollText className="w-4 h-4 text-[#B88A3B]" />}
                  count={results.sacPhong.length}
                >
                  {results.sacPhong.map((s) => (
                    <button
                      key={s.id || s.docCode}
                      type="button"
                      onClick={() => {
                        if (s.id) onSelectSacPhong(s.id);
                        onNavigate('/sac-phong-tu-lieu');
                        onClose();
                      }}
                      className="w-full text-left p-3 bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm transition-colors"
                    >
                      <p className="font-medium text-sm text-[#5E1B16]">{s.title}</p>
                      <p className="text-xs text-[#624E42] mt-0.5">
                        {[s.dynasty, s.era, s.origin].filter(Boolean).join(' · ') || 'Tư liệu lưu trữ'}
                      </p>
                    </button>
                  ))}
                </SearchGroup>
              )}

              {results.deity.length > 0 && (
                <SearchGroup
                  title="Thần tích & Thờ tự"
                  icon={<BookOpen className="w-4 h-4 text-[#B88A3B]" />}
                  count={results.deity.length}
                >
                  {results.deity.map((d) => (
                    <button
                      key={d.id || d.title}
                      type="button"
                      onClick={() => {
                        onNavigate('/than-tich-tho-tu');
                        onClose();
                      }}
                      className="w-full text-left p-3 bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm transition-colors"
                    >
                      <p className="font-medium text-sm text-[#5E1B16]">{d.title}</p>
                      {d.deityName && <p className="text-xs text-[#624E42] mt-0.5">{d.deityName}</p>}
                    </button>
                  ))}
                </SearchGroup>
              )}

              {results.history.length > 0 && (
                <SearchGroup
                  title="Dòng thời gian lịch sử"
                  icon={<History className="w-4 h-4 text-[#B88A3B]" />}
                  count={results.history.length}
                >
                  {results.history.map((h) => (
                    <button
                      key={h.id || h.title}
                      type="button"
                      onClick={() => {
                        onNavigate('/lich-su');
                        onClose();
                      }}
                      className="w-full text-left p-3 bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm transition-colors"
                    >
                      <p className="font-medium text-sm text-[#5E1B16]">{h.title}</p>
                      <p className="text-xs text-[#624E42] mt-0.5">{h.periodLabel}</p>
                    </button>
                  ))}
                </SearchGroup>
              )}

              {results.images.length > 0 && (
                <SearchGroup
                  title="Hình ảnh"
                  icon={<ImageIcon className="w-4 h-4 text-[#B88A3B]" />}
                  count={results.images.length}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.images.map((m) => (
                      <button
                        key={m.id || m.mediaCode}
                        type="button"
                        onClick={() => {
                          onSelectMedia(m, results.images);
                          onClose();
                        }}
                        className="text-left p-3 bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm transition-colors"
                      >
                        <p className="font-medium text-sm text-[#5E1B16] line-clamp-1">{m.title}</p>
                        <p className="text-xs text-[#624E42] mt-0.5">{MEDIA_CATEGORY_LABELS[m.category]}</p>
                      </button>
                    ))}
                  </div>
                </SearchGroup>
              )}

              {results.videos.length > 0 && (
                <SearchGroup
                  title="Video"
                  icon={<Video className="w-4 h-4 text-[#B88A3B]" />}
                  count={results.videos.length}
                >
                  {results.videos.map((m) => (
                    <button
                      key={m.id || m.mediaCode}
                      type="button"
                      onClick={() => {
                        onSelectMedia(m, results.videos);
                        onClose();
                      }}
                      className="w-full text-left p-3 bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm transition-colors"
                    >
                      <p className="font-medium text-sm text-[#5E1B16]">{m.title}</p>
                      <p className="text-xs text-[#624E42] mt-0.5">{MEDIA_CATEGORY_LABELS[m.category]}</p>
                    </button>
                  ))}
                </SearchGroup>
              )}

              {results.documents.length > 0 && (
                <SearchGroup
                  title="Tài liệu số"
                  icon={<FileText className="w-4 h-4 text-[#B88A3B]" />}
                  count={results.documents.length}
                >
                  {results.documents.map((m) => (
                    <button
                      key={m.id || m.mediaCode}
                      type="button"
                      onClick={() => {
                        onSelectMedia(m, results.documents);
                        onClose();
                      }}
                      className="w-full text-left p-3 bg-[#FFFFFF] border border-[#DFD3BF] hover:border-[#B88A3B] rounded-sm transition-colors"
                    >
                      <p className="font-medium text-sm text-[#5E1B16]">{m.title}</p>
                      <p className="text-xs text-[#624E42] mt-0.5">{MEDIA_CATEGORY_LABELS[m.category]}</p>
                    </button>
                  ))}
                </SearchGroup>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SearchGroup({
  title,
  icon,
  count,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 border-b border-[#DFD3BF] pb-1.5">
        {icon}
        <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#5E1B16]">
          {title}
        </h3>
        <span className="text-[11px] text-[#624E42] tabular-nums">({count})</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}
