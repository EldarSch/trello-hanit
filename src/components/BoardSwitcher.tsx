import { useState } from 'react';
import { useI18n } from '../i18n';
import { setMainBoard, useMainBoard, useWs } from '../hooks';
import { go } from '../router';
import type { Board } from '../types';
import Icon from './Icon';

/** "☆ Board name ⌄" button with a menu of all boards. */
export default function BoardSwitcher({ board }: { board: Board }) {
  const { t } = useI18n();
  const { boards } = useWs();
  const main = useMainBoard(boards);
  const [open, setOpen] = useState(false);
  const isMain = main?.id === board.id;
  return (
    <div className="menu-wrap">
      <button className="glass-btn switcher" onClick={() => setOpen((o) => !o)}>
        <span
          role="button"
          className={'star' + (isMain ? ' on' : '')}
          title={t.setMain}
          onClick={(e) => {
            e.stopPropagation();
            setMainBoard(board.id);
          }}
        >
          <Icon name="star" size={20} />
        </span>
        <span className="switcher-title" dir="auto">
          {board.title}
        </span>
        <Icon name="chevron" size={18} />
      </button>
      {open && (
        <>
          <div className="backdrop-clear" onClick={() => setOpen(false)} />
          <div className="popover start switcher-menu">
            {(boards ?? []).map((b) => (
              <button
                key={b.id}
                className={'picker-row' + (b.id === board.id ? ' on' : '')}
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
            <hr />
            <button
              className="picker-row"
              onClick={() => {
                setOpen(false);
                go('/boards');
              }}
            >
              <Icon name="board" size={18} /> <span className="grow">{t.allBoards}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
