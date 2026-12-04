import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}

/** Generate a compact page list: [1, '...', 4, 5, 6, '...', 20] */
function buildPageList(current: number, totalPages: number): Array<number | '...'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, totalPages, current, current - 1, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (current >= totalPages - 2) {
    [totalPages - 3, totalPages - 2, totalPages - 1].forEach((p) => pages.add(p));
  }
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const result: Array<number | '...'> = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) result.push('...');
    result.push(sorted[i]);
  }
  return result;
}

export function Pagination({ page, pageSize, total, onPageChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const pageList = buildPageList(page, totalPages);

  const baseBtn =
    'inline-flex h-8 min-w-[2rem] items-center justify-center rounded-md border text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed';
  const navBtn = `${baseBtn} border-slate-200 bg-white px-2.5 text-slate-700 hover:bg-slate-50`;
  const numBtn = `${baseBtn} border-transparent text-slate-600 hover:bg-slate-100`;
  const activeBtn = `${baseBtn} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`;

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Info */}
      <span className="text-[11px] tabular-nums text-slate-500 sm:text-xs">
        Menampilkan{' '}
        <strong className="font-semibold text-slate-900">
          {start}–{end}
        </strong>{' '}
        dari <strong className="font-semibold text-slate-900">{total}</strong>
      </span>

      {/* Controls */}
      <div className="flex items-center justify-between gap-1.5 sm:justify-end">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
          className={navBtn}
        >
          <ChevronLeft className="h-3.5 w-3.5 sm:hidden" />
          <span className="hidden sm:inline">Sebelumnya</span>
        </button>

        {/* Numeric pages — desktop only */}
        <div className="hidden items-center gap-1 sm:flex">
          {pageList.map((p, idx) =>
            p === '...' ? (
              <span
                key={`ellipsis-${idx}`}
                className="flex h-8 w-6 items-center justify-center text-xs text-slate-400"
              >
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
                className={p === page ? activeBtn : numBtn}
              >
                {p}
              </button>
            )
          )}
        </div>

        {/* Page X / Y — mobile only */}
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] tabular-nums text-slate-700 sm:hidden">
          {page} / {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Halaman berikutnya"
          className={navBtn}
        >
          <span className="hidden sm:inline">Berikutnya</span>
          <ChevronRight className="h-3.5 w-3.5 sm:hidden" />
        </button>
      </div>
    </div>
  );
}