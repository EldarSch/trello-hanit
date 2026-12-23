import { useState } from 'react';
import { useAuth } from '../auth';
import { brand } from '../brand';
import { addBoardMember, deleteBoard, removeBoardMember, uid, updateBoard } from '../data';
import { useI18n } from '../i18n';
import { go } from '../router';
import type { AppUser, Board, Label } from '../types';
import Avatar from './Avatar';
import Modal from './Modal';
import { ask } from '../dialogs';

export default function BoardSettings({
  board,
  users,
  onClose,
}: {
  board: Board;
  users: Record<string, AppUser>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [filter, setFilter] = useState('');
  const isOwner = board.ownerId === user?.uid;
  const setLabels = (labels: Label[]) => updateBoard(board.id, { labels });

  const others = Object.values(users)
    .filter((u) => !board.memberIds.includes(u.uid))
    .filter((u) => !filter || `${u.displayName} ${u.email}`.toLowerCase().includes(filter.toLowerCase()));

  return (
    <Modal onClose={onClose} title={t.boardSettings} className="board-settings">

      <h4>{t.boardTitle}</h4>
      <input
        className="full"
        defaultValue={board.title}
        onBlur={(e) => e.target.value.trim() && e.target.value !== board.title && updateBoard(board.id, { title: e.target.value.trim() })}
      />

      <h4>{t.color}</h4>
      <div className="swatches">
        {brand.boardColors.map((c) => (
          <button
            key={c}
            className={'swatch' + (c === board.color ? ' on' : '')}
            style={{ background: c }}
            onClick={() => updateBoard(board.id, { color: c })}
            aria-label={c}
          />
        ))}
      </div>

      <h4>{t.boardMembers}</h4>
      <div className="member-list">
        {board.memberIds.map((id) => (
          <div key={id} className="picker-row static">
            <Avatar user={users[id]} size={28} />
            <span className="grow">
              {users[id]?.displayName ?? id}
              <span className="muted small"> {users[id]?.email}</span>
            </span>
            {id === board.ownerId ? (
              <span className="muted small">{t.owner}</span>
            ) : (
              <button className="link-btn" onClick={() => removeBoardMember(board.id, id)}>
                {t.remove}
              </button>
            )}
          </div>
        ))}
      </div>
      <h4>{t.addMember}</h4>
      <input className="full" placeholder={t.searchTeam} value={filter} onChange={(e) => setFilter(e.target.value)} />
      <div className="member-list">
        {others.length === 0 && <p className="muted small">{t.noOtherUsers}</p>}
        {others.map((u) => (
          <button key={u.uid} className="picker-row" onClick={() => addBoardMember(board.id, u.uid)}>
            <Avatar user={u} size={28} />
            <span className="grow">
              {u.displayName} <span className="muted small">{u.email}</span>
            </span>
            <span>+</span>
          </button>
        ))}
      </div>

      <h4>{t.labels}</h4>
      <div className="label-editor">
        {board.labels.map((l) => (
          <div key={l.id} className="row">
            <select
              value={l.color}
              style={{ background: l.color, color: '#fff' }}
              onChange={(e) => setLabels(board.labels.map((x) => (x.id === l.id ? { ...x, color: e.target.value } : x)))}
            >
              {brand.labelColors.map((c) => (
                <option key={c} value={c} style={{ background: c }}>
                  ■
                </option>
              ))}
            </select>
            <input
              className="grow"
              defaultValue={l.name}
              placeholder={t.labelName}
              onBlur={(e) =>
                e.target.value !== l.name &&
                setLabels(board.labels.map((x) => (x.id === l.id ? { ...x, name: e.target.value } : x)))
              }
            />
            <button className="square" onClick={() => setLabels(board.labels.filter((x) => x.id !== l.id))}>
              ✕
            </button>
          </div>
        ))}
        <button
          className="sub"
          onClick={() =>
            setLabels([
              ...board.labels,
              { id: uid(), name: '', color: brand.labelColors[board.labels.length % brand.labelColors.length] },
            ])
          }
        >
          + {t.newLabel}
        </button>
      </div>

      {isOwner && (
        <>
          <hr />
          <button
            className="sub danger"
            onClick={async () => {
              if (!ask(t.confirmDeleteBoard)) return;
              onClose();
              go('/');
              await deleteBoard(board.id);
            }}
          >
            {t.deleteBoard}
          </button>
        </>
      )}
    </Modal>
  );
}
