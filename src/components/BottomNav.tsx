import { Bookmark, Compass, Search } from 'lucide-react';
import type { TabId } from '../types';

interface BottomNavProps {
  active: TabId;
  savedCount: number;
  onSelect: (tab: TabId) => void;
}

const ITEMS: { id: TabId; label: string; icon: typeof Search }[] = [
  { id: 'search', label: 'Search', icon: Search },
  { id: 'vibes', label: 'Vibes', icon: Compass },
  { id: 'saved', label: 'Saved', icon: Bookmark },
];

export function BottomNav({ active, savedCount, onSelect }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/98 safe-bottom"
    >
      <div className="mx-auto flex max-w-lg items-center justify-around px-4 pt-2">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`relative flex min-w-[76px] flex-col items-center gap-1 rounded-2xl px-4 py-1.5 text-[11px] font-medium transition-colors duration-150 ${
                isActive
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="relative">
                <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.25 : 1.75} />
                {id === 'saved' && savedCount > 0 && (
                  <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-semibold text-[#12100e]">
                    {savedCount > 99 ? '99' : savedCount}
                  </span>
                )}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
