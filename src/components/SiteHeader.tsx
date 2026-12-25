import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { SiteSettings } from '../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../lib/db.ts';

export type PublicRoute =
  | '/'
  | '/gioi-thieu'
  | '/lich-su'
  | '/than-tich'
  | '/sac-phong'
  | '/le-hoi'
  | '/tin-tuc'
  | '/thu-vien'
  | '/lien-he';

export const PUBLIC_NAV_ITEMS: Array<{ path: PublicRoute; label: string; shortLabel: string }> = [
  { path: '/', label: 'Trang chủ', shortLabel: 'Trang chủ' },
  { path: '/gioi-thieu', label: 'Giới thiệu', shortLabel: 'Giới thiệu' },
  { path: '/lich-su', label: 'Lịch sử đình', shortLabel: 'Lịch sử' },
  { path: '/than-tich', label: 'Thần tích – Thờ tự', shortLabel: 'Thần tích' },
  { path: '/sac-phong', label: 'Sắc phong – Tư liệu cổ', shortLabel: 'Sắc phong' },
  { path: '/le-hoi', label: 'Lễ hội – Sự kiện', shortLabel: 'Lễ hội' },
  { path: '/tin-tuc', label: 'Tin tức – Hoạt động', shortLabel: 'Tin tức' },
  { path: '/thu-vien', label: 'Thư viện tư liệu số', shortLabel: 'Thư viện' },
];

export function SiteHeader({
  currentPath,
  onNavigate,
  settings,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
  settings: SiteSettings;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FBF8F0]/95 backdrop-blur-sm border-b border-[#D7B875]/45">
      {settings.systemNotice && settings.systemNotice.trim() !== '' && (
        <div className="bg-[#7D1F25] text-[#FBF8F0] text-xs py-1.5 px-4 text-center">
          {settings.systemNotice}
        </div>
      )}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7D1F25] rounded"
        >
          <img
            src={settings.logoUrl || AUTHENTIC_TEMPLE_IMAGES.emblem}
            alt={settings.siteName}
            className="w-9 h-9 rounded-full object-contain bg-[#FBF8F0] border border-[#A77B38]/60 shrink-0"
          />
          <span className="font-serif-heritage text-lg sm:text-xl font-bold tracking-tight text-[#7D1F25] whitespace-nowrap shrink-0">
            {settings.siteName}
          </span>
        </button>

        <nav
          aria-label="Điều hướng chính"
          className="hidden xl:flex items-center gap-5 text-sm font-medium text-[#493326]"
        >
          {PUBLIC_NAV_ITEMS.map((item) => {
            const active = currentPath === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  active
                    ? 'text-[#7D1F25] border-[#7D1F25] font-semibold'
                    : 'border-transparent hover:text-[#7D1F25] hover:border-[#D7B875]'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('/lien-he')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-[#FBF8F0] bg-[#7D1F25] hover:bg-[#632027] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Liên hệ &amp; Gửi tư liệu
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Đóng danh mục' : 'Mở danh mục'}
            aria-expanded={mobileOpen}
            className="xl:hidden inline-flex items-center justify-center w-11 h-11 rounded-md border border-[#D7B875]/60 text-[#493326] hover:bg-[#F5EBD6] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="xl:hidden border-t border-[#D7B875]/40 bg-[#FBF8F0] shadow-lg">
          <nav className="max-w-[1360px] mx-auto px-4 py-4 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {PUBLIC_NAV_ITEMS.map((item) => {
              const active = currentPath === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`w-full text-left px-3.5 py-3 rounded-md text-sm font-medium transition-colors min-h-[44px] ${
                    active
                      ? 'bg-[#7D1F25] text-[#FBF8F0]'
                      : 'text-[#332A23] hover:bg-[#F5EBD6]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav('/lien-he')}
              className={`w-full text-left px-3.5 py-3 rounded-md text-sm font-medium transition-colors min-h-[44px] ${
                currentPath === '/lien-he'
                  ? 'bg-[#7D1F25] text-[#FBF8F0]'
                  : 'bg-[#F5EBD6] text-[#7D1F25] font-semibold'
              }`}
            >
              Liên hệ &amp; Đóng góp tư liệu
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
