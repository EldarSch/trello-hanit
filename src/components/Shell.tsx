import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import emblem from '../assets/v19/hanit-emblem.webp';
import { brand } from '../brand';
import { useI18n } from '../i18n';
import { go, type Page } from '../router';
import Icon, { type IconName } from './Icon';
import Avatar from './Avatar';
import { useWs } from '../hooks';
import UndoToast from './UndoToast';
import SearchSheet from './SearchSheet';
import { syncCrest } from '../scene/crest';

interface Props {
  page: Page;
  badge: number;
  children: ReactNode;
}

type NavKey = 'navHome' | 'navMy' | 'navTeam' | 'navActivity';
const NAV: { page: Page; path: string; icon: IconName; key: NavKey; short: 'tabHome' | 'tabMy' | 'tabTeam' | 'navActivity' }[] = [
  { page: 'home', path: '/', icon: 'board', key: 'navHome', short: 'tabHome' },
  { page: 'my', path: '/my', icon: 'tasks', key: 'navMy', short: 'tabMy' },
  { page: 'team', path: '/team', icon: 'team', key: 'navTeam', short: 'tabTeam' },
  { page: 'activity', path: '/activity', icon: 'pulse', key: 'navActivity', short: 'navActivity' },
];

/**
 * The frame around every screen (the "Hanit-19" design): a header with the emblem, the main
 * tabs and the tools (search, notifications, settings, profile). On phones the tabs move to
 * a bar at the bottom of the screen.
 */
export default function Shell({ page, badge, children }: Props) {
  const { t, lang } = useI18n();
  const ws = useWs();
  const isAdmin = Boolean(ws?.isAdmin);
  const active = page === 'board' || page === 'boards' || page === 'overview' ? 'home' : page;
  const [search, setSearch] = useState(false);
  const nav = NAV.filter((n) => n.page !== 'activity' || isAdmin);

  // Scrolling a list (or a page) down folds the board's banner away, so more tasks fit.
  const mainRef = useRef<HTMLElement>(null);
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
      const tg = e.target as HTMLElement;
      if (!tg || typeof tg.scrollTop !== 'number' || !tg.classList?.contains('deck')) return;
      const prev = last.get(tg) ?? 0;
      const top = tg.scrollTop;
      if (top === prev) return; // horizontal scrolling: ignore
      last.set(tg, top);
      if (performance.now() < lockUntil) return;
      // only fold the banner for lists that are clearly longer than the screen
      if (top > 40 && top > prev && tg.scrollHeight - tg.clientHeight > 160) set(true);
      else if (top < 4) set(false);
    };
    el.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => el.removeEventListener('scroll', onScroll, { capture: true });
  }, []);
  useEffect(() => setCompact(false), [page]);

  // "/" opens the card search on computers (like the design's shortcut)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const tg = e.target as HTMLElement;
      if (tg?.closest('input,textarea,select,[contenteditable="true"]') || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      setSearch(true);
    };
    window.addEventListener('keydown', onKey);
    const open = () => setSearch(true);
    window.addEventListener('hanit-search', open);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('hanit-search', open);
    };
  }, []);

  useLayoutEffect(() => {
    document.body.dataset.page = page === 'home' ? 'board' : page;
    document.documentElement.lang = lang;
  }, [page, lang]);
  useEffect(() => {
    syncCrest();
  });

  return (
    <div className={'app' + (compact ? ' compact' : '')} style={{ ['--tabs' as string]: nav.length }}>
      <header>
        <div className="brand">
          <button className="crest" type="button" onClick={() => go('/')} aria-label={t.backToMain} title={t.backToMain}>
            <span className="header-crest hanit-mark" data-mark="small">
              <img src={emblem} width={54} height={54} alt={t.emblemAlt} />
            </span>
          </button>
          {brand.appName[lang]}
        </div>
        <nav aria-label="main">
          {nav.map((n) => (
            <button key={n.page} type="button" className={active === n.page ? 'on' : ''} onClick={() => go(n.path)}>
              <Icon name={n.icon} size={21} />
              <span className="desktop">{t[n.key]}</span>
              <span className="mobile">{t[n.short]}</span>
            </button>
          ))}
        </nav>
        <div id="tools" className="row">
          <button type="button" className="square mobile" onClick={() => setSearch(true)} aria-label={t.searchCards} title={t.searchCards}>
            <Icon name="search" />
          </button>
          <button
            type="button"
            className={'square bell' + (page === 'notifications' ? ' active' : '')}
            onClick={() => go('/notifications')}
            aria-label={t.navNotifications}
            title={t.navNotifications}
          >
            <Icon name="bell" />
            {badge > 0 && <span className="count">{badge > 99 ? '99+' : badge}</span>}
          </button>
          <button
            type="button"
            className={'square' + (page === 'settings' ? ' active' : '')}
            onClick={() => go('/settings')}
            aria-label={t.navSettings}
            title={t.navSettings}
          >
            <Icon name="gear" />
          </button>
          <i className="divide desktop" />
          <button
            type="button"
            className={'square' + (page === 'profile' ? ' current-user' : '')}
            onClick={() => go('/profile')}
            aria-label={t.myProfile}
            title={t.myProfile}
          >
            <Avatar user={ws?.me ?? { displayName: ws?.myName }} uid={ws?.user?.uid} size={34} />
          </button>
        </div>
      </header>
      <main id="main" ref={mainRef}>
        {children}
      </main>
      {search && <SearchSheet onClose={() => setSearch(false)} />}
      <UndoToast />
    </div>
  );
}
