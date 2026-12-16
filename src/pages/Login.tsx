import { useState } from 'react';
import { useAuth } from '../auth';
import { brand } from '../brand';
import { useI18n } from '../i18n';

export default function Login() {
  const { signIn } = useAuth();
  const { t, lang, toggle } = useI18n();
  const [err, setErr] = useState('');
  return (
    <div className="shell" style={{ ['--sea' as string]: `url(${brand.background})`, ['--side-w' as string]: '0px' }}>
      <div className="sky" aria-hidden />
      <div className="login">
        <button className="glass-btn lang-corner" onClick={toggle}>
          {t.language}
        </button>
        <div className="login-card">
          <img src={brand.logo} alt="" className="login-logo" />
          <h1 className="band-title">{brand.title[lang]}</h1>
          <div className="band-slogan">{t.slogan}</div>
          <button className="btn google" onClick={() => signIn().catch((e) => setErr(String(e?.message || e)))}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            {t.signInGoogle}
          </button>
          {err && <p className="error">{err}</p>}
        </div>
      </div>
    </div>
  );
}
