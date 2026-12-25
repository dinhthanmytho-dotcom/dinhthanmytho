import React from 'react';
import { Lock, MapPin, Mail, Phone } from 'lucide-react';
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
  return (
    <footer className="bg-[#493326] text-[#F5EBD6] border-t border-[#A77B38]/40 mt-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-3">
            <img
              src={settings.logoUrl || AUTHENTIC_TEMPLE_IMAGES.emblem}
              alt={settings.siteName}
              className="w-12 h-12 rounded-full object-contain bg-[#FBF8F0] border border-[#D7B875]/60 shrink-0"
            />
            <div>
              <h3 className="font-serif-heritage text-xl font-semibold text-[#FBF8F0]">
                {settings.siteName}
              </h3>
              <p className="text-xs text-[#D7B875] mt-0.5">{settings.slogan}</p>
            </div>
          </div>

          <p className="text-sm text-[#F5EBD6]/85 leading-relaxed max-w-md">
            {settings.footerNotice}
          </p>

          <div className="space-y-2 text-sm text-[#F5EBD6]/90 pt-1">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#D7B875] shrink-0 mt-0.5" />
              <span>{settings.address}</span>
            </div>
            {settings.contactPhone && settings.contactPhone.trim() !== '' && (
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#D7B875] shrink-0" />
                <span>{settings.contactPhone}</span>
              </div>
            )}
            {settings.contactEmail && settings.contactEmail.trim() !== '' && (
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#D7B875] shrink-0" />
                <span>{settings.contactEmail}</span>
              </div>
            )}
          </div>
        </div>

        <div className="md:col-span-4">
          <h4 className="text-sm font-semibold text-[#D7B875] mb-4">Chuyên mục di sản</h4>
          <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <li key={item.path}>
                <button
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  className="text-[#F5EBD6]/85 hover:text-[#D7B875] transition-colors text-left"
                >
                  {item.label}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/lien-he')}
                className="text-[#F5EBD6]/85 hover:text-[#D7B875] transition-colors text-left"
              >
                Liên hệ &amp; Gửi tư liệu
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 flex flex-col justify-between space-y-6">
          <div>
            <h4 className="text-sm font-semibold text-[#D7B875] mb-3">Đóng góp &amp; Quản trị</h4>
            <p className="text-xs text-[#F5EBD6]/80 leading-relaxed mb-4">
              Quý vị có hình ảnh, sắc phong, tài liệu lịch sử liên quan đến Đình Thần Mỹ Thọ có thể gửi trực tuyến để Ban Quản lý thẩm định và lưu trữ lâu dài.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/lien-he')}
              className="w-full px-4 py-2.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-sm font-medium transition-colors"
            >
              Đóng góp tư liệu cộng đồng
            </button>
          </div>

          <div className="pt-4 border-t border-[#F5EBD6]/15">
            <button
              type="button"
              onClick={() => onNavigate('/admin/login')}
              className="inline-flex items-center gap-2 text-xs text-[#D7B875] hover:text-[#FBF8F0] transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Cổng quản trị dành cho Ban Quản lý</span>
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#F5EBD6]/15 bg-[#332A23]/40">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#F5EBD6]/70">
          <span>{settings.copyrightText || '© Đình Thần Mỹ Thọ – Đồng Tháp'}</span>
          <span>Bảo tồn di sản văn hóa địa phương</span>
        </div>
      </div>
    </footer>
  );
}
