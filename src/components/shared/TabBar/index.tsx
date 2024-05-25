import { getDictionary } from '../../../i18n/lang';
import './TabBar.css';

/**
 * Marks the tapped tab to slide the marker in from the tab that was current: where that tab
 * sat and how wide it was, as a transform, so only the transform animates (the tabs differ in
 * width on the wide top bar).
 */
function slideFromCurrent(button: HTMLElement | undefined) {
  const bar = button?.parentElement;
  const from = bar?.querySelector<HTMLElement>('[aria-current="page"]');
  if (!button || !bar || !from || from === button) return;
  bar.querySelectorAll<HTMLElement>('[data-slide]').forEach((tab) => delete tab.dataset.slide);
  button.style.setProperty('--slide-x', `${from.offsetLeft - button.offsetLeft}px`);
  button.style.setProperty('--slide-scale', String(from.offsetWidth / button.offsetWidth));
  button.dataset.slide = '';
}

interface TabBarProps<T extends string> {
  tabs: readonly { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
}

export function TabBar<T extends string>({ tabs, active, onChange }: TabBarProps<T>) {
  return (
    <nav aria-label={getDictionary().tabs.main} className="tab-bar">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-current={tab.id === active ? 'page' : undefined}
          className="tab-bar__tab"
          onClick={(event) => {
            slideFromCurrent(event.currentTarget);
            onChange(tab.id);
          }}
          onAnimationEnd={(event) => delete event.currentTarget.dataset.slide}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}

export default TabBar;
