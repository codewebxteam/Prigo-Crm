import { Layers } from 'lucide-react';
import {
  CATEGORY_BADGE_STYLES,
  CATEGORY_BAR_COLORS,
  LEAD_CATEGORIES,
} from '../../lib/crmUtils';
import type { Lead, LeadCategory } from '../../types/crm';

interface CategoryBreakdownCardProps {
  leads: Lead[];
  selectedCategory: 'All' | LeadCategory;
  onSelectCategory: (cat: 'All' | LeadCategory) => void;
}

export function CategoryBreakdownCard({
  leads,
  selectedCategory,
  onSelectCategory,
}: CategoryBreakdownCardProps) {
  const totalAll = leads.length;

  return (
    <section className="rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
          <Layers className="h-4 w-4 text-[#008069]" />
          Category Performance
        </h3>
        {selectedCategory !== 'All' && (
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className="text-xs font-semibold text-[#008069] hover:underline"
          >
            Show All
          </button>
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        {LEAD_CATEGORIES.map((cat) => {
          const items = leads.filter((l) => l.category === cat);
          const total = items.length;
          const converted = items.filter((l) => l.status === 'Converted').length;
          const convRate = total > 0 ? Math.round((converted / total) * 100) : 0;
          const sharePct = totalAll > 0 ? Math.round((total / totalAll) * 100) : 0;
          const active = selectedCategory === cat;

          return (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(active ? 'All' : cat)}
              className={`flex flex-col gap-2 rounded-xl border p-3.5 text-left transition ${
                active
                  ? 'border-[#008069] bg-[#e7fce3]/40 ring-2 ring-[#008069]/15'
                  : 'border-[#e9edef] bg-[#f8fafb] hover:border-[#00a884]/50 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
                    CATEGORY_BADGE_STYLES[cat]
                  }`}
                >
                  {cat}
                </span>
                <span className="text-xs font-bold tabular-nums text-[#111b21]">
                  {total}
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e9edef]">
                <div
                  className={`h-full rounded-full transition-all ${CATEGORY_BAR_COLORS[cat]}`}
                  style={{ width: `${sharePct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#667781]">
                <span>
                  <strong className="text-[#111b21]">{converted}</strong> converted
                </span>
                <span className="font-semibold text-[#008069]">{convRate}% conv</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
