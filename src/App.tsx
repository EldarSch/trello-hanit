import { useAuth } from './auth';
import { isConfigured } from './firebase';
import { useI18n } from './i18n';
import { useRoute } from './router';
import Login from './pages/Login';
import Boards from './pages/Boards';
import BoardPage from './pages/BoardPage';
import TopBar from './components/TopBar';

export default function App() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const { boardId, cardId } = useRoute();

  if (!isConfigured) return <div className="center-msg">{t.notConfigured}</div>;
  if (loading) return <div className="center-msg">{t.loading}</div>;
  if (!user) return <Login />;

  return (
    <div className="app">
      <TopBar />
      {boardId ? <BoardPage key={boardId} boardId={boardId} openCardId={cardId} /> : <Boards />}
    </div>
  );
}
