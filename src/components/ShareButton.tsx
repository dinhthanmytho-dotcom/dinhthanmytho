import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, ExternalLink, Link2, Share2, X } from 'lucide-react';
import { toPublicShareUrl } from '../lib/interactions.ts';

interface PopoverCoords {
  top?: number;
  bottom?: number;
  left: number;
  isMobile: boolean;
}

const MENU_WIDTH = 256;
const VIEWPORT_PAD = 12;

export function ShareButton({
  title,
  text,
  url,
  className = '',
  label = 'Chia sẻ',
}: {
  title: string;
  text?: string;
  url?: string;
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const shareUrl = toPublicShareUrl(url);
  const encUrl = encodeURIComponent(shareUrl);
  const encText = encodeURIComponent(text ? `${title} — ${text}` : title);

  const computeCoords = useCallback((): PopoverCoords => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 640 || !triggerRef.current) {
      return { left: 0, isMobile: true };
    }
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.min(MENU_WIDTH, vw - VIEWPORT_PAD * 2);
    // Prefer right-aligned with trigger, clamped safely inside viewport
    let left = rect.right - width;
    if (left < VIEWPORT_PAD) left = rect.left;
    if (left + width > vw - VIEWPORT_PAD) left = vw - width - VIEWPORT_PAD;
    if (left < VIEWPORT_PAD) left = VIEWPORT_PAD;

    const estimatedHeight = 290;
    const spaceBelow = vh - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    if (openUp) {
      return { bottom: vh - rect.top + 8, left, isMobile: false };
    }
    return { top: rect.bottom + 8, left, isMobile: false };
  }, []);

  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setCoords(computeCoords());
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onReposition = () => {
      setCoords(computeCoords());
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, computeCoords]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2400);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url: shareUrl });
        setOpen(false);
        return;
      } catch {
        // User cancelled or blocked — keep menu open
      }
    }
    await copyLink();
  };

  const menuContent = (
    <div className="space-y-1 text-xs">
      <div className="flex items-center justify-between px-2.5 py-2 border-b border-[#DFD3BF]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B88A3B]">
          Chia sẻ qua đường link
        </p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Đóng menu chia sẻ"
          className="p-1 rounded-sm text-[#624E42] hover:bg-[#F8F3EA] hover:text-[#5E1B16]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <button
        type="button"
        onClick={copyLink}
        className="w-full flex items-center justify-between px-2.5 py-2.5 rounded-sm text-[#2B1F19] hover:bg-[#F8F3EA] transition-colors"
      >
        <span className="inline-flex items-center gap-2">
          {copied ? (
            <Check className="w-4 h-4 text-[#5E1B16]" />
          ) : (
            <Copy className="w-4 h-4 text-[#B88A3B]" />
          )}
          <span className="font-medium">{copied ? 'Đã sao chép!' : 'Sao chép đường link'}</span>
        </span>
      </button>

      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => setOpen(false)}
        className="w-full flex items-center justify-between px-2.5 py-2.5 rounded-sm text-[#2B1F19] hover:bg-[#F8F3EA] transition-colors"
      >
        <span>Facebook</span>
        <ExternalLink className="w-3.5 h-3.5 text-[#B88A3B]" />
      </a>

      <a
        href={`https://t.me/share/url?url=${encUrl}&text=${encText}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => setOpen(false)}
        className="w-full flex items-center justify-between px-2.5 py-2.5 rounded-sm text-[#2B1F19] hover:bg-[#F8F3EA] transition-colors"
      >
        <span>Telegram</span>
        <ExternalLink className="w-3.5 h-3.5 text-[#B88A3B]" />
      </a>

      <a
        href={`https://twitter.com/intent/tweet?url=${encUrl}&text=${encText}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => setOpen(false)}
        className="w-full flex items-center justify-between px-2.5 py-2.5 rounded-sm text-[#2B1F19] hover:bg-[#F8F3EA] transition-colors"
      >
        <span>X (Twitter)</span>
        <ExternalLink className="w-3.5 h-3.5 text-[#B88A3B]" />
      </a>

      {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
        <button
          type="button"
          onClick={handleNativeShare}
          className="w-full flex items-center justify-between px-2.5 py-2.5 rounded-sm text-[#5E1B16] font-medium bg-[#F8F3EA] hover:bg-[#efe6d6] transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#B88A3B]" />
            <span>Zalo / Messenger / Khác…</span>
          </span>
        </button>
      )}

      <p className="px-2.5 pt-2 pb-1 text-[11px] text-[#624E42] border-t border-[#DFD3BF] leading-relaxed">
        Dán đường link đã sao chép vào Zalo, Messenger hoặc ứng dụng bất kỳ để gửi đi.
      </p>
    </div>
  );

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#DFD3BF] bg-[#FFFFFF] text-[#5E1B16] hover:border-[#B88A3B] hover:bg-[#F8F3EA] rounded-sm transition-colors ${className}`}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-[#5E1B16]" />
            <span>Đã sao chép liên kết</span>
          </>
        ) : (
          <>
            <Share2 className="w-3.5 h-3.5 text-[#B88A3B]" />
            <span>{label}</span>
          </>
        )}
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          coords.isMobile ? (
            <div
              className="fixed inset-0 z-[100] bg-[#35100D]/55 flex items-end justify-center p-3"
              onClick={() => setOpen(false)}
            >
              <div
                ref={menuRef}
                role="dialog"
                aria-modal="true"
                aria-label="Chia sẻ qua đường link"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm bg-[#FFFFFF] border border-[#B88A3B] rounded-sm shadow-2xl p-3"
              >
                {menuContent}
              </div>
            </div>
          ) : (
            <div
              ref={menuRef}
              role="menu"
              style={{
                top: coords.top,
                bottom: coords.bottom,
                left: coords.left,
                width: MENU_WIDTH,
              }}
              className="fixed z-[100] bg-[#FFFFFF] border border-[#B88A3B]/70 rounded-sm shadow-2xl p-2"
            >
              {menuContent}
            </div>
          ),
          document.body
        )}
    </div>
  );
}

