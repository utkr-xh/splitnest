import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../src/components/ProtectedRoute';

const auth = { status: 'anonymous' };
vi.mock('../src/context/AuthContext', () => ({ useAuth: () => auth }));

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/login" element={<p>Login page</p>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/groups/:id" element={<p>Secret group</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  it('redirects anonymous users to /login', () => {
    auth.status = 'anonymous';
    renderAt('/groups/123');
    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Secret group')).not.toBeInTheDocument();
  });

  it('renders the page for logged-in users', () => {
    auth.status = 'authenticated';
    renderAt('/groups/123');
    expect(screen.getByText('Secret group')).toBeInTheDocument();
  });
});
