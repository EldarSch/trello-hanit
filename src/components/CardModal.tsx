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
import { AvatarStack, chipTone } from './CardTile';
import Icon from './Icon';
import { offerUndo } from '../undo';
import { makeRule, repeatNote, type RepeatRate } from '../repeat';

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

  const cardLabels = board.labels.filter((l) => card.labelIds?.includes(l.id));
  const items = (card.checklists || []).flatMap((c) => c.items);
  const saveText = () => {
    if (title.trim() && title !== card.title) save({ title: title.trim() });
    if (desc !== card.description) save({ description: desc });
  };
  const toggleDone = () => {
    save(card.completed ? { completed: false, completedAt: 0 } : { completed: true, completedAt: Date.now() });
    logActivity(card.completed ? 'uncompleted' : 'completed', act());
  };
  const setRepeat = (rate: string) => {
    if (!rate) return save({ repeat: null });
    const due = card.dueDate ?? new Date().setHours(12, 0, 0, 0);
    save({ repeat: makeRule(due, rate as RepeatRate), ...(card.dueDate ? {} : { dueDate: due }) });
  };
  const nextRepeat = card.repeat?.next ? repeatNote(card.repeat.next, lang, t) : '';

  return (
    <Modal onClose={() => { saveText(); onClose(); }} title={t.cardDetails} className="card-sheet">
      {card.coverColor && <div className="modal-cover" style={{ background: card.coverColor }} />}
      <label>
        {t.cardName}
        <input
          value={title}
          maxLength={300}
          placeholder={t.whatToDo}
          dir="auto"
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title !== card.title && save({ title: title.trim() })}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </label>
      <div className="row wrap">
        <label className="field">
          {t.list}
          <select
            value={card.listId}
            onChange={(e) => {
              const to = lists.find((l) => l.id === e.target.value);
              save({ listId: e.target.value, pos: Date.now() });
              logActivity('moved', act(), { fromList: lists.find((l) => l.id === card.listId)?.title, toList: to?.title });
            }}
          >
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t.dueDate}
          <input
            type="datetime-local"
            value={card.dueDate ? toLocalInput(card.dueDate) : ''}
            onChange={(e) => {
              const due = e.target.value ? new Date(e.target.value).getTime() : null;
              save({ dueDate: due, ...(card.repeat && due ? { repeat: makeRule(due, card.repeat.rate) } : {}), ...(!due ? { repeat: null } : {}) });
              logActivity('due', act(), { dueDate: due });
            }}
          />
        </label>
      </div>
      <div className="repeat-row">
        <label>
          <Icon name="recur" size={18} />
          {t.repeat}
          <select value={card.repeat?.rate ?? ''} onChange={(e) => setRepeat(e.target.value)}>
            <option value="">{t.noRepeat}</option>
            {(['daily', 'weekly', 'monthly'] as const).map((r) => (
              <option key={r} value={r}>
                {t.repeatNames[r]}
              </option>
            ))}
          </select>
        </label>
        {nextRepeat && <small id="next-repeat">{nextRepeat}</small>}
      </div>

      <div className="actions">
        <button type="button" className={picker === 'members' ? 'select' : ''} onClick={() => setPicker(picker === 'members' ? null : 'members')}>
          <Icon name="team" />
          <span>{t.members}</span>
        </button>
        <button type="button" className={picker === 'labels' ? 'select' : ''} onClick={() => setPicker(picker === 'labels' ? null : 'labels')}>
          <Icon name="tag" />
          <span>{t.labels}</span>
        </button>
        <button type="button" className={picker === 'cover' ? 'select' : ''} onClick={() => setPicker(picker === 'cover' ? null : 'cover')}>
          <Icon name="color" />
          <span>{t.cover}</span>
        </button>
      </div>

      {picker === 'members' && (
        <div className="picker">
          <input className="picker-search" placeholder={t.searchName} value={who} onChange={(e) => setWho(e.target.value)} autoFocus />
          <div className="entries pick-list">
            {teamList(users)
              .filter((u) => !who.trim() || u.displayName.toLowerCase().includes(who.trim().toLowerCase()))
              .map((u) => (
                <button
                  type="button"
                  key={u.uid}
                  className={'entry' + (card.memberIds?.includes(u.uid) ? ' select' : '')}
                  onClick={() => toggle('memberIds', u.uid)}
                  aria-pressed={!!card.memberIds?.includes(u.uid)}
                >
                  <Avatar user={u} size={28} />
                  <span className="grow">{u.displayName}</span>
                  {card.memberIds?.includes(u.uid) && <Icon name="check" />}
                </button>
              ))}
          </div>
        </div>
      )}
      {picker === 'labels' && (
        <div className="picker">
          <div className="actions">
            {board.labels.map((l) => (
              <button
                type="button"
                key={l.id}
                className={card.labelIds?.includes(l.id) ? 'select' : ''}
                aria-pressed={!!card.labelIds?.includes(l.id)}
                onClick={() => toggle('labelIds', l.id)}
              >
                <span className="chip" style={{ ['--tone' as string]: chipTone(l.color) }}>
                  {l.name || ' '}
                </span>
                {card.labelIds?.includes(l.id) && <Icon name="check" size={16} />}
              </button>
            ))}
          </div>
          {board.labels.length === 0 && <small>{t.noLabelsYet}</small>}
        </div>
      )}
      {picker === 'cover' && (
        <div className="swatches">
          <label style={{ ['--swatch' as string]: 'transparent' }}>
            <input type="radio" name="cover" checked={!card.coverColor} onChange={() => save({ coverColor: null })} aria-label={t.none} />
            <span>
              <Icon name="close" size={16} />
            </span>
          </label>
          {brand.labelColors.map((c) => (
            <label key={c} style={{ ['--swatch' as string]: chipTone(c) }}>
              <input type="radio" name="cover" checked={card.coverColor === chipTone(c) || card.coverColor === c} onChange={() => save({ coverColor: chipTone(c) })} aria-label={c} />
              <span>
                <Icon name="check" size={16} />
              </span>
            </label>
          ))}
        </div>
      )}

      {(card.memberIds?.length > 0 || cardLabels.length > 0 || (brand.features.departments && card.departmentId)) && (
        <div className="row wrap" id="summary">
          <AvatarStack ids={card.memberIds ?? []} users={users} size={30} />
          {cardLabels.map((l) => (
            <span key={l.id} className="chip" style={{ ['--tone' as string]: chipTone(l.color) }}>
              {l.name || ' '}
            </span>
          ))}
          {brand.features.departments && card.departmentId && deptById[card.departmentId] && (
            <span className="chip" style={{ ['--tone' as string]: deptById[card.departmentId].color }}>
              {deptById[card.departmentId].name}
            </span>
          )}
        </div>
      )}
      {brand.features.departments && isAdmin && (
        <div className="actions">
          {team.departments.map((d) => (
            <button
              type="button"
              key={d.id}
              className={card.departmentId === d.id ? 'select' : ''}
              onClick={() => save({ departmentId: card.departmentId === d.id ? null : d.id })}
            >
              {d.name}
            </button>
          ))}
        </div>
      )}

      <label>
        {t.description}
        <textarea
          dir="auto"
          placeholder={t.descriptionPlaceholder}
          value={desc}
          onFocus={() => setEditingDesc(true)}
          onChange={(e) => setDesc(e.target.value)}
          onBlur={() => {
            setEditingDesc(false);
            if (desc !== card.description) save({ description: desc });
          }}
        />
      </label>

      <div className="actions">
        <button type="button" onClick={() => setChecklists((cls) => [...cls, { id: uid(), title: t.checklist, items: [] }])}>
          <Icon name="tasks" />
          <span>{t.newChecklist}</span>
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={upload !== null}>
          <Icon name="clip" />
          <span>{t.attach}</span>
        </button>
        <input ref={fileRef} type="file" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      </div>

      {card.attachments?.length > 0 && (
        <div className="entries" id="files">
          {card.attachments.map((a) => (
            <div key={a.id} className="entry attachment">
              <Icon name="file" />
              <a href={a.url} target="_blank" rel="noreferrer" className="grow">
                {a.name}
                <br />
                <small>
                  {formatDate(a.uploadedAt, lang, true)} · {(a.size / 1024 / 1024).toFixed(1)}MB
                </small>
              </a>
              <button type="button" className="square danger" onClick={() => removeAttachment(board.id, card, a)} aria-label={t.delete}>
                <Icon name="close" />
              </button>
            </div>
          ))}
        </div>
      )}
      {upload !== null && (
        <div className="row progress">
          <span>{t.uploading}</span>
          <div className="bar">
            <i style={{ width: `${upload}%` }} />
          </div>
        </div>
      )}

      {(card.checklists || []).map((cl) => {
        const doneN = cl.items.filter((i) => i.done).length;
        return (
          <div key={cl.id} className="checklist">
            <div className="row check-head">
              <Icon name="tasks" size={18} />
              <strong className="grow" dir="auto">
                {cl.title}
              </strong>
              <span className="num" dir="ltr">
                {doneN}/{cl.items.length}
              </span>
              <button
                type="button"
                className="square danger"
                onClick={() => ask(t.confirmDeleteChecklist) && setChecklists((cls) => cls.filter((c) => c.id !== cl.id))}
                aria-label={t.deleteChecklist}
                title={t.deleteChecklist}
              >
                <Icon name="trash" size={18} />
              </button>
            </div>
            {cl.items.length > 0 && (
              <div className="bar check-bar">
                <i style={{ width: `${(doneN / cl.items.length) * 100}%` }} />
              </div>
            )}
            <div className="entries checkitems">
              {cl.items.map((it) => (
                <label key={it.id} className={'row check-item' + (it.done ? ' done' : '')}>
                  <input
                    type="checkbox"
                    checked={it.done}
                    onChange={(e) =>
                      setChecklists((cls) =>
                        cls.map((c) => (c.id !== cl.id ? c : { ...c, items: c.items.map((i) => (i.id === it.id ? { ...i, done: e.target.checked } : i)) })),
                      )
                    }
                  />
                  <span className="grow" dir="auto">
                    {it.text}
                  </span>
                  <button
                    type="button"
                    className="square"
                    aria-label={t.delete}
                    onClick={(e) => {
                      e.preventDefault();
                      setChecklists((cls) => cls.map((c) => (c.id !== cl.id ? c : { ...c, items: c.items.filter((i) => i.id !== it.id) })));
                    }}
                  >
                    <Icon name="close" />
                  </button>
                </label>
              ))}
            </div>
            <AddItem
              label={t.addItem}
              onAdd={(text) => setChecklists((cls) => cls.map((c) => (c.id !== cl.id ? c : { ...c, items: [...c.items, { id: uid(), text, done: false }] })))}
            />
          </div>
        );
      })}
      {items.length === 0 && (card.checklists || []).length === 0 && null}

      <div className="line" />
      <h3>{t.comments}</h3>
      <div className="entries messages">
        {comments.map((c) => (
          <div key={c.id} className="row message">
            <Avatar user={{ displayName: c.authorName }} uid={c.authorId} size={28} />
            <div className="grow">
              <div className="message-head">
                <b>{c.authorName}</b> <small>{c.createdAt ? formatDate(c.createdAt.toMillis(), lang, true) : t.justNow}</small>
              </div>
              <div className="comment-body" dir="auto">
                {c.text}
              </div>
            </div>
            {c.authorId === user?.uid && (
              <button type="button" className="square" onClick={() => deleteComment(board.id, card.id, c.id)} aria-label={t.delete} title={t.delete}>
                <Icon name="close" size={16} />
              </button>
            )}
          </div>
        ))}
      </div>
      <form
        className="row"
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
        <input value={comment} placeholder={t.writeComment} dir="auto" onChange={(e) => setComment(e.target.value)} />
        <button type="submit" className="square sub" disabled={!comment.trim()} aria-label={t.send} title={t.send}>
          <Icon name="send" />
        </button>
      </form>

      <div className="actions">
        <button
          type="button"
          onClick={() => {
            saveText();
            save({ archived: true, archivedAt: Date.now() });
            logActivity('archived', act());
            offerUndo(t.cardArchived, () => save({ archived: false }));
            onClose();
          }}
        >
          <Icon name="archive" />
          <span>{t.moveToArchive}</span>
        </button>
        <button
          type="button"
          className="danger"
          onClick={() => {
            if (!ask(t.confirmDeleteCard)) return;
            onClose();
            deleteCard(board.id, card);
            logActivity('deleted', act());
          }}
        >
          <Icon name="trash" />
          <span>{t.deleteCard}</span>
        </button>
      </div>
      <div className="foot">
        <button type="button" className={card.completed ? 'select' : 'sub'} onClick={toggleDone}>
          <Icon name={card.completed ? 'undo' : 'check'} />
          <span>{card.completed ? t.markNotDone : t.markDone}</span>
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            saveText();
            onClose();
          }}
        >
          {t.saveAndClose}
        </button>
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
      <button className="square primary" type="submit" disabled={!text.trim()} aria-label={label} title={label}>
        <Icon name="plus" />
      </button>
    </form>
  );
}
