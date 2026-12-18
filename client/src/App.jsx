import { Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute, { GuestRoute } from './components/ProtectedRoute';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import GroupPage from './pages/GroupPage';
import SettlePage from './pages/SettlePage';
import { Button, EmptyState } from './components/ui';

function NotFound() {
  return (
    <EmptyState
      icon="🧭"
      title="Page not found"
      message="That link doesn't go anywhere."
      action={
        <Link to="/">
          <Button variant="secondary">Go home</Button>
        </Link>
      }
    />
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="groups/:id" element={<GroupPage />} />
          <Route path="groups/:id/settle" element={<SettlePage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
