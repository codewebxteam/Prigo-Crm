import { ChevronLeft, ChevronRight } from 'lucide-react';

export const REPORT_PAGE_SIZE = 10;

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  currentPage,
  totalItems,
  pageSize = REPORT_PAGE_SIZE,
  onPageChange,
}: PaginationProps) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pageNumbers: number[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (
      p === 1 ||
      p === totalPages ||
      (p >= safePage - 1 && p <= safePage + 1)
    ) {
      pageNumbers.push(p);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e9edef] bg-[#f8fafb] px-3.5 py-2.5 text-xs sm:px-4">
      <p className="text-[11px] font-medium tabular-nums text-[#667781]">
        Showing <strong className="text-[#111b21]">{start}–{end}</strong> of{' '}
        <strong className="text-[#111b21]">{totalItems}</strong>
      </p>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="Previous page"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e9edef] bg-white px-2.5 text-[11px] font-semibold text-[#111b21] transition hover:bg-[#f0f2f5] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          <span className="px-2 text-[11px] font-semibold tabular-nums text-[#54656f] sm:hidden">
            {safePage} / {totalPages}
          </span>

          <div className="hidden items-center gap-1 sm:flex">
            {pageNumbers.map((num, idx) => {
              const prev = pageNumbers[idx - 1];
              const showGap = prev !== undefined && num - prev > 1;
              return (
                <span key={num} className="inline-flex items-center gap-1">
                  {showGap && (
                    <span className="px-1 text-[11px] text-[#8696a0]">…</span>
                  )}
                  <button
                    type="button"
                    onClick={() => onPageChange(num)}
                    aria-current={num === safePage ? 'page' : undefined}
                    className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[11px] font-semibold tabular-nums transition ${
                      num === safePage
                        ? 'bg-[#008069] text-white shadow-2xs'
                        : 'border border-[#e9edef] bg-white text-[#111b21] hover:bg-[#f0f2f5]'
                    }`}
                  >
                    {num}
                  </button>
                </span>
              );
            })}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label="Next page"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e9edef] bg-white px-2.5 text-[11px] font-semibold text-[#111b21] transition hover:bg-[#f0f2f5] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
