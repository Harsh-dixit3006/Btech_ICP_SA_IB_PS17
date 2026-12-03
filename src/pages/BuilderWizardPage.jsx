import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Box,
  Check,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  Heart,
  LayoutDashboard,
  Loader2,
  Package,
  Save,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  Tag,
} from 'lucide-react';
import DependencyGraph from '../components/DependencyGraph.jsx';
import FileTreePreview from '../components/FileTreePreview.jsx';
import { useWizard } from '../context/WizardContext.jsx';
import { api, extractApiError } from '../services/api.js';

const ICON_MAP = {
  ShieldCheck,
  Package,
  ShoppingCart,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Star,
  Tag,
  Heart,
  Search,
  Box,
};

const STEPS = [
  { id: 1, label: 'Store Basics' },
  { id: 2, label: 'Module Selection' },
  { id: 3, label: 'Module Options' },
  { id: 4, label: 'Review' },
  { id: 5, label: 'Generate' },
];

const THEME_SWATCHES = ['#6366F1', '#14B8A6', '#F59E0B', '#EC4899', '#3B82F6', '#10B981'];

const GENERATION_STAGES = [
  'Validating configuration',
  'Resolving dependencies',
  'Rendering templates',
  'Creating project files',
  'Generating README and environment file',
  'Creating ZIP',
  'Ready to download',
];

