import { useState, type ReactNode } from 'react';
import { brand } from '../brand';
import { useI18n } from '../i18n';
import { go, type Page } from '../router';
import Icon, { type IconName } from './Icon';

interface Props {
  page: Page;
  badge: number;
  children: ReactNode;
}

const NAV: { page: Page; path: string; icon: IconName; key: 'navHome' | 'navMy' | 'navTeam' | 'navNotifications' | 'navSettings' }[] = [
  { page: 'home', path: '/', icon: 'grid', key: 'navHome' },
  { page: 'my', path: '/my', icon: 'user', key: 'navMy' },
  { page: 'team', path: '/team', icon: 'users', key: 'navTeam' },
  { page: 'notifications', path: '/notifications', icon: 'bell', key: 'navNotifications' },
  { page: 'settings', path: '/settings', icon: 'gear', key: 'navSettings' },
];

export default function Shell({ page, badge, children }: Props) {
  const { t, lang } = useI18n();
  const active = page === 'board' || page === 'boards' ? 'home' : page;
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('navCollapsed') === '1';
    } catch {
      return false;
    }
  });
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
    <div className={'shell' + (collapsed ? ' nav-collapsed' : '')} style={{ ['--sea' as string]: `url(${brand.background})` }}>
      <div className="sky" aria-hidden />
      <nav className="sidebar" aria-label="main">
        <div className="side-brand">
          <img src={brand.logo} alt="" />
        </div>
        <button
          className="nav-toggle"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t.navOpen : t.navCollapse}
          title={collapsed ? t.navOpen : t.navCollapse}
        >
          <Icon name="chevron" size={20} stroke={2.5} />
        </button>
        {NAV.map((n) => (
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
        <div className="side-anchor" aria-hidden>
          <Icon name="anchor" size={64} stroke={1.6} />
        </div>
      </nav>
      <div className="main">
        <header className="brand-band">
          <div className="band-steel start" aria-hidden />
          <div className="band-center">
            <img className="band-shield" src={brand.logo} alt={brand.appName[lang]} />
            <div className="band-text">
              <h1 className="band-title">{brand.title[lang]}</h1>
              <div className="band-slogan">{t.slogan}</div>
            </div>
          </div>
          <div className="band-steel end" aria-hidden />
        </header>
        {children}
      </div>
    </div>
  );
}
