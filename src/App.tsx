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
import { useRemoved } from './data';

export default function App() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  if (!isConfigured) return <div className="center-msg">{t.notConfigured}</div>;
  if (loading) return <div className="center-msg">{t.loading}</div>;
  if (!user) return <Login />;
  return <SignedIn />;
}

function SignedIn() {
  const ws = useWorkspace();
  const { page, boardId, cardId } = useRoute();
  const main = useMainBoard(ws.boards);
  const removed = useRemoved(Boolean(ws.user)).ids;
  const { logout } = useAuth();
  const { t } = useI18n();
  // An admin took this person out of the team
  if (ws.user && removed.includes(ws.user.uid)) {
    return (
      <div className="center-msg">
        <p>{t.removedFromTeam}</p>
        <button className="btn" onClick={logout}>
          {t.signOut}
        </button>
      </div>
    );
  }
  // First sign-in: pick your name before anything else
  if (ws.me && !ws.me.nameChosen && ws.me.uid === ws.user?.uid) return <ChooseName users={ws.users} />;

  let content;
  if (page === 'board' && boardId) content = <BoardPage key={boardId} boardId={boardId} openCardId={cardId} />;
  else if (page === 'my') content = <MyTasks />;
  else if (page === 'team') content = <Team />;
  else if (page === 'activity' && ws.isAdmin) content = <ActivityPage />;
  else if (page === 'notifications') content = <Notifications />;
  else if (page === 'settings') content = <Settings />;
  else if (page === 'boards' || (ws.boards && !main)) content = <Boards />;
  else if (main) content = <BoardPage key={main.id} boardId={main.id} />;
  else content = null;

  return (
    <WorkspaceCtx.Provider value={ws}>
      <Shell page={page} badge={ws.badge}>
        {content}
      </Shell>
    </WorkspaceCtx.Provider>
  );
}
