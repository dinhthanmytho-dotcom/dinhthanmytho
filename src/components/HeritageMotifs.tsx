import React from 'react';
import { FileText, Image as ImageIcon, Video } from 'lucide-react';

export function LotusOrnament({ className = 'w-8 h-8 text-[#A77B38]' }: { className?: string }) {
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
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 30C24 27 18 20 18 12C24 14 28 20 32 30Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 30C40 27 46 20 46 12C40 14 36 20 32 30Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 28C12 27 8 22 6 17C12 17 17 21 22 29"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M46 28C52 27 56 22 58 17C52 17 47 21 42 29"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M12 34H52" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function SectionHeader({
  kicker,
  title,
  subtitle,
  align = 'center',
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
}) {
  return (
    <div className={align === 'center' ? 'text-center max-w-3xl mx-auto mb-10' : 'max-w-3xl mb-8'}>
      {kicker && (
        <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#7D1F25] mb-2">
          {kicker}
        </p>
      )}
      <h2 className="text-3xl md:text-4xl font-semibold text-[#332A23] text-balance leading-tight">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3 text-base text-[#493326]/85 leading-relaxed">{subtitle}</p>
      )}
      <div
        className={`mt-5 flex items-center gap-3 ${align === 'center' ? 'justify-center' : 'justify-start'}`}
      >
        <span className="h-px w-14 bg-[#A77B38]/50" />
        <LotusOrnament className="w-7 h-5 text-[#A77B38]" />
        <span className="h-px w-14 bg-[#A77B38]/50" />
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
      className={`flex flex-col items-center justify-center bg-[#F5EBD6] border border-[#D7B875]/50 text-[#493326]/75 p-4 text-center ${className}`}
    >
      <Icon className="w-8 h-8 text-[#7D1F25]/70 mb-2" />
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
