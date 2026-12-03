import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-16">
        <div className="h-32 rounded-xl border border-[#27304A] bg-[#151B2E] animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && user.role !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
