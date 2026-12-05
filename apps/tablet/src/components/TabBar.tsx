import { Icon, type IconName } from '@tabdeck/ui';

export type Tab = 'home' | 'deck' | 'games' | 'stats' | 'settings';
export const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'deck', label: 'Deck', icon: 'deck' },
  { id: 'games', label: 'Games', icon: 'games' },
  { id: 'stats', label: 'Stats', icon: 'stats' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

/** The floating glass tab bar. The bright pill slides between tabs on a spring. */
export function TabBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const i = TABS.findIndex((t) => t.id === tab);
  return (
    <nav className="tabbar td-glass" aria-label="Pages">
      <span className="tab-indicator" style={{ transform: `translateX(calc(${i} * (var(--tab-w) + 4px)))` }} aria-hidden="true" />
      {TABS.map((t) => (
        <button key={t.id} type="button" className={`tab td-press ${t.id === tab ? 'on' : ''}`} aria-current={t.id === tab ? 'page' : undefined} onClick={() => onTab(t.id)}>
          <Icon name={t.icon} size={20} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
