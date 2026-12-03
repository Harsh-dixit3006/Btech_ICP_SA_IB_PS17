import { useCallback, useEffect, useState } from 'react';
import { api, extractApiError } from '../services/api.js';

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [modules, setModules] = useState([]);
  const [users, setUsers] = useState([]);
  const [generations, setGenerations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newMod, setNewMod] = useState({
    key: '',
    name: '',
    description: '',
    dependsOn: '',
    category: 'Custom',
  });

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, modsRes, usersRes, gensRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/modules'),
        api.get('/admin/users'),
        api.get('/admin/generations'),
      ]);
      setStats(statsRes.data.data);
      setModules(modsRes.data.data.modules || []);
      setUsers(usersRes.data.data.users || []);
      setGenerations(gensRes.data.data.generations || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load admin console'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function handleToggleActive(mod) {
    try {
      await api.patch(`/admin/modules/${mod._id}`, { isActive: !mod.isActive });
      await loadAdminData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to update module'));
    }
  }

  async function handleCreateModule(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/admin/modules', {
        key: newMod.key.trim().toLowerCase(),
        name: newMod.name.trim(),
        description: newMod.description.trim(),
        dependsOn: newMod.dependsOn
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
        category: newMod.category.trim() || 'Custom',
      });
      setNewMod({ key: '', name: '', description: '', dependsOn: '', category: 'Custom' });
      await loadAdminData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to create module'));
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-10">
      <div className="border-b border-[#27304A] pb-6">
        <h1 className="text-2xl lg:text-3xl font-bold text-[#E5E9F5]">
          Platform Administration
        </h1>
        <p className="text-sm text-[#8A93AD] mt-1">
          Role-protected console for module catalogue governance, users, and generation telemetry.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-xl border border-[#27304A] bg-[#151B2E] animate-pulse" />
      ) : (
        <>
          {/* Real DB Usage Statistics */}
          {stats && (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
                <p className="text-xs text-[#8A93AD]">Registered Users</p>
                <p className="text-2xl font-mono font-bold text-[#E5E9F5] mt-1 tabular-nums">
                  {stats.totalUsers}
                </p>
              </div>
              <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
                <p className="text-xs text-[#8A93AD]">Saved Builds</p>
                <p className="text-2xl font-mono font-bold text-[#E5E9F5] mt-1 tabular-nums">
                  {stats.totalBuilds}
                </p>
              </div>
              <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
                <p className="text-xs text-[#8A93AD]">Total Generations</p>
                <p className="text-2xl font-mono font-bold text-[#E5E9F5] mt-1 tabular-nums">
                  {stats.totalGenerations}
                </p>
              </div>
              <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
                <p className="text-xs text-[#8A93AD]">Successful ZIPs</p>
                <p className="text-2xl font-mono font-bold text-[#14B8A6] mt-1 tabular-nums">
                  {stats.successfulGenerations}
                </p>
              </div>
              <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
                <p className="text-xs text-[#8A93AD]">Active Modules</p>
                <p className="text-2xl font-mono font-bold text-[#6366F1] mt-1 tabular-nums">
                  {stats.activeModules}
                </p>
              </div>
            </div>
          )}

          {/* Module Catalogue Table */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-[#E5E9F5]">Module Catalogue Management</h2>
            <div className="rounded-xl border border-[#27304A] bg-[#151B2E] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#27304A] text-[#8A93AD]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Key</th>
                    <th className="py-3 px-4 font-medium">Name</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium">Dependencies</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27304A]">
                  {modules.map((mod) => (
                    <tr key={mod._id} className="hover:bg-[#1B233B]">
                      <td className="py-3 px-4 font-mono text-[#E5E9F5]">{mod.key}</td>
                      <td className="py-3 px-4 font-medium text-[#E5E9F5]">{mod.name}</td>
                      <td className="py-3 px-4 text-[#8A93AD]">{mod.category}</td>
                      <td className="py-3 px-4 font-mono text-[#8A93AD]">
                        {mod.dependsOn?.length ? mod.dependsOn.join(', ') : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span className={mod.isActive ? 'text-[#14B8A6]' : 'text-[#F59E0B]'}>
                          {mod.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(mod)}
                          className="px-3 py-1 rounded border border-[#27304A] bg-[#0B1020] text-[#E5E9F5] hover:border-[#6366F1]"
                        >
                          {mod.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add Catalogue Entry */}
            <form
              onSubmit={handleCreateModule}
              className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] text-[#8A93AD] mb-1">Key</label>
                <input
                  required
                  value={newMod.key}
                  onChange={(e) => setNewMod({ ...newMod, key: e.target.value })}
                  placeholder="analytics"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-[#27304A] text-xs font-mono text-[#E5E9F5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8A93AD] mb-1">Display Name</label>
                <input
                  required
                  value={newMod.name}
                  onChange={(e) => setNewMod({ ...newMod, name: e.target.value })}
                  placeholder="Store Analytics"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-[#27304A] text-xs text-[#E5E9F5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8A93AD] mb-1">
                  Depends On (comma-separated)
                </label>
                <input
                  value={newMod.dependsOn}
                  onChange={(e) => setNewMod({ ...newMod, dependsOn: e.target.value })}
                  placeholder="orders, products"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-[#27304A] text-xs font-mono text-[#E5E9F5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8A93AD] mb-1">Description</label>
                <input
                  required
                  value={newMod.description}
                  onChange={(e) => setNewMod({ ...newMod, description: e.target.value })}
                  placeholder="Tracks order metrics"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-[#27304A] text-xs text-[#E5E9F5]"
                />
              </div>
              <button
                type="submit"
                className="py-2 px-4 rounded-lg bg-[#6366F1] text-xs font-semibold text-white hover:bg-[#5558E6]"
              >
                Add Module
              </button>
            </form>
          </section>

          {/* Users & Generation History */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-[#E5E9F5]">Registered Users</h2>
              <div className="rounded-xl border border-[#27304A] bg-[#151B2E] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#27304A] text-[#8A93AD]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Name</th>
                      <th className="py-3 px-4 font-medium">Email</th>
                      <th className="py-3 px-4 font-medium">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#27304A]">
                    {users.map((u) => (
                      <tr key={u._id}>
                        <td className="py-2.5 px-4 text-[#E5E9F5]">{u.name}</td>
                        <td className="py-2.5 px-4 font-mono text-[#8A93AD]">{u.email}</td>
                        <td className="py-2.5 px-4 font-mono text-[#14B8A6]">{u.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-[#E5E9F5]">Recent Generations</h2>
              <div className="rounded-xl border border-[#27304A] bg-[#151B2E] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#27304A] text-[#8A93AD]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Store</th>
                      <th className="py-3 px-4 font-medium">Owner</th>
                      <th className="py-3 px-4 font-medium text-right">Files</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#27304A]">
                    {generations.map((g) => (
                      <tr key={g._id}>
                        <td className="py-2.5 px-4 text-[#E5E9F5]">{g.storeName}</td>
                        <td className="py-2.5 px-4 font-mono text-[#8A93AD]">
                          {g.ownerId?.email || 'User'}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-right tabular-nums text-[#E5E9F5]">
                          {g.fileCount}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className={g.status === 'SUCCESS' ? 'text-[#14B8A6]' : 'text-[#F59E0B]'}>
                            {g.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
