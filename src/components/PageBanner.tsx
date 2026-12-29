import React from 'react';
import { ChevronRight } from 'lucide-react';
import { AUTHENTIC_TEMPLE_IMAGES } from '../lib/db.ts';
import { LotusOrnament } from './HeritageMotifs.tsx';

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export function PageBanner({
  kicker,
  title,
  subtitle,
  breadcrumbs,
  onNavigate,
  backdropUrl = AUTHENTIC_TEMPLE_IMAGES.mainHall,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  breadcrumbs: BreadcrumbItem[];
  onNavigate: (path: string) => void;
  backdropUrl?: string;
}) {
  return (
    <section className="relative bg-[#5E1B16] text-[#FFFFFF] overflow-hidden border-b-2 border-[#B88A3B]">
      <img
        src={backdropUrl}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-20"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[#5E1B16]/75"
      />

      <div className="relative max-w-[1280px] mx-auto px-4 sm:px-8 py-12 sm:py-16 lg:py-20">
        <nav aria-label="Đường dẫn trang" className="mb-6">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-[#F8F3EA]/80">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="hover:text-[#B88A3B] transition-colors"
              >
                Trang chủ
              </button>
            </li>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                  <ChevronRight className="w-3.5 h-3.5 text-[#B88A3B]/80" aria-hidden="true" />
                  {crumb.path && !isLast ? (
                    <button
                      type="button"
                      onClick={() => onNavigate(crumb.path!)}
                      className="hover:text-[#B88A3B] transition-colors"
                    >
                      {crumb.label}
                    </button>
                  ) : (
                    <span className={isLast ? 'text-[#B88A3B] font-medium' : ''}>
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="max-w-3xl">
          <div className="flex items-center gap-3 mb-3">
            <span className="h-px w-8 bg-[#B88A3B]" aria-hidden="true" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B88A3B]">
              {kicker}
            </p>
          </div>
          <h1 className="font-serif-heritage text-3xl sm:text-4xl lg:text-[46px] font-semibold leading-[1.18] text-[#FFFFFF] text-balance">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-4 text-sm sm:text-base text-[#F8F3EA]/85 leading-relaxed max-w-2xl">
              {subtitle}
            </p>
          )}
          <div className="mt-6 flex items-center gap-2.5 text-[#B88A3B]/85" aria-hidden="true">
            <span className="h-px w-10 bg-[#B88A3B]/50" />
            <LotusOrnament className="w-6 h-4 text-[#B88A3B]" />
            <span className="h-px w-10 bg-[#B88A3B]/50" />
          </div>
        </div>
      </div>
    </section>
  );
}
