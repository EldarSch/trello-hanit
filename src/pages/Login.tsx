import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth';
import { brand } from '../brand';
import { useI18n } from '../i18n';
import { startLoginWatch } from '../scene/opening';
import { demoRegularEntry, maybePlayLoginOpening, playSignInOpening } from '../scene/openingPolicy';
import { syncCrest } from '../scene/crest';
import { go } from '../router';

const DEMO = import.meta.env.VITE_DEMO === 'true';

/** The design's sign-in screen: calm sea, the emblem, and one button (Google sign-in). */
export default function Login() {
  const { signIn } = useAuth();
  const { t, lang, toggle } = useI18n();
  const [err, setErr] = useState('');
  const watch = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const stop = startLoginWatch(watch.current!);
    let replay: string | null = null;
    try {
      replay = sessionStorage.getItem('hanit-replay-login');
      sessionStorage.removeItem('hanit-replay-login');
    } catch {
      /* ignore */
    }
    if (replay) setTimeout(() => playSignInOpening(replay as 'ship' | 'emblem'), 300);
    else maybePlayLoginOpening();
    syncCrest();
    return () => {
      stop();
    };
  }, []);
  return (
    <div className="login-screen">
      <div className="ocean" aria-hidden>
        <canvas id="watch" ref={watch} />
      </div>
      <button type="button" className="lang-corner" onClick={toggle}>
        {t.language}
      </button>
      <section aria-labelledby="ship-name">
        <div className="identity">
          <span className="login-crest hanit-mark" data-mark="medium">
            <img src={brand.logo} width={96} height={96} alt={t.emblemAlt} />
          </span>
          <p className="squadron">{brand.squadron[lang]}</p>
          <h1 id="ship-name">{brand.ship[lang]}</h1>
          <p className="tagline">{t.tagline}</p>
        </div>
        <div className="action">
          <button type="button" className="signin" onClick={() => signIn().catch((e) => setErr(String(e?.message || e)))}>
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            <span>{t.signInGoogle}</span>
          </button>
          <p id="storage-note">{t.signInNote}</p>
          {err && <p className="login-error">{err}</p>}
          {DEMO && (
            <button type="button" className="link-btn replay-btn" onClick={() => playSignInOpening()}>
              {t.replayOpening}
            </button>
          )}
          {DEMO && (
            <button type="button" className="link-btn replay-btn" onClick={() => (go('/'), demoRegularEntry())}>
              {t.regularEntry}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
