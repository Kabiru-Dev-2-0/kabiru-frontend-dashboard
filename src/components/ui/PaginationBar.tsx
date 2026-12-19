"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startItem: number;
  endItem: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
}

export function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  startItem,
  endItem,
  itemLabel,
  onPageChange,
}: PaginationBarProps) {
  return (
    <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-3 pt-1">
      <p className="text-xs text-[#606876]">
        {totalItems === 0 ? (
          `Menampilkan 0 ${itemLabel}`
        ) : (
          <>
            Menampilkan <strong className="font-semibold text-[#11181C]">{startItem}–{endItem}</strong> dari{" "}
            <strong className="font-semibold text-[#11181C]">{totalItems}</strong> {itemLabel}
          </>
        )}
      </p>

      {totalPages > 1 && (
        <nav aria-label={`Navigasi halaman ${itemLabel}`} className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E8E8E8] bg-white px-2.5 text-xs font-medium text-[#11181C] transition-colors hover:bg-[#FAFCFF] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft size={14} aria-hidden="true" />
            <span>Sebelumnya</span>
          </button>

          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
            const isActive = pageNum === currentPage;
            return (
              <button
                key={pageNum}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => onPageChange(pageNum)}
                className={[
                  "inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-colors",
                  isActive
                    ? "border-[#277BC0] bg-[#277BC0] text-white"
                    : "border-[#E8E8E8] bg-white text-[#606876] hover:bg-[#FAFCFF] hover:text-[#11181C]",
                ].join(" ")}
              >
                {pageNum}
              </button>
            );
          })}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E8E8E8] bg-white px-2.5 text-xs font-medium text-[#11181C] transition-colors hover:bg-[#FAFCFF] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>Berikutnya</span>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
