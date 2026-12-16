import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth';
import { brand } from '../brand';
import { logActivity } from '../activity';
import {
  addComment,
  deleteCard,
  deleteComment,
  MAX_UPLOAD_MB,
  removeAttachment,
  sendNotification,
  toggleCardArray,
  uid,
  updateCard,
  uploadAttachment,
  useComments,
} from '../data';
import { formatDate, useI18n } from '../i18n';
import type { AppUser, Board, Card, Checklist, List } from '../types';
import Avatar from './Avatar';
import { useWs } from '../hooks';
import { teamList } from '../team';
import Modal from './Modal';
import { ask, notify } from '../dialogs';
import { dueState } from './CardTile';

interface Props {
  card: Card;
  board: Board;
  lists: List[];
  users: Record<string, AppUser>;
  onClose: () => void;
}

const toLocalInput = (ms: number) => {
  const d = new Date(ms);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function CardModal({ card, board, lists, users, onClose }: Props) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { myName, team, isAdmin, deptById } = useWs();
  const [who, setWho] = useState('');
  const comments = useComments(board.id, card.id);
  const save = (data: Partial<Card>) => updateCard(board.id, card.id, data);
  const act = () => ({ boardId: board.id, id: card.id, title: card.title });

  const [title, setTitle] = useState(card.title);
  const [desc, setDesc] = useState(card.description);
  const [editingDesc, setEditingDesc] = useState(false);
  const [comment, setComment] = useState('');
  const [picker, setPicker] = useState<null | 'labels' | 'members' | 'cover'>(null);
  const [upload, setUpload] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setTitle(card.title), [card.title]);
  useEffect(() => {
    if (!editingDesc) setDesc(card.description);
  }, [card.description, editingDesc]);

  const notifyBase = () => ({
    boardId: board.id,
    cardId: card.id,
    cardTitle: card.title,
    boardTitle: board.title,
    fromName: myName,
  });
  const toggle = (field: 'labelIds' | 'memberIds', id: string) => {
    const on = !card[field]?.includes(id);
    toggleCardArray(board.id, card.id, field, id, on);
    if (field === 'memberIds') logActivity(on ? 'assigned' : 'unassigned', act(), { targetName: users[id]?.displayName });
    if (field === 'memberIds' && on && id !== user?.uid && !users[id]?.placeholder) sendNotification(id, { ...notifyBase(), type: 'assigned' });
  };

  const setChecklists = (fn: (cls: Checklist[]) => Checklist[]) => save({ checklists: fn(card.checklists || []) });

  const onFiles = async (files: FileList | null) => {
    if (!files || !user) return;
    for (const f of Array.from(files)) {
      if (f.size > MAX_UPLOAD_MB * 1024 * 1024) {
        notify(`${f.name}: > ${MAX_UPLOAD_MB}MB`);
        continue;
      }
      setUpload(0);
      try {
        await uploadAttachment(board.id, card, f, user.uid, setUpload);
      } catch (e) {
        notify(String(e));
      }
    }
    setUpload(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const list = lists.find((l) => l.id === card.listId);
  const cardLabels = board.labels.filter((l) => card.labelIds?.includes(l.id));
  const due = dueState(card);

  return (
    <Modal onClose={onClose} wide>
      {card.coverColor && <div className="modal-cover" style={{ background: card.coverColor }} />}
      <textarea
        className="card-title-input"
        value={title}
        rows={1}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => title.trim() && title !== card.title && save({ title: title.trim() })}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            (e.target as HTMLTextAreaElement).blur();
          }
        }}
      />
      <div className="muted small in-list">
        {t.inList}{' '}
        <select value={card.listId} onChange={(e) => save({ listId: e.target.value, pos: Date.now() })}>
          {lists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title}
            </option>
          ))}
        </select>
        {!list && '—'}
      </div>

      <div className="card-modal-grid">
        <div className="card-main">
          {/* quick facts */}
          <div className="facts">
            <div className="fact">
              <div className="fact-label">{t.members}</div>
              <div className="row wrap">
                {card.memberIds?.map((id) => <Avatar key={id} user={users[id]} size={30} />)}
                <button className="icon-btn round" onClick={() => setPicker(picker === 'members' ? null : 'members')}>
                  +
                </button>
              </div>
            </div>
            <div className="fact">
              <div className="fact-label">{t.labels}</div>
              <div className="row wrap">
                {cardLabels.map((l) => (
                  <span key={l.id} className="label-pill" style={{ background: l.color }}>
                    {l.name || ' '}
                  </span>
                ))}
                <button className="icon-btn round" onClick={() => setPicker(picker === 'labels' ? null : 'labels')}>
                  +
                </button>
              </div>
            </div>
            {brand.features.departments && (
            <div className="fact">
              <div className="fact-label">{t.department}</div>
              <div className="row wrap">
                {isAdmin ? (
                  <>
                    {team.departments.map((d) => (
                      <button
                        key={d.id}
                        className={'dept-pick' + (card.departmentId === d.id ? ' on' : '')}
                        style={{ ['--dept' as string]: d.color }}
                        onClick={() => save({ departmentId: card.departmentId === d.id ? null : d.id })}
                      >
                        {d.name}
                      </button>
                    ))}
                  </>
                ) : card.departmentId && deptById[card.departmentId] ? (
                  <span className="label-pill" style={{ background: deptById[card.departmentId].color }}>
                    {deptById[card.departmentId].name}
                  </span>
                ) : (
                  <span className="muted small">{t.noDepartment}</span>
                )}
              </div>
            </div>
            )}
            <div className="fact">
              <div className="fact-label">{t.dueDate}</div>
              <div className="row">
                {card.dueDate && (
                  <input
                    type="checkbox"
                    checked={card.dueComplete}
                    onChange={(e) => save({ dueComplete: e.target.checked })}
                  />
                )}
                <input
                  type="datetime-local"
                  value={card.dueDate ? toLocalInput(card.dueDate) : ''}
                  onChange={(e) => {
                    const due = e.target.value ? new Date(e.target.value).getTime() : null;
                    save({ dueDate: due });
                    logActivity('due', act(), { dueDate: due });
                  }}
                />
                {card.dueDate && due !== 'normal' && (
                  <span className={`badge due-${due}`}>
                    {due === 'done' ? t.done : due === 'overdue' ? t.overdue : t.dueSoon}
                  </span>
                )}
              </div>
            </div>
          </div>

          {picker === 'members' && (
            <div className="picker">
              <input
                className="picker-search"
                placeholder={t.searchName}
                value={who}
                onChange={(e) => setWho(e.target.value)}
                autoFocus
              />
              {teamList(users)
                .filter((u) => !who.trim() || u.displayName.toLowerCase().includes(who.trim().toLowerCase()))
                .map((u) => (
                  <button
                    key={u.uid}
                    className={'picker-row' + (card.memberIds?.includes(u.uid) ? ' on' : '')}
                    onClick={() => toggle('memberIds', u.uid)}
                  >
                    <Avatar user={u} size={26} /> <span>{u.displayName}</span>
                    {card.memberIds?.includes(u.uid) && <span className="check">✓</span>}
                  </button>
                ))}
            </div>
          )}
          {picker === 'labels' && (
            <div className="picker">
              {board.labels.map((l) => (
                <button
                  key={l.id}
                  className={'picker-row' + (card.labelIds?.includes(l.id) ? ' on' : '')}
                  onClick={() => toggle('labelIds', l.id)}
                >
                  <span className="label-pill grow" style={{ background: l.color }}>
                    {l.name || ' '}
                  </span>
                  {card.labelIds?.includes(l.id) && <span className="check">✓</span>}
                </button>
              ))}
              <div className="muted small">{t.boardSettings} ⚙</div>
            </div>
          )}

          {/* description */}
          <h4>{t.description}</h4>
          {editingDesc ? (
            <div>
              <textarea
                autoFocus
                className="desc-input"
                rows={5}
                value={desc}
                placeholder={t.descriptionPlaceholder}
                onChange={(e) => setDesc(e.target.value)}
              />
              <div className="row">
                <button
                  className="btn primary"
                  onClick={() => {
                    save({ description: desc });
                    setEditingDesc(false);
                  }}
                >
                  {t.save}
                </button>
                <button
                  className="btn ghost"
                  onClick={() => {
                    setDesc(card.description);
                    setEditingDesc(false);
                  }}
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          ) : (
            <div dir="auto" className={'desc' + (card.description ? '' : ' empty')} onClick={() => setEditingDesc(true)}>
              {card.description || t.descriptionPlaceholder}
            </div>
          )}

          {/* checklists */}
          {(card.checklists || []).map((cl) => {
            const done = cl.items.filter((i) => i.done).length;
            const pct = cl.items.length ? Math.round((done / cl.items.length) * 100) : 0;
            return (
              <div key={cl.id} className="checklist">
                <div className="row">
                  <h4 className="grow">☑ {cl.title}</h4>
                  <button
                    className="btn ghost small"
                    onClick={() => setChecklists((cls) => cls.filter((c) => c.id !== cl.id))}
                  >
                    {t.delete}
                  </button>
                </div>
                <div className="progress">
                  <span>{pct}%</span>
                  <div className="bar">
                    <div style={{ width: `${pct}%` }} className={pct === 100 ? 'full' : ''} />
                  </div>
                </div>
                {cl.items.map((it) => (
                  <label key={it.id} className={'check-item' + (it.done ? ' done' : '')}>
                    <input
                      type="checkbox"
                      checked={it.done}
                      onChange={(e) =>
                        setChecklists((cls) =>
                          cls.map((c) =>
                            c.id !== cl.id
                              ? c
                              : { ...c, items: c.items.map((i) => (i.id === it.id ? { ...i, done: e.target.checked } : i)) },
                          ),
                        )
                      }
                    />
                    <span className="grow">{it.text}</span>
                    <button
                      className="icon-btn small"
                      onClick={(e) => {
                        e.preventDefault();
                        setChecklists((cls) =>
                          cls.map((c) => (c.id !== cl.id ? c : { ...c, items: c.items.filter((i) => i.id !== it.id) })),
                        );
                      }}
                    >
                      ✕
                    </button>
                  </label>
                ))}
                <AddItem
                  label={t.addItem}
                  onAdd={(text) =>
                    setChecklists((cls) =>
                      cls.map((c) => (c.id !== cl.id ? c : { ...c, items: [...c.items, { id: uid(), text, done: false }] })),
                    )
                  }
                />
              </div>
            );
          })}

          {/* attachments */}
          {card.attachments?.length > 0 && (
            <>
              <h4>📎 {t.attachments}</h4>
              <div className="attachments">
                {card.attachments.map((a) => (
                  <div key={a.id} className="attachment">
                    <a href={a.url} target="_blank" rel="noreferrer" className="att-thumb">
                      {a.contentType.startsWith('image/') ? <img src={a.url} alt={a.name} /> : <span>{a.name.split('.').pop()?.toUpperCase()}</span>}
                    </a>
                    <div className="att-info">
                      <a href={a.url} target="_blank" rel="noreferrer" className="att-name">
                        {a.name}
                      </a>
                      <div className="muted small">
                        {formatDate(a.uploadedAt, lang, true)} · {(a.size / 1024 / 1024).toFixed(1)}MB
                      </div>
                      <div className="row">
                        <button className="link-btn" onClick={() => removeAttachment(board.id, card, a)}>
                          {t.delete}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {upload !== null && (
            <div className="progress">
              <span>{t.uploading}</span>
              <div className="bar">
                <div style={{ width: `${upload}%` }} />
              </div>
            </div>
          )}

          {/* comments */}
          <h4>💬 {t.comments}</h4>
          <form
            className="comment-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!comment.trim() || !user) return;
              addComment(board.id, card.id, comment.trim(), { ...user, displayName: myName });
              logActivity('commented', act(), { text: comment.trim().slice(0, 140) });
              (card.memberIds ?? [])
                .filter((id) => id !== user.uid)
                .forEach((id) => sendNotification(id, { ...notifyBase(), type: 'comment', text: comment.trim().slice(0, 140) }));
              setComment('');
            }}
          >
            <Avatar user={{ displayName: myName, photoURL: user?.photoURL }} size={30} />
            <textarea rows={2} value={comment} placeholder={t.writeComment} onChange={(e) => setComment(e.target.value)} />
            <button className="btn primary" type="submit" disabled={!comment.trim()}>
              {t.send}
            </button>
          </form>
          <div className="comments">
            {comments.map((c) => (
              <div key={c.id} className="comment">
                <Avatar user={{ displayName: c.authorName, photoURL: c.authorPhoto }} size={30} />
                <div className="grow">
                  <div className="comment-head">
                    <b>{c.authorName}</b>{' '}
                    <span className="muted small">{c.createdAt ? formatDate(c.createdAt.toMillis(), lang, true) : t.justNow}</span>
                  </div>
                  <div className="comment-body" dir="auto">{c.text}</div>
                  {c.authorId === user?.uid && (
                    <button className="link-btn" onClick={() => deleteComment(board.id, card.id, c.id)}>
                      {t.delete}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* actions sidebar (bottom on phones) */}
        <aside className="card-actions">
          <button className="btn" onClick={() => setPicker(picker === 'members' ? null : 'members')}>
            👤 {t.members}
          </button>
          <button className="btn" onClick={() => setPicker(picker === 'labels' ? null : 'labels')}>
            🏷 {t.labels}
          </button>
          <button
            className="btn"
            onClick={() => setChecklists((cls) => [...cls, { id: uid(), title: t.checklist, items: [] }])}
          >
            ☑ {t.newChecklist}
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()} disabled={upload !== null}>
            📎 {t.attach}
          </button>
          <input ref={fileRef} type="file" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          <button className="btn" onClick={() => setPicker(picker === 'cover' ? null : 'cover')}>
            🎨 {t.cover}
          </button>
          {picker === 'cover' && (
            <div className="swatches">
              <button className="swatch none" onClick={() => save({ coverColor: null })} aria-label={t.none}>
                ∅
              </button>
              {brand.labelColors.map((c) => (
                <button key={c} className="swatch" style={{ background: c }} onClick={() => save({ coverColor: c })} aria-label={c} />
              ))}
            </div>
          )}
          <hr />
          <button
            className={'btn' + (card.completed ? ' done-on' : '')}
            onClick={() => {
              save(card.completed ? { completed: false, completedAt: 0 } : { completed: true, completedAt: Date.now() });
              logActivity(card.completed ? 'uncompleted' : 'completed', act());
            }}
          >
            {card.completed ? '↺ ' + t.markNotDone : '✓ ' + t.markDone}
          </button>
          <button
            className="btn"
            onClick={() => {
              save({ archived: true, archivedAt: Date.now() });
              logActivity('archived', act());
              onClose();
            }}
          >
            🗄 {t.archive}
          </button>
          <button
            className="btn danger"
            onClick={() => {
              if (!ask(t.confirmDeleteCard)) return;
              onClose();
              deleteCard(board.id, card);
              logActivity('deleted', act());
            }}
          >
            🗑 {t.deleteCard}
          </button>
        </aside>
      </div>
    </Modal>
  );
}

function AddItem({ label, onAdd }: { label: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <form
      className="row add-item"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onAdd(text.trim());
        setText('');
      }}
    >
      <input value={text} placeholder={label} onChange={(e) => setText(e.target.value)} />
      <button className="btn" type="submit" disabled={!text.trim()}>
        +
      </button>
    </form>
  );
}
