import { COPY } from '../content/categories';
import type { ViewId } from '../types-ui';

const TABS: ReadonlyArray<{ id: ViewId; label: string }> = [
  { id: 'analyze', label: COPY.tabAnalyze },
  { id: 'history', label: COPY.tabHistory },
  { id: 'how', label: COPY.tabHow },
];

interface TabBarProps {
  view: ViewId;
  onChange: (view: ViewId) => void;
}

export function TabBar({ view, onChange }: TabBarProps) {
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const currentIndex = TABS.findIndex((t) => t.id === view);
    if (currentIndex < 0) return;
    event.preventDefault();
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    const next = TABS[nextIndex];
    if (next) {
      onChange(next.id);
      const el = event.currentTarget.querySelector<HTMLButtonElement>(`#tab-${next.id}`);
      el?.focus();
    }
  };

  return (
    <div className="tabbar" role="tablist" aria-label="Navigasi utama" onKeyDown={onKeyDown}>
      {TABS.map((tab) => {
        const selected = tab.id === view;
        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            className={`tab${selected ? ' tab--active' : ''}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