export default function BuilderWizardPage() {
  const { draft, setDraft, resolutionData, setResolutionData } = useWizard();

  const [step, setStep] = useState(1);
  const [catalogue, setCatalogue] = useState([]);
  const [loadingModules, setLoadingModules] = useState(true);
  const [dependencyWarning, setDependencyWarning] = useState('');
  const [autoAddedReasons, setAutoAddedReasons] = useState({});

  const [resolving, setResolving] = useState(false);
  const [savingBuild, setSavingBuild] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [generating, setGenerating] = useState(false);
  const [activeStageIdx, setActiveStageIdx] = useState(-1);
  const [genResult, setGenResult] = useState(null);

  useEffect(() => {
    api
      .get('/modules')
      .then((res) => setCatalogue(res.data?.data?.modules || []))
      .catch(() => setCatalogue([]))
      .finally(() => setLoadingModules(false));
  }, []);

  const catalogueMap = useMemo(() => {
    const map = new Map();
    for (const mod of catalogue) {
      map.set(mod.key, mod);
    }
    return map;
  }, [catalogue]);

  // Compute client-side auto-dependency reasons synchronously for immediate UI feedback
  const computeReasons = useCallback(
    (selectedKeys) => {
      const reasons = {};
      const selectedSet = new Set(selectedKeys);
      for (const key of selectedKeys) {
        const mod = catalogueMap.get(key);
        if (!mod) continue;
        const queue = [...(mod.dependsOn || [])];
        const visited = new Set();
        while (queue.length > 0) {
          const dep = queue.shift();
          if (visited.has(dep)) continue;
          visited.add(dep);
          if (selectedSet.has(dep)) {
            if (!reasons[dep]) reasons[dep] = [];
            reasons[dep].push(mod.name);
          }
          const depMod = catalogueMap.get(dep);
          if (depMod?.dependsOn) {
            queue.push(...depMod.dependsOn);
          }
        }
      }
      return reasons;
    },
    [catalogueMap]
  );

  useEffect(() => {
    setAutoAddedReasons(computeReasons(draft.selectedModules));
  }, [draft.selectedModules, computeReasons]);

  function handleToggleModule(modKey) {
    setDependencyWarning('');
    setErrorMessage('');
    const currentSet = new Set(draft.selectedModules);

    if (currentSet.has(modKey)) {
      // Check if any OTHER currently selected module depends on modKey
      const blockers = [];
      for (const otherKey of currentSet) {
        if (otherKey === modKey) continue;
        const otherMod = catalogueMap.get(otherKey);
        if (otherMod?.dependsOn?.includes(modKey)) {
          blockers.push(otherMod.name);
        }
      }
      if (blockers.length > 0) {
        const targetMod = catalogueMap.get(modKey);
        setDependencyWarning(
          `Cannot disable "${targetMod?.name || modKey}" while required by: ${blockers.join(', ')}. Disable dependent modules first.`
        );
        return;
      }
      currentSet.delete(modKey);
      setDraft((prev) => ({
        ...prev,
        selectedModules: Array.from(currentSet),
      }));
    } else {
      // Auto-add modKey and all transitive dependencies
      const toAdd = new Set([modKey]);
      const queue = [modKey];
      while (queue.length > 0) {
        const k = queue.shift();
        const mod = catalogueMap.get(k);
        for (const dep of mod?.dependsOn || []) {
          if (!toAdd.has(dep)) {
            toAdd.add(dep);
            queue.push(dep);
          }
        }
      }
      for (const k of toAdd) {
        currentSet.add(k);
      }
      setDraft((prev) => ({
        ...prev,
        selectedModules: Array.from(currentSet),
      }));
    }
  }

  function updateStoreField(field, value) {
    setDraft((prev) => ({
      ...prev,
      store: {
        ...prev.store,
        [field]: value,
      },
    }));
  }

  function updateModuleOption(modKey, optKey, value) {
    setDraft((prev) => ({
      ...prev,
      options: {
        ...prev.options,
        [modKey]: {
          ...(prev.options[modKey] || {}),
          [optKey]: value,
        },
      },
    }));
  }

  const runServerResolution = useCallback(async () => {
    setResolving(true);
    setErrorMessage('');
    try {
      const res = await api.post('/builds/resolve-preview', {
        store: draft.store,
        modules: draft.selectedModules,
        options: draft.options,
      });
      setResolutionData(res.data.data);
      return true;
    } catch (err) {
      setErrorMessage(extractApiError(err, 'Configuration validation failed'));
      return false;
    } finally {
      setResolving(false);
    }
  }, [draft, setResolutionData]);

  async function goToStep(nextStep) {
    setErrorMessage('');
    if (nextStep >= 4) {
      const ok = await runServerResolution();
      if (!ok) return;
    }
    setStep(nextStep);
  }

  async function handleSaveBuild() {
    setSavingBuild(true);
    setSaveMessage('');
    setErrorMessage('');
    try {
      const payload = {
        name: draft.buildName.trim() || `${draft.store.name} Build`,
        store: draft.store,
        modules: draft.selectedModules,
        options: draft.options,
      };
      if (draft.buildId) {
        const res = await api.patch(`/builds/${draft.buildId}`, payload);
        setDraft((prev) => ({ ...prev, buildId: res.data.data.build._id }));
        setSaveMessage('Saved changes to existing build.');
      } else {
        const res = await api.post('/builds', payload);
        setDraft((prev) => ({ ...prev, buildId: res.data.data.build._id }));
        setSaveMessage('Build saved to your dashboard.');
      }
    } catch (err) {
      setErrorMessage(extractApiError(err, 'Failed to save build'));
    } finally {
      setSavingBuild(false);
    }
  }

  async function triggerBlobDownload(token, fileName) {
    const zipRes = await api.get(`/download/${token}`, { responseType: 'blob' });
    const blobUrl = URL.createObjectURL(zipRes.data);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
  }

  async function handleGenerateAndDownload() {
    setGenerating(true);
    setErrorMessage('');
    setGenResult(null);

    try {
      for (let i = 0; i < 5; i += 1) {
        setActiveStageIdx(i);
        await new Promise((r) => setTimeout(r, 120));
      }

      const res = await api.post('/generate', {
        buildId: draft.buildId || undefined,
        store: draft.store,
        modules: draft.selectedModules,
        options: draft.options,
      });

      setActiveStageIdx(5);
      await new Promise((r) => setTimeout(r, 120));

      const data = res.data.data;
      setGenResult(data);
      setActiveStageIdx(6);

      await triggerBlobDownload(data.downloadToken, data.fileName);
    } catch (err) {
      setActiveStageIdx(-1);
      setErrorMessage(extractApiError(err, 'Project generation failed'));
    } finally {
      setGenerating(false);
    }
  }

  const resolvedModuleKeys = resolutionData?.resolution?.resolvedModules || draft.selectedModules;

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      {/* Header & Stepper */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#27304A] pb-6">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#E5E9F5]">Store Builder Wizard</h1>
          <p className="text-sm text-[#8A93AD] mt-1">
            Configure your MERN storefront, resolve module dependencies, and export a runnable ZIP.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={savingBuild}
            onClick={handleSaveBuild}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#27304A] bg-[#151B2E] text-xs font-medium text-[#E5E9F5] hover:border-[#6366F1] disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingBuild ? 'Saving...' : draft.buildId ? 'Update Build' : 'Save Build'}</span>
          </button>
        </div>
      </div>

      {/* Stepper Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {STEPS.map((s) => {
          const isCurrent = step === s.id;
          const isCompleted = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => goToStep(s.id)}
              className={`px-3 py-2.5 rounded-lg border text-left transition-colors ${
                isCurrent
                  ? 'border-[#6366F1] bg-[#6366F1]/15 text-[#E5E9F5]'
                  : isCompleted
                    ? 'border-[#14B8A6]/40 bg-[#151B2E] text-[#14B8A6]'
                    : 'border-[#27304A] bg-[#151B2E] text-[#8A93AD] hover:text-[#E5E9F5]'
              }`}
            >
              <span className="block text-[11px] font-mono">0{s.id}</span>
              <span className="block text-xs font-semibold truncate">{s.label}</span>
            </button>
          );
        })}
      </div>

      {saveMessage && (
        <div className="rounded-lg border border-[#14B8A6]/40 bg-[#14B8A6]/10 px-4 py-3 text-sm text-[#14B8A6]">
          {saveMessage}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {errorMessage}
        </div>
      )}

      {/* STEP 1: STORE BASICS */}
      {step === 1 && (
        <section className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 sm:p-8 space-y-6">
          <h2 className="text-xl font-semibold text-[#E5E9F5]">Step 1. Store Basics</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-medium text-[#8A93AD] mb-1.5">
                Build Profile Name
              </label>
              <input
                type="text"
                value={draft.buildName}
                onChange={(e) => setDraft((prev) => ({ ...prev, buildName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1020] border border-[#27304A] text-sm text-[#E5E9F5] focus:outline-none focus:border-[#6366F1]"
                placeholder="Production Flagship Store"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8A93AD] mb-1.5">Store Name</label>
              <input
                type="text"
                required
                value={draft.store.name}
                onChange={(e) => updateStoreField('name', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1020] border border-[#27304A] text-sm text-[#E5E9F5] focus:outline-none focus:border-[#6366F1]"
                placeholder="Nordic Hardware"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8A93AD] mb-1.5">Currency</label>
              <div className="grid grid-cols-3 gap-2">
                {['USD', 'INR', 'EUR'].map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => updateStoreField('currency', curr)}
                    className={`py-2.5 rounded-lg border text-sm font-mono font-medium transition-colors ${
                      draft.store.currency === curr
                        ? 'border-[#6366F1] bg-[#6366F1]/20 text-white'
                        : 'border-[#27304A] bg-[#0B1020] text-[#8A93AD] hover:text-[#E5E9F5]'
                    }`}
                  >
                    {curr}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8A93AD] mb-1.5">
                Store Theme Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={draft.store.theme}
                  onChange={(e) => updateStoreField('theme', e.target.value)}
                  className="w-11 h-10 rounded-lg bg-[#0B1020] border border-[#27304A] cursor-pointer"
                />
                <input
                  type="text"
                  value={draft.store.theme}
                  onChange={(e) => updateStoreField('theme', e.target.value)}
                  className="w-28 px-3 py-2 rounded-lg bg-[#0B1020] border border-[#27304A] font-mono text-xs text-[#E5E9F5]"
                />
                <div className="flex items-center gap-1.5">
                  {THEME_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateStoreField('theme', hex)}
                      className="w-6 h-6 rounded border border-[#27304A]"
                      style={{ backgroundColor: hex }}
                      aria-label={`Select color ${hex}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#8A93AD] mb-1.5">
                Optional Logo URL (http:// or https://)
              </label>
              <input
                type="url"
                value={draft.store.logoUrl}
                onChange={(e) => updateStoreField('logoUrl', e.target.value)}
                placeholder="https://example.com/logo.png"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1020] border border-[#27304A] text-sm text-[#E5E9F5] focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#8A93AD] mb-1.5">
                Store Description
              </label>
              <textarea
                rows={3}
                value={draft.store.description}
                onChange={(e) => updateStoreField('description', e.target.value)}
                placeholder="Short description used on your generated storefront hero and README."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1020] border border-[#27304A] text-sm text-[#E5E9F5] focus:outline-none focus:border-[#6366F1]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => goToStep(2)}
              className="px-6 py-2.5 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6]"
            >
              Continue to Modules
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: MODULE SELECTION */}
      {step === 2 && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#E5E9F5]">Step 2. Module Selection</h2>
              <p className="text-xs text-[#8A93AD] mt-1">
                Selecting a module automatically enables all prerequisite dependencies.
              </p>
            </div>
            <span className="text-xs font-mono text-[#14B8A6] tabular-nums">
              {draft.selectedModules.length} active modules
            </span>
          </div>

          {dependencyWarning && (
            <div className="rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-4 py-3 flex items-start gap-3 text-sm text-[#F59E0B]">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{dependencyWarning}</span>
            </div>
          )}

          {loadingModules ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-36 rounded-xl border border-[#27304A] bg-[#151B2E] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {catalogue.map((mod) => {
                const isSelected = draft.selectedModules.includes(mod.key);
                const requiredBy = autoAddedReasons[mod.key] || [];
                const Icon = ICON_MAP[mod.icon] || Box;
                const optionCount = Object.keys(mod.options || {}).length;

                return (
                  <div
                    key={mod.key}
                    className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isSelected
                        ? 'border-[#6366F1] bg-[#151B2E]'
                        : 'border-[#27304A] bg-[#151B2E]/70'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'border-[#6366F1] bg-[#6366F1]/15 text-[#6366F1]'
                                : 'border-[#27304A] bg-[#0B1020] text-[#8A93AD]'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-[#E5E9F5]">{mod.name}</h3>
                            <p className="text-xs font-mono text-[#8A93AD]">
                              {mod.category} · {optionCount} options
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleModule(mod.key)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'bg-[#6366F1] text-white'
                              : 'border border-[#27304A] bg-[#0B1020] text-[#8A93AD] hover:text-[#E5E9F5]'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Enable'}
                        </button>
                      </div>

                      <p className="text-xs text-[#8A93AD] leading-relaxed">{mod.description}</p>
                    </div>

                    <div className="pt-3 border-t border-[#27304A] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[#8A93AD]">
                        {mod.dependsOn?.length
                          ? `Depends on: ${mod.dependsOn.join(', ')}`
                          : 'No dependencies'}
                      </span>
                      {isSelected && requiredBy.length > 0 && (
                        <span className="font-mono text-[#14B8A6]">
                          Required by {requiredBy.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="px-5 py-2.5 rounded-lg border border-[#27304A] bg-[#151B2E] text-sm font-medium text-[#E5E9F5]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => goToStep(3)}
              className="px-6 py-2.5 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6]"
            >
              Configure Options
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: MODULE OPTIONS */}
      {step === 3 && (
        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-[#E5E9F5]">Step 3. Module Options</h2>
            <p className="text-xs text-[#8A93AD] mt-1">
              Customize schema fields, auth strategy, payment simulation mode, and store behavior.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {draft.selectedModules.map((modKey) => {
              const mod = catalogueMap.get(modKey);
              const optDefs = mod?.options || {};
              const entries = Object.entries(optDefs);
              if (entries.length === 0) return null;

              return (
                <div
                  key={modKey}
                  className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-4"
                >
                  <div className="border-b border-[#27304A] pb-3">
                    <h3 className="text-base font-semibold text-[#E5E9F5]">{mod.name}</h3>
                    <p className="text-xs font-mono text-[#8A93AD]">{mod.key}</p>
                  </div>

                  <div className="space-y-4">
                    {entries.map(([optKey, def]) => {
                      const currentVal =
                        draft.options?.[modKey]?.[optKey] !== undefined
                          ? draft.options[modKey][optKey]
                          : def.default;

                      if (def.type === 'boolean') {
                        return (
                          <label
                            key={optKey}
                            className="flex items-center justify-between gap-4 cursor-pointer"
                          >
                            <span className="text-sm text-[#E5E9F5]">{def.label}</span>
                            <input
                              type="checkbox"
                              checked={Boolean(currentVal)}
                              onChange={(e) => updateModuleOption(modKey, optKey, e.target.checked)}
                              className="w-4 h-4 accent-[#6366F1]"
                            />
                          </label>
                        );
                      }

                      if (def.type === 'select') {
                        return (
                          <div key={optKey} className="space-y-1.5">
                            <label className="block text-xs text-[#8A93AD]">{def.label}</label>
                            <select
                              value={currentVal}
                              onChange={(e) => updateModuleOption(modKey, optKey, e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-[#27304A] text-sm text-[#E5E9F5]"
                            >
                              {def.choices.map((ch) => (
                                <option key={ch} value={ch}>
                                  {ch}
                                </option>
                              ))}
                            </select>
                            {modKey === 'payments' && optKey === 'provider' && (
                              <p className="text-[11px] text-[#F59E0B]">
                                Test/mock mode never processes real charges unless live keys are
                                configured by you.
                              </p>
                            )}
                          </div>
                        );
                      }

                      if (def.type === 'number') {
                        return (
                          <div key={optKey} className="space-y-1.5">
                            <label className="block text-xs text-[#8A93AD]">{def.label}</label>
                            <input
                              type="number"
                              min={1}
                              max={200}
                              value={Number(currentVal)}
                              onChange={(e) =>
                                updateModuleOption(modKey, optKey, Number(e.target.value))
                              }
                              className="w-full px-3 py-2 rounded-lg bg-[#0B1020] border border-[#27304A] text-sm font-mono text-[#E5E9F5]"
                            />
                          </div>
                        );
                      }

                      if (def.type === 'multiselect') {
                        const activeArr = Array.isArray(currentVal) ? currentVal : def.default;
                        return (
                          <div key={optKey} className="space-y-2">
                            <label className="block text-xs text-[#8A93AD]">{def.label}</label>
                            <div className="flex flex-wrap gap-2">
                              {def.choices.map((ch) => {
                                const active = activeArr.includes(ch);
                                return (
                                  <button
                                    key={ch}
                                    type="button"
                                    onClick={() => {
                                      const nextArr = active
                                        ? activeArr.filter((v) => v !== ch)
                                        : [...activeArr, ch];
                                      if (nextArr.length > 0) {
                                        updateModuleOption(modKey, optKey, nextArr);
                                      }
                                    }}
                                    className={`px-2.5 py-1 rounded border text-xs font-mono ${
                                      active
                                        ? 'border-[#6366F1] bg-[#6366F1]/20 text-white'
                                        : 'border-[#27304A] bg-[#0B1020] text-[#8A93AD]'
                                    }`}
                                  >
                                    {ch}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }

                      return null;
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => goToStep(2)}
              className="px-5 py-2.5 rounded-lg border border-[#27304A] bg-[#151B2E] text-sm font-medium text-[#E5E9F5]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => goToStep(4)}
              className="px-6 py-2.5 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6]"
            >
              Review Architecture
            </button>
          </div>
        </section>
      )}

      {/* STEP 4: REVIEW */}
      {step === 4 && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#E5E9F5]">Step 4. Architecture Review</h2>
              <p className="text-xs text-[#8A93AD] mt-1">
                Verified by Zod schema validation and topological dependency resolution.
              </p>
            </div>
            <Link
              to="/build/review"
              className="text-xs font-medium text-[#6366F1] hover:underline whitespace-nowrap"
            >
              Open Full Review View
            </Link>
          </div>

          {resolving ? (
            <div className="h-64 rounded-xl border border-[#27304A] bg-[#151B2E] animate-pulse" />
          ) : (
            <div className="space-y-6">
              {/* Store summary + validation */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-3">
                  <p className="text-xs font-mono text-[#8A93AD]">Store Summary</p>
                  <h3 className="text-lg font-semibold text-[#E5E9F5]">{draft.store.name}</h3>
                  <p className="text-xs text-[#8A93AD]">{draft.store.description}</p>
                  <div className="pt-2 border-t border-[#27304A] text-xs font-mono space-y-1">
                    <p>Currency: {draft.store.currency}</p>
                    <p>Theme: {draft.store.theme}</p>
                  </div>
                </div>

                <div className="lg:col-span-2 rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-mono text-[#8A93AD]">Module Dependency Map</p>
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#14B8A6]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Validation Passed
                    </span>
                  </div>
                  <DependencyGraph
                    resolvedModules={resolvedModuleKeys}
                    autoAdded={resolutionData?.resolution?.autoAdded || []}
                    dependencyReasons={resolutionData?.resolution?.dependencyReasons || {}}
                    dependencyEdges={resolutionData?.resolution?.dependencyEdges || []}
                  />
                </div>
              </div>

              {/* File Tree + Env Keys */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-[#E5E9F5]">
                    Generated Project Structure
                  </h3>
                  <FileTreePreview
                    files={resolutionData?.resolution?.fileTree || []}
                    rootLabel={draft.store.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
                  />
                </div>

                <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-[#E5E9F5]">
                    Required Environment Variables (.env.example)
                  </h3>
                  <pre className="rounded-xl border border-[#27304A] bg-[#0B1020] p-4 text-xs font-mono text-[#E5E9F5] overflow-x-auto max-h-96">
                    {resolutionData?.envPreview || ''}
                  </pre>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => goToStep(3)}
              className="px-5 py-2.5 rounded-lg border border-[#27304A] bg-[#151B2E] text-sm font-medium text-[#E5E9F5]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => goToStep(5)}
              className="px-6 py-2.5 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6]"
            >
              Proceed to Generate
            </button>
          </div>
        </section>
      )}

      {/* STEP 5: GENERATE & DOWNLOAD */}
      {step === 5 && (
        <section className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 sm:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[#27304A] pb-6">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-[#E5E9F5]">
                Step 5. Generate & Download MERN Store
              </h2>
              <p className="text-sm text-[#8A93AD]">
                Renders EJS templates, formats source files with Prettier, and packages a ZIP
                archive.
              </p>
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateAndDownload}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Archive...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Generate & Download ZIP</span>
                </>
              )}
            </button>
          </div>

          {/* Pipeline Stages */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {GENERATION_STAGES.map((stageLabel, idx) => {
              const completed = activeStageIdx > idx || (activeStageIdx === 6 && idx === 6);
              const active = generating && activeStageIdx === idx;
              return (
                <div
                  key={stageLabel}
                  className={`rounded-lg border p-3.5 flex items-center gap-3 text-xs ${
                    completed
                      ? 'border-[#14B8A6]/60 bg-[#14B8A6]/10 text-[#14B8A6]'
                      : active
                        ? 'border-[#6366F1] bg-[#6366F1]/15 text-[#E5E9F5]'
                        : 'border-[#27304A] bg-[#0B1020] text-[#8A93AD]'
                  }`}
                >
                  {completed ? (
                    <Check className="w-4 h-4 shrink-0" />
                  ) : active ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-current flex items-center justify-center text-[10px] font-mono shrink-0">
                      {idx + 1}
                    </span>
                  )}
                  <span className="font-medium">{stageLabel}</span>
                </div>
              );
            })}
          </div>

          {genResult && (
            <div className="rounded-xl border border-[#14B8A6]/50 bg-[#0B1020] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#14B8A6]">
                  Archive Ready: {genResult.fileName}
                </p>
                <p className="text-xs font-mono text-[#8A93AD] tabular-nums">
                  {genResult.fileCount} files · {(genResult.sizeBytes / 1024).toFixed(1)} KB ·
                  Modules: {genResult.resolvedModules.join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerBlobDownload(genResult.downloadToken, genResult.fileName)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#14B8A6] text-xs font-semibold text-[#0B1020] hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Download ZIP Again</span>
              </button>
            </div>
          )}

          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => goToStep(4)}
              className="px-5 py-2.5 rounded-lg border border-[#27304A] bg-[#0B1020] text-sm font-medium text-[#E5E9F5]"
            >
              Back to Review
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
