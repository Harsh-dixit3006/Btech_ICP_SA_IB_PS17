import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api, extractApiError } from '../services/api.js';

export default function LoginPage() {
  const { user, login, bootstrapAdmin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [canClaimAdmin, setCanClaimAdmin] = useState(false);
  const [adminMode, setAdminMode] = useState(false);
  const [adminName, setAdminName] = useState('');

  useEffect(() => {
    api
      .get('/auth/admin-bootstrap-status')
      .then((res) => setCanClaimAdmin(Boolean(res.data?.data?.canClaimAdmin)))
      .catch(() => setCanClaimAdmin(false));
  }, []);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (adminMode) {
        await bootstrapAdmin(adminName.trim() || 'Platform Admin', email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(extractApiError(err, 'Invalid credentials'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-6 py-16 space-y-6">
      <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#E5E9F5]">
            {adminMode ? 'Initialize First Admin' : 'Sign In to ForgeCart'}
          </h1>
          <p className="text-sm text-[#8A93AD]">
            {adminMode
              ? 'No administrator exists yet. Claim the first admin account securely.'
              : 'Access your saved store configurations and build history.'}
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {adminMode && (
            <div>
              <label className="block text-xs font-medium text-[#8A93AD] mb-1.5">Admin Name</label>
              <input
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Platform Admin"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1020] border border-[#27304A] text-sm text-[#E5E9F5] focus:outline-none focus:border-[#6366F1]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#8A93AD] mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="developer@company.dev"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1020] border border-[#27304A] text-sm text-[#E5E9F5] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8A93AD] mb-1.5">Password</label>
            <input
              type="password"
              required
              minLength={adminMode ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={adminMode ? 'Minimum 8 characters' : 'Enter your password'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1020] border border-[#27304A] text-sm text-[#E5E9F5] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6] transition-colors disabled:opacity-50"
          >
            {submitting
              ? 'Authenticating...'
              : adminMode
                ? 'Initialize Admin Account'
                : 'Sign In'}
          </button>
        </form>

        <p className="text-xs text-[#8A93AD] text-center">
          Do not have an account?{' '}
          <Link to="/signup" className="text-[#E5E9F5] hover:underline">
            Create one
          </Link>
        </p>
      </div>

      {canClaimAdmin && (
        <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs text-[#8A93AD]">
            <Shield className="w-4 h-4 text-[#14B8A6] shrink-0" />
            <span>
              {adminMode
                ? 'Return to standard user login'
                : 'First-run setup: claim initial administrator account'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setError('');
              setAdminMode((prev) => !prev);
            }}
            className="px-3 py-1.5 rounded-lg border border-[#27304A] text-xs font-medium text-[#E5E9F5] hover:border-[#14B8A6] whitespace-nowrap shrink-0"
          >
            {adminMode ? 'User Login' : 'Setup Admin'}
          </button>
        </div>
      )}
    </div>
  );
}
