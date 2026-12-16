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
  // First sign-in: pick your name before anything else
  if (ws.me && !ws.me.nameChosen && ws.me.uid === ws.user?.uid) return <ChooseName users={ws.users} />;

  let content;
  if (page === 'board' && boardId) content = <BoardPage key={boardId} boardId={boardId} openCardId={cardId} />;
  else if (page === 'my') content = <MyTasks />;
  else if (page === 'team') content = <Team />;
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
