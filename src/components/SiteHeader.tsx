import React, { useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import type { SiteSettings } from '../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../lib/db.ts';

export type PublicRoute =
  | '/'
  | '/gioi-thieu'
  | '/lich-su'
  | '/than-tich-tho-tu'
  | '/sac-phong-tu-lieu'
  | '/le-hoi'
  | '/tin-tuc'
  | '/thu-vien'
  | '/lien-he';

export const PUBLIC_NAV_ITEMS: Array<{
  path: PublicRoute;
  aliases?: string[];
  label: string;
  shortLabel: string;
}> = [
  { path: '/', label: 'Trang chủ', shortLabel: 'Trang chủ' },
  { path: '/gioi-thieu', label: 'Giới thiệu', shortLabel: 'Giới thiệu' },
  { path: '/lich-su', label: 'Lịch sử đình', shortLabel: 'Lịch sử' },
  {
    path: '/than-tich-tho-tu',
    aliases: ['/than-tich'],
    label: 'Thần tích & thờ tự',
    shortLabel: 'Thần tích',
  },
  {
    path: '/sac-phong-tu-lieu',
    aliases: ['/sac-phong'],
    label: 'Sắc phong & tư liệu cổ',
    shortLabel: 'Sắc phong',
  },
  { path: '/le-hoi', label: 'Lễ hội & sự kiện', shortLabel: 'Lễ hội' },
  { path: '/tin-tuc', label: 'Tin tức hoạt động', shortLabel: 'Tin tức' },
  { path: '/thu-vien', label: 'Thư viện', shortLabel: 'Thư viện' },
  { path: '/lien-he', label: 'Liên hệ', shortLabel: 'Liên hệ' },
];

export function isNavItemActive(currentPath: string, item: (typeof PUBLIC_NAV_ITEMS)[number]): boolean {
  if (currentPath === item.path) return true;
  if (item.aliases?.includes(currentPath)) return true;
  return false;
}

export function SiteHeader({
  currentPath,
  onNavigate,
  onOpenSearch,
  settings,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenSearch: () => void;
  settings: SiteSettings;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFFFFF] border-b-2 border-[#B88A3B]/70 shadow-xs">
      {settings.systemNotice && settings.systemNotice.trim() !== '' && (
        <div className="bg-[#5E1B16] text-[#F8F3EA] text-[12px] tracking-wide py-2 px-4 text-center border-b border-[#B88A3B]/30">
          {settings.systemNotice}
        </div>
      )}

      {/* Top identity bar on deep navy */}
      <div className="bg-[#5E1B16] text-[#FFFFFF]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex items-center gap-3 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B88A3B] rounded-sm"
          >
            <img
              src={settings.logoUrl || AUTHENTIC_TEMPLE_IMAGES.emblem}
              alt={settings.siteName}
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-contain bg-[#F8F3EA] border border-[#B88A3B] p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <span className="block font-serif-heritage text-base sm:text-xl font-semibold tracking-[0.06em] uppercase text-[#FFFFFF] whitespace-nowrap truncate">
                {settings.siteName}
              </span>
              <span className="block text-[11px] sm:text-xs text-[#B88A3B] tracking-wide truncate">
                Di tích lịch sử – văn hóa và tín ngưỡng truyền thống
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Tìm kiếm toàn website"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-sm border border-[#B88A3B]/50 text-[#F8F3EA] hover:bg-[#7A281E] hover:border-[#B88A3B] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 text-[#B88A3B]" />
              <span className="hidden sm:inline">Tìm kiếm</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Đóng danh mục' : 'Mở danh mục'}
              aria-expanded={mobileOpen}
              className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-sm border border-[#B88A3B]/50 text-[#FFFFFF] hover:bg-[#7A281E] transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Desktop navigation bar (9 exact routes) */}
      <nav
        aria-label="Điều hướng chính"
        className="hidden xl:block bg-[#FFFFFF]"
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 flex items-center justify-between gap-2">
          {PUBLIC_NAV_ITEMS.map((item) => {
            const active = isNavItemActive(currentPath, item);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`relative py-3.5 px-2 text-[13.5px] whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-[#5E1B16] font-semibold'
                    : 'text-[#2B1F19] hover:text-[#7A281E] font-medium'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 bottom-0 h-[3px] bg-[#B88A3B]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile / Tablet hamburger menu */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-[#DFD3BF] bg-[#FFFFFF] max-h-[75vh] overflow-y-auto">
          <nav aria-label="Điều hướng di động" className="max-w-[1360px] mx-auto px-4 sm:px-6 py-3 grid grid-cols-1 sm:grid-cols-2 gap-1">
            {PUBLIC_NAV_ITEMS.map((item) => {
              const active = isNavItemActive(currentPath, item);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`w-full text-left px-3.5 py-3 text-sm transition-colors min-h-[44px] border-b border-[#F8F3EA] flex items-center justify-between ${
                    active
                      ? 'text-[#5E1B16] font-semibold bg-[#F8F3EA] border-l-2 border-l-[#B88A3B]'
                      : 'text-[#2B1F19] hover:bg-[#F8F3EA]'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
