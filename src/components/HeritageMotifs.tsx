import React from 'react';
import { FileText, Image as ImageIcon, Video } from 'lucide-react';

export function LotusOrnament({ className = 'w-7 h-5 text-[#B88A3B]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M32 6C28 14 26 22 32 30C38 22 36 14 32 6Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 30C24 27 18 20 18 12C24 14 28 20 32 30Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 30C40 27 46 20 46 12C40 14 36 20 32 30Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 28C12 27 8 22 6 17C12 17 17 21 22 29"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M46 28C52 27 56 22 58 17C52 17 47 21 42 29"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path d="M12 34H52" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function SectionHeader({
  kicker,
  title,
  subtitle,
  align = 'center',
  dark = false,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  dark?: boolean;
}) {
  return (
    <div className={align === 'center' ? 'text-center max-w-2xl mx-auto mb-12' : 'max-w-2xl mb-10'}>
      {kicker && (
        <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#B88A3B] mb-3">
          {kicker}
        </p>
      )}
      <h2
        className={`font-serif-heritage text-3xl sm:text-4xl lg:text-[40px] font-semibold text-balance leading-[1.2] tracking-[-0.01em] ${
          dark ? 'text-[#FFFFFF]' : 'text-[#5E1B16]'
        }`}
      >
        {title}
      </h2>
      {subtitle && (
        <p
          className={`mt-4 text-[15px] sm:text-base leading-relaxed ${
            dark ? 'text-[#F8F3EA]/80' : 'text-[#624E42]'
          }`}
        >
          {subtitle}
        </p>
      )}
      <div
        className={`mt-5 flex items-center gap-3 ${align === 'center' ? 'justify-center' : 'justify-start'}`}
      >
        <span className={`h-px w-12 ${dark ? 'bg-[#B88A3B]/50' : 'bg-[#DFD3BF]'}`} />
        <LotusOrnament className="w-6 h-4 text-[#B88A3B]" />
        <span className={`h-px w-12 ${dark ? 'bg-[#B88A3B]/50' : 'bg-[#DFD3BF]'}`} />
      </div>
    </div>
  );
}

export function MediaFallbackBox({
  kind = 'image',
  title,
  className = '',
}: {
  kind?: 'image' | 'video' | 'document';
  title?: string;
  className?: string;
}) {
  const Icon = kind === 'video' ? Video : kind === 'document' ? FileText : ImageIcon;
  return (
    <div
      className={`flex flex-col items-center justify-center bg-[#F8F3EA] text-[#624E42] p-4 text-center ${className}`}
    >
      <Icon className="w-7 h-7 text-[#B88A3B] mb-2" strokeWidth={1.5} />
      {title && <span className="text-xs font-medium line-clamp-2 max-w-[22ch]">{title}</span>}
    </div>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return <MediaFallbackBox kind="image" title={fallbackTitle || alt} className={className} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
