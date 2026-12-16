import { useState } from 'react';
import { useAuth } from '../auth';
import { brand } from '../brand';
import { useI18n } from '../i18n';
import { go } from '../router';
import Avatar from './Avatar';

export default function TopBar() {
  const { user, logout } = useAuth();
  const { t, lang, toggle } = useI18n();
  const [menu, setMenu] = useState(false);
  return (
    <header className="topbar">
      <button className="brand" onClick={() => go('/')}>
        <img src={brand.logo} alt="" />
        <span>{brand.appName[lang]}</span>
      </button>
      <div className="spacer" />
      <button className="btn ghost light" onClick={toggle}>
        {t.language}
      </button>
      <div className="menu-wrap">
        <button className="avatar-btn" onClick={() => setMenu((m) => !m)} aria-label="account">
          <Avatar user={user ? { displayName: user.displayName ?? '', photoURL: user.photoURL } : null} size={32} />
        </button>
        {menu && (
          <>
            <div className="backdrop-clear" onClick={() => setMenu(false)} />
            <div className="popover end">
              <div className="popover-title">{user?.displayName}</div>
              <div className="muted small">{user?.email}</div>
              <button className="btn block" onClick={logout}>
                {t.signOut}
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
