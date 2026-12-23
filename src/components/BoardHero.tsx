import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { setMainBoard, useMainBoard, useWs } from '../hooks';
import { go } from '../router';
import { brand } from '../brand';
import type { Board } from '../types';
import Icon from './Icon';
import { attachSeascape } from '../scene/seascape';
import { maybePlayBoardOpening } from '../scene/openingPolicy';

/**
 * The board's banner: the moving sea and ship, the unit's name, the board name (tap to switch
 * boards), the main-board star and the shortcuts (archive, overview, settings, share).
 */
export default function BoardHero({
  board,
  copied,
  onShare,
  onSettings,
}: {
  board: Board;
  copied: boolean;
  onShare: () => void;
  onArchive?: () => void;
  onSettings: () => void;
}) {
  const { t, lang } = useI18n();
  const { boards } = useWs();
  const main = useMainBoard(boards);
  const [open, setOpen] = useState(false);
  const isMain = main?.id === board.id;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    attachSeascape(ref.current, true);
    // the opening (storm, then the ship sails into this banner): first entry of the day
    const h = window.setTimeout(maybePlayBoardOpening, 60);
    return () => {
      clearTimeout(h);
      attachSeascape(null);
    };
  }, []);
  return (
    <section className="hero" ref={ref}>
      <span className="eyebrow">{brand.squadron[lang]}</span>
      <div className="row">
        <h1>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <span className="board-name" dir="auto">
              {board.title}
            </span>
            <Icon name="down" size={22} />
          </button>
        </h1>
        <button
          type="button"
          className={'square star' + (isMain ? ' active' : '')}
          onClick={() => setMainBoard(board.id)}
          aria-label={isMain ? t.isMainBoard : t.setMain}
          title={isMain ? t.isMainBoard : t.setMain}
        >
          <Icon name="star" />
        </button>
      </div>
      <div className="row board-shortcuts">
        <button type="button" className="square" onClick={() => go(`/archive/${board.id}`)} aria-label={t.viewArchive} title={t.viewArchive}>
          <Icon name="archive" />
        </button>
        <button type="button" className="square" onClick={() => go('/overview')} aria-label={t.overview} title={t.overview}>
          <Icon name="stats" />
        </button>
        <button type="button" className="square mobile" onClick={onSettings} aria-label={t.boardSettings} title={t.boardSettings}>
          <Icon name="boardPeople" />
        </button>
        <button type="button" className="share" onClick={onShare} aria-label={t.share} title={t.share}>
          <Icon name="share" size={17} />
          <span className="desktop">{copied ? t.linkCopied : t.share}</span>
        </button>
      </div>
      {open && (
        <>
          <div className="backdrop-clear" onClick={() => setOpen(false)} />
          <div className="popover switcher-menu">
            {(boards ?? []).map((b) => (
              <button
                type="button"
                key={b.id}
                className={'entry' + (b.id === board.id ? ' select' : '')}
                onClick={() => {
                  setOpen(false);
                  go(`/b/${b.id}`);
                }}
              >
                <span className="board-dot" style={{ background: b.color }} />
                <span className="grow" dir="auto">
                  {b.title}
                </span>
                {main?.id === b.id && <Icon name="star" size={16} className="star-on" />}
              </button>
            ))}
            <button
              type="button"
              className="entry"
              onClick={() => {
                setOpen(false);
                go('/boards');
              }}
            >
              <Icon name="lists" size={18} /> <span className="grow">{t.allBoards}</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
}
