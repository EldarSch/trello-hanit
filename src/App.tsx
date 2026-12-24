import { useAuth } from './auth';
import { isConfigured } from './firebase';
import { useI18n } from './i18n';
import { useRoute } from './router';
import { useMainBoard, useWorkspace, WorkspaceCtx } from './hooks';
import Login from './pages/Login';
import Boards from './pages/Boards';
import BoardPage from './pages/BoardPage';
import MyTasks from './pages/MyTasks';
import Team from './pages/Team';
import Notifications from './pages/Notifications';
import Settings from './pages/Settings';
import Shell from './components/Shell';
import ChooseName from './pages/ChooseName';
import ActivityPage from './pages/ActivityPage';
import ArchivePage from './pages/ArchivePage';
import OverviewPage from './pages/OverviewPage';
import Welcome from './components/Welcome';
import { brand } from './brand';
import { useRemoved } from './data';
import { useEffect } from 'react';
import { dropCover } from './scene/openingPolicy';

/** On screens without an opening animation, take the start-up cover away at once. */
function NoOpening() {
  useEffect(dropCover, []);
  return null;
}

export default function App() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  if (!isConfigured)
    return (
      <div className="center-msg">
        <NoOpening />
        {t.notConfigured}
      </div>
    );
  if (loading)
    return (
      <div className="boot" aria-label={t.loading}>
        <img src={brand.logo} alt="" />
      </div>
    );
  if (!user) return <Login />;
  return <SignedIn />;
}

function SignedIn() {
  const ws = useWorkspace();
  const { page, boardId, cardId, param } = useRoute();
  const main = useMainBoard(ws.boards);
  const removed = useRemoved(Boolean(ws.user)).ids;
  const { logout } = useAuth();
  const { t } = useI18n();
  // An admin took this person out of the team
  if (ws.user && removed.includes(ws.user.uid)) {
    return (
      <div className="choose-screen">
        <div className="choose-card panel removed-screen">
          <img src={brand.logo} alt="" />
          <NoOpening />
          <p className="choose-hint">{t.removedFromTeam}</p>
          <button type="button" className="primary" onClick={logout}>
            {t.signOut}
          </button>
        </div>
      </div>
    );
  }
  // First sign-in: pick your name before anything else
  if (ws.me && !ws.me.nameChosen && ws.me.uid === ws.user?.uid)
    return (
      <>
        <NoOpening />
        <ChooseName users={ws.users} />
      </>
    );

  let content: JSX.Element | null;
  if (page === 'board' && boardId) content = <BoardPage key={boardId} boardId={boardId} openCardId={cardId} />;
  else if (page === 'my') content = <MyTasks key={param ?? 'me'} uid={param} />;
  else if (page === 'overview') content = <OverviewPage />;
  else if (page === 'archive' && param) content = <ArchivePage key={param} boardId={param} />;
  else if (page === 'profile') content = <Settings tab="profile" />;
  else if (page === 'team') content = <Team />;
  else if (page === 'activity' && ws.isAdmin) content = <ActivityPage />;
  else if (page === 'notifications') content = <Notifications />;
  else if (page === 'settings') content = <Settings tab="settings" />;
  else if (page === 'boards' || (ws.boards && !main)) content = <Boards />;
  else if (main) content = <BoardPage key={main.id} boardId={main.id} />;
  else content = null;
  const onBoard = content?.type === BoardPage && !cardId;

  return (
    <WorkspaceCtx.Provider value={ws}>
      <Shell page={page} badge={ws.badge}>
        {content}
        {content && content.type !== BoardPage && <NoOpening />}
        {onBoard && <Welcome />}
      </Shell>
    </WorkspaceCtx.Provider>
  );
}
