import React from 'react';
import { ExternalLink, Lock, Mail, MapPin, Phone } from 'lucide-react';
import type { SiteSettings } from '../types.ts';
import { AUTHENTIC_TEMPLE_IMAGES } from '../lib/db.ts';
import { PUBLIC_NAV_ITEMS } from './SiteHeader.tsx';

export function SiteFooter({
  onNavigate,
  settings,
}: {
  onNavigate: (path: string) => void;
  settings: SiteSettings;
}) {
  const hasFacebook = Boolean(settings.socialFacebook && settings.socialFacebook.trim() !== '');
  const hasYoutube = Boolean(settings.socialYoutube && settings.socialYoutube.trim() !== '');

  return (
    <footer className="bg-[#5E1B16] text-[#F8F3EA] border-t-2 border-[#B88A3B]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-14 sm:py-16 grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
        <div className="md:col-span-5 space-y-5">
          <div className="flex items-center gap-3.5">
            <img
              src={settings.logoUrl || AUTHENTIC_TEMPLE_IMAGES.emblem}
              alt={settings.siteName}
              className="w-12 h-12 rounded-full object-contain bg-[#F8F3EA] border border-[#B88A3B] p-0.5 shrink-0"
            />
            <div>
              <h3 className="font-serif-heritage text-xl font-semibold tracking-[0.04em] uppercase text-[#FFFFFF]">
                {settings.siteName}
              </h3>
              <p className="text-xs tracking-wide text-[#B88A3B] mt-0.5">
                {settings.slogan || 'Di tích lịch sử – văn hóa và tín ngưỡng truyền thống'}
              </p>
            </div>
          </div>

          {settings.footerNotice && (
            <p className="text-sm text-[#F8F3EA]/80 leading-relaxed max-w-md">
              {settings.footerNotice}
            </p>
          )}

          <div className="space-y-2.5 text-sm text-[#F8F3EA]/85 pt-1">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#B88A3B] shrink-0 mt-0.5" strokeWidth={1.6} />
              <span>{settings.address}</span>
            </div>
            {settings.contactPhone && settings.contactPhone.trim() !== '' && (
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#B88A3B] shrink-0" strokeWidth={1.6} />
                <a href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`} className="hover:text-[#B88A3B] transition-colors">
                  {settings.contactPhone}
                </a>
              </div>
            )}
            {settings.contactEmail && settings.contactEmail.trim() !== '' && (
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#B88A3B] shrink-0" strokeWidth={1.6} />
                <a href={`mailto:${settings.contactEmail}`} className="hover:text-[#B88A3B] transition-colors break-all">
                  {settings.contactEmail}
                </a>
              </div>
            )}
          </div>

          {(hasFacebook || hasYoutube) && (
            <div className="flex flex-wrap gap-2.5 pt-2">
              {hasFacebook && (
                <a
                  href={settings.socialFacebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#B88A3B]/60 text-[#F8F3EA] hover:bg-[#7A281E] rounded-sm transition-colors"
                >
                  <span>Facebook</span>
                  <ExternalLink className="w-3 h-3 text-[#B88A3B]" />
                </a>
              )}
              {hasYoutube && (
                <a
                  href={settings.socialYoutube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#B88A3B]/60 text-[#F8F3EA] hover:bg-[#7A281E] rounded-sm transition-colors"
                >
                  <span>YouTube</span>
                  <ExternalLink className="w-3 h-3 text-[#B88A3B]" />
                </a>
              )}
            </div>
          )}
        </div>

        <div className="md:col-span-4">
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B88A3B] mb-5">
            Chuyên mục di tích
          </h4>
          <ul className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <li key={item.path}>
                <button
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  className="text-[#F8F3EA]/80 hover:text-[#B88A3B] transition-colors text-left"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-3 flex flex-col justify-between space-y-6">
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B88A3B] mb-4">
              Đóng góp tư liệu di sản
            </h4>
            <p className="text-xs text-[#F8F3EA]/75 leading-relaxed mb-5">
              Kính mời quý vị, bà con địa phương và các nhà nghiên cứu cùng chia sẻ hình ảnh, tài liệu lịch sử liên quan đến Đình Thần Mỹ Thọ để lưu trữ lâu dài.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/lien-he')}
              className="w-full px-5 py-2.5 rounded-sm bg-[#B88A3B] hover:bg-[#9E732D] text-[#5E1B16] text-sm font-semibold transition-colors"
            >
              Gửi tư liệu &amp; Liên hệ
            </button>
          </div>

          <div className="pt-5 border-t border-[#7A281E]">
            <button
              type="button"
              onClick={() => onNavigate('/admin/login')}
              className="inline-flex items-center gap-2 text-xs text-[#B88A3B] hover:text-[#FFFFFF] transition-colors"
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Cổng quản trị Ban Tế Tự</span>
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#7A281E] bg-[#43120E]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#F8F3EA]/65">
          <span>{settings.copyrightText || '© Đình Thần Mỹ Thọ – Đồng Tháp'}</span>
          <span>Bảo tồn di sản văn hóa truyền thống Nam Bộ</span>
        </div>
      </div>
    </footer>
  );
}
