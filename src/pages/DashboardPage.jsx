import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Download, FolderOpen, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useWizard } from '../context/WizardContext.jsx';
import { api, extractApiError } from '../services/api.js';

export default function DashboardPage() {
  const { user } = useAuth();
  const { loadBuildIntoWizard, resetWizard } = useWizard();
  const navigate = useNavigate();

  const [builds, setBuilds] = useState([]);
  const [generations, setGenerations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [buildsRes, gensRes] = await Promise.all([
        api.get('/builds/mine'),
        api.get('/generations/mine'),
      ]);
      setBuilds(buildsRes.data?.data?.builds || []);
      setGenerations(gensRes.data?.data?.generations || []);
    } catch (err) {
      setFeedback({ type: 'error', text: extractApiError(err, 'Failed to load dashboard data') });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleCreateNew() {
    resetWizard();
    navigate('/build');
  }

  function handleOpen(build) {
    loadBuildIntoWizard(build);
    navigate('/build');
  }

  async function handleDuplicate(buildId) {
    setBusyId(buildId);
    setFeedback({ type: '', text: '' });
    try {
      await api.post(`/builds/${buildId}/duplicate`);
      await loadData();
      setFeedback({ type: 'success', text: 'Build configuration duplicated.' });
    } catch (err) {
      setFeedback({ type: 'error', text: extractApiError(err, 'Failed to duplicate build') });
    } finally {
      setBusyId(null);
    }
  }

  async function handleRegenerate(build) {
    setBusyId(build._id);
    setFeedback({ type: '', text: '' });
    try {
      const genRes = await api.post('/generate', {
        buildId: build._id,
        store: build.store,
        modules: build.modules,
        options: build.options || {},
      });
      const { downloadToken, fileName } = genRes.data.data;

      const zipRes = await api.get(`/download/${downloadToken}`, {
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(zipRes.data);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);

      await loadData();
      setFeedback({ type: 'success', text: `Generated and downloaded ${fileName}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: extractApiError(err, 'Regeneration failed') });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(buildId) {
    setBusyId(buildId);
    setFeedback({ type: '', text: '' });
    try {
      await api.delete(`/builds/${buildId}`);
      await loadData();
      setFeedback({ type: 'success', text: 'Saved build removed.' });
    } catch (err) {
      setFeedback({ type: 'error', text: extractApiError(err, 'Failed to delete build') });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#27304A] pb-6">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#E5E9F5]">
            Welcome, {user?.name}
          </h1>
          <p className="text-sm text-[#8A93AD] mt-1">
            Manage your saved e-commerce configurations and generated MERN archives.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateNew}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Store</span>
        </button>
      </div>

      {feedback.text && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'error'
              ? 'border-red-500/40 bg-red-500/10 text-red-300'
              : 'border-[#14B8A6]/40 bg-[#14B8A6]/10 text-[#14B8A6]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Real Database Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
          <p className="text-xs text-[#8A93AD]">Total Saved Builds</p>
          <p className="text-2xl font-mono font-bold text-[#E5E9F5] mt-1 tabular-nums">
            {builds.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
          <p className="text-xs text-[#8A93AD]">Generated Archives</p>
          <p className="text-2xl font-mono font-bold text-[#E5E9F5] mt-1 tabular-nums">
            {generations.filter((g) => g.status === 'SUCCESS').length}
          </p>
        </div>
        <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
          <p className="text-xs text-[#8A93AD]">Latest Generation</p>
          <p className="text-sm font-mono text-[#E5E9F5] mt-2">
            {generations[0]
              ? new Date(generations[0].createdAt).toLocaleDateString()
              : 'None yet'}
          </p>
        </div>
      </div>

      {/* Saved Builds List */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#E5E9F5]">Saved Store Configurations</h2>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-24 rounded-xl border border-[#27304A] bg-[#151B2E] animate-pulse"
              />
            ))}
          </div>
        ) : builds.length === 0 ? (
          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-10 text-center space-y-4">
            <p className="text-sm text-[#8A93AD]">
              You have no saved store builds yet. Create your first store configuration to save and
              generate a MERN codebase.
            </p>
            <button
              type="button"
              onClick={handleCreateNew}
              className="px-5 py-2.5 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6]"
            >
              Start Store Wizard
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {builds.map((build) => (
              <div
                key={build._id}
                className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: build.store?.theme || '#6366F1' }}
                    />
                    <h3 className="text-base font-semibold text-[#E5E9F5]">{build.name}</h3>
                    <span className="text-xs font-mono text-[#8A93AD]">
                      {build.store?.name} · {build.store?.currency}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#8A93AD]">
                    Modules: {(build.modules || []).join(', ')} · Updated{' '}
                    {new Date(build.updatedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpen(build)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27304A] bg-[#0B1020] text-xs font-medium text-[#E5E9F5] hover:border-[#6366F1]"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === build._id}
                    onClick={() => handleDuplicate(build._id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27304A] bg-[#0B1020] text-xs font-medium text-[#E5E9F5] hover:border-[#6366F1] disabled:opacity-50"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === build._id}
                    onClick={() => handleRegenerate(build)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#6366F1] text-xs font-medium text-white hover:bg-[#5558E6] disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{busyId === build._id ? 'Working...' : 'Regenerate ZIP'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === build._id}
                    onClick={() => handleDelete(build._id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27304A] bg-[#0B1020] text-xs font-medium text-red-400 hover:border-red-500/60 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Build Generation History Table */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#E5E9F5]">Build Generation History</h2>
        {generations.length === 0 ? (
          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 text-sm text-[#8A93AD]">
            No ZIP generations recorded yet.
          </div>
        ) : (
          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#27304A] text-[#8A93AD]">
                <tr>
                  <th className="py-3 px-4 font-medium">Store</th>
                  <th className="py-3 px-4 font-medium">Resolved Modules</th>
                  <th className="py-3 px-4 font-medium text-right">Files</th>
                  <th className="py-3 px-4 font-medium text-right">Archive Size</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27304A]">
                {generations.map((gen) => (
                  <tr key={gen._id} className="hover:bg-[#1B233B]">
                    <td className="py-3 px-4 font-medium text-[#E5E9F5]">{gen.storeName}</td>
                    <td className="py-3 px-4 font-mono text-[#8A93AD]">
                      {(gen.resolvedModules || []).join(', ')}
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums text-[#E5E9F5]">
                      {gen.fileCount}
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums text-[#E5E9F5]">
                      {(gen.sizeBytes / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          gen.status === 'SUCCESS' ? 'text-[#14B8A6]' : 'text-[#F59E0B]'
                        }
                      >
                        {gen.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums text-[#8A93AD]">
                      {new Date(gen.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
