import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  const navLinkClass = (path) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
      location.pathname === path
        ? 'text-[#E5E9F5]'
        : 'text-[#8A93AD] hover:text-[#E5E9F5]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#27304A] bg-[#0B1020]/95 backdrop-blur">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <Link
          to="/"
          className="font-semibold text-lg tracking-tight text-[#E5E9F5] whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          ForgeCart
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          <Link to="/" className={navLinkClass('/')}>
            Overview
          </Link>
          <Link to="/dashboard" className={navLinkClass('/dashboard')}>
            Dashboard
          </Link>
          <Link to="/build" className={navLinkClass('/build')}>
            Builder
          </Link>
          <Link to="/build/review" className={navLinkClass('/build/review')}>
            Review
          </Link>
          {user?.role === 'ADMIN' && (
            <Link to="/admin" className={navLinkClass('/admin')}>
              Admin
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-4 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-lg border border-[#27304A] bg-[#151B2E] text-xs font-medium text-[#E5E9F5] hover:border-[#6366F1] transition-colors whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          ) : (
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg bg-[#6366F1] text-xs font-semibold text-white hover:bg-[#5558E6] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
