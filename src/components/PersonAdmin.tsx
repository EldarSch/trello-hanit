import { brand } from '../brand';
import { useI18n } from '../i18n';
import { isDoneList, useWs } from '../hooks';
import { removeMember, setAdmin, setUserDepartment } from '../data';
import { ask } from '../dialogs';
import { goBack } from '../router';
import Avatar from './Avatar';
import { useState } from 'react';
import RenameSheet from './RenameSheet';

/** A teammate's card on their tasks page; admins also get the admin switch and "remove from team". */
export default function PersonAdmin({ uid }: { uid: string }) {
  const { t } = useI18n();
  const { users, team, isAdmin, user, boards, cards, lists } = useWs();
  const [renaming, setRenaming] = useState(false);
  const p = users[uid];
  if (!p) return null;
  const open = cards.filter((c) => c.memberIds?.includes(uid) && !c.completed && !isDoneList(lists[c.listId]?.title)).length;
  return (
    <section className="panel person-panel">
      <div className="person">
        <Avatar user={p} uid={uid} size={46} />
        <span className="who">
          <span className="literal">
            {p.displayName}
            {team.admins.includes(uid) && <span className="admin-tag">{t.admin}</span>}
          </span>
          <small>
            {open} {t.openTasks}
          </small>
        </span>
      </div>
      {isAdmin && (
        <div className="person-admin">
          {brand.features.departments && (
            <select
              className="dept-filter"
              value={p.departmentId ?? ''}
              onChange={(e) => setUserDepartment(uid, e.target.value || null)}
              aria-label={t.department}
            >
              <option value="">{t.noDepartment}</option>
              {team.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          {!p.placeholder && (
            <label className="row">
              <input
                type="checkbox"
                checked={team.admins.includes(uid)}
                disabled={uid === user?.uid}
                onChange={(e) => setAdmin(uid, e.target.checked)}
              />
              {t.admin}
            </label>
          )}
          <button type="button" className="sub" onClick={() => setRenaming(true)}>
            {t.renameMember}
          </button>
          {uid !== user?.uid && (
            <button
              type="button"
              className="sub danger"
              onClick={() => {
                if (!ask(t.confirmRemoveMember.replace('{name}', p.displayName))) return;
                removeMember(uid, p.displayName, (boards ?? []).map((b) => b.id));
                goBack();
              }}
            >
              {t.removeMember}
            </button>
          )}
        </div>
      )}
      {renaming && <RenameSheet uid={uid} name={p.displayName} onClose={() => setRenaming(false)} />}
    </section>
  );
}
