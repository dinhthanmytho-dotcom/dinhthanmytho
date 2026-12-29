import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  return (
    <nav aria-label="Phân trang" className="mt-10 flex items-center justify-center gap-1.5">
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        aria-label="Trang trước"
        className="inline-flex items-center justify-center w-9 h-9 border border-[#DFD3BF] bg-[#FFFFFF] text-[#5E1B16] hover:border-[#B88A3B] hover:bg-[#F8F3EA] disabled:opacity-40 disabled:pointer-events-none rounded-sm transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {start > 1 && (
        <>
          <button
            type="button"
            onClick={() => onPageChange(1)}
            className="w-9 h-9 text-xs font-medium border border-[#DFD3BF] bg-[#FFFFFF] text-[#2B1F19] hover:border-[#B88A3B] rounded-sm tabular-nums"
          >
            1
          </button>
          {start > 2 && <span className="px-1 text-xs text-[#624E42]">…</span>}
        </>
      )}

      {pages.map((p) => {
        const active = p === currentPage;
        return (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-current={active ? 'page' : undefined}
            className={`w-9 h-9 text-xs font-medium border rounded-sm tabular-nums transition-colors ${
              active
                ? 'bg-[#5E1B16] border-[#5E1B16] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] border-[#DFD3BF] text-[#2B1F19] hover:border-[#B88A3B] hover:bg-[#F8F3EA]'
            }`}
          >
            {p}
          </button>
        );
      })}

      {end < totalPages && (
        <>
          {end < totalPages - 1 && <span className="px-1 text-xs text-[#624E42]">…</span>}
          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            className="w-9 h-9 text-xs font-medium border border-[#DFD3BF] bg-[#FFFFFF] text-[#2B1F19] hover:border-[#B88A3B] rounded-sm tabular-nums"
          >
            {totalPages}
          </button>
        </>
      )}

      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        aria-label="Trang tiếp"
        className="inline-flex items-center justify-center w-9 h-9 border border-[#DFD3BF] bg-[#FFFFFF] text-[#5E1B16] hover:border-[#B88A3B] hover:bg-[#F8F3EA] disabled:opacity-40 disabled:pointer-events-none rounded-sm transition-colors"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </nav>
  );
}
