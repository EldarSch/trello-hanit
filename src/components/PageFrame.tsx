import type { ReactNode } from 'react';
import { brand } from '../brand';
import { useI18n } from '../i18n';
import { goBack } from '../router';
import Icon, { type IconName } from './Icon';

/** The design's inner-page layout: ship name, page title, actions, then the page itself. */
export default function PageFrame({
  name,
  title,
  back,
  actions,
  children,
}: {
  name: string;
  title: ReactNode;
  back?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { t, lang } = useI18n();
  return (
    <div className={'scene ' + name}>
      <div className="page">
        <div className="page-wrap">
          <div className="mast">
            <div className="row heading-row">
              {back && (
                <button type="button" className="square glass back" onClick={goBack} aria-label={t.back} title={t.back}>
                  <Icon name="back" />
                </button>
              )}
              <div className="route-name">{brand.ship[lang]}</div>
            </div>
            <div className="row page-title">
              <h1>{title}</h1>
              {actions}
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export const BadgeIcon = ({ icon, tone = 'aqua' }: { icon: IconName; tone?: string }) => (
  <span className={'badge-icon ' + tone}>
    <Icon name={icon} size={21} />
  </span>
);

export const Empty = ({ icon, title, desc }: { icon: IconName; title: string; desc?: string }) => (
  <div className="empty">
    <BadgeIcon icon={icon} />
    <strong>{title}</strong>
    {desc && <p>{desc}</p>}
  </div>
);

export function Tabs<T extends string>({
  value,
  onChange,
  items,
  className = '',
}: {
  value: T;
  onChange: (v: T) => void;
  items: [T, ReactNode][];
  className?: string;
}) {
  return (
    <div className={'tabs ' + className}>
      {items.map(([id, text]) => (
        <button type="button" key={id} aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export const Num = ({ n }: { n: number }) => <span className="num">{n}</span>;

export function LocalSearch({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="local-search">
      <Icon name="search" />
      <input type="search" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder={label} />
    </label>
  );
}

/** A row in a settings-style list (icon, text, optional info, arrow). */
export function Option({
  icon,
  text,
  info,
  danger,
  onClick,
}: {
  icon: IconName;
  text: ReactNode;
  info?: ReactNode;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={'option' + (danger ? ' danger' : '')} onClick={onClick}>
      <Icon name={icon} />
      <span>{text}</span>
      {info !== undefined && info !== '' && <small>{info}</small>}
      <Icon name="left" size={17} />
    </button>
  );
}

export const Group = ({ title, children }: { title: ReactNode; children: ReactNode }) => (
  <section className="group">
    <h2>{title}</h2>
    <div className="panel">{children}</div>
  </section>
);
