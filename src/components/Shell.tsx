import { useEffect, useRef, useState, type ReactNode } from 'react';
import { brand } from '../brand';
import plate from '../assets/header-plate.webp';
import anchor from '../assets/anchor.webp';
import { useI18n } from '../i18n';
import { go, type Page } from '../router';
import Icon, { type IconName } from './Icon';
import { useWs } from '../hooks';
import UndoToast from './UndoToast';

interface Props {
  page: Page;
  badge: number;
  children: ReactNode;
}

const NAV: { page: Page; path: string; icon: IconName; key: 'navHome' | 'navMy' | 'navTeam' | 'navActivity' | 'navNotifications' | 'navSettings' }[] = [
  { page: 'home', path: '/', icon: 'grid', key: 'navHome' },
  { page: 'my', path: '/my', icon: 'user', key: 'navMy' },
  { page: 'team', path: '/team', icon: 'users', key: 'navTeam' },
  { page: 'activity', path: '/activity', icon: 'pulse', key: 'navActivity' },
  { page: 'notifications', path: '/notifications', icon: 'bell', key: 'navNotifications' },
  { page: 'settings', path: '/settings', icon: 'gear', key: 'navSettings' },
];

export default function Shell({ page, badge, children }: Props) {
  const { t, lang } = useI18n();
  const isAdmin = Boolean(useWs()?.isAdmin);
  const active = page === 'board' || page === 'boards' ? 'home' : page;
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('navCollapsed') === '1';
    } catch {
      return false;
    }
  });
  // Scrolling a list (or a page) down hides the big header, so more tasks fit.
  const mainRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const compactRef = useRef(false);
  compactRef.current = compact;
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const last = new WeakMap<EventTarget, number>();
    let lockUntil = 0;
    const set = (v: boolean) => {
      if (v === compactRef.current) return;
      compactRef.current = v;
      lockUntil = performance.now() + 450; // let the layout settle, no flicker
      setCompact(v);
    };
    const onScroll = (e: Event) => {
      const t = e.target as HTMLElement;
      if (!t || typeof t.scrollTop !== 'number') return;
      const prev = last.get(t) ?? 0;
      const top = t.scrollTop;
      if (top === prev) return; // horizontal scrolling: ignore
      last.set(t, top);
      if (performance.now() < lockUntil) return;
      // only hide the header for content that is clearly longer than the screen
      if (top > 40 && top > prev && t.scrollHeight - t.clientHeight > 160) set(true);
      else if (top < 4) set(false);
    };
    el.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => el.removeEventListener('scroll', onScroll, { capture: true });
  }, []);
  useEffect(() => setCompact(false), [page]);
  const toggle = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem('navCollapsed', c ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !c;
    });
  return (
    <div
      className={'shell' + (collapsed ? ' nav-collapsed' : '') + (compact ? ' compact' : '')}
      style={{ ['--sea' as string]: `url(${brand.background})` }}
    >
      <div className="sky" aria-hidden />
      <header className="brand-band">
        <div className="band-rail" aria-hidden />
        <img className="band-plate" src={plate} alt="" aria-hidden />
        <h1 className="sr-only">
          {brand.title[lang]} - {t.slogan}
        </h1>
      </header>
      <nav className="sidebar" aria-label="main">
        <button
          className="nav-toggle"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t.navOpen : t.navCollapse}
          title={collapsed ? t.navOpen : t.navCollapse}
        >
          <Icon name="chevron" size={20} stroke={2.5} />
        </button>
        {NAV.filter((n) => n.page !== 'activity' || isAdmin).map((n) => (
          <button
            key={n.page}
            className={'nav-item' + (active === n.page ? ' on' : '')}
            onClick={() => go(n.path)}
            title={collapsed ? t[n.key] : undefined}
          >
            <span className="nav-icon">
              <Icon name={n.icon} size={22} />
              {n.page === 'notifications' && badge > 0 && <span className="nav-badge">{badge > 99 ? '99+' : badge}</span>}
            </span>
            <span className="nav-label">{t[n.key]}</span>
          </button>
        ))}
        <img className="side-anchor" src={anchor} alt="" aria-hidden />
      </nav>
      <div className="main" ref={mainRef}>
        {children}
      </div>
      <UndoToast />
    </div>
  );
}
