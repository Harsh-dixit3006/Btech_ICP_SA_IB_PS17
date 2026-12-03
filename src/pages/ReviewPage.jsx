import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download } from 'lucide-react';
import DependencyGraph from '../components/DependencyGraph.jsx';
import FileTreePreview from '../components/FileTreePreview.jsx';
import { useWizard } from '../context/WizardContext.jsx';
import { api, extractApiError } from '../services/api.js';

export default function ReviewPage() {
  const [searchParams] = useSearchParams();
  const buildIdParam = searchParams.get('buildId');
  const { draft, loadBuildIntoWizard } = useWizard();

  const [reviewData, setReviewData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadReview() {
      setLoading(true);
      setError('');
      try {
        if (buildIdParam) {
          const res = await api.post(`/builds/${buildIdParam}/resolve`, {});
          if (active) {
            loadBuildIntoWizard(res.data.data.build);
            setReviewData(res.data.data);
          }
        } else {
          const res = await api.post('/builds/resolve-preview', {
            store: draft.store,
            modules: draft.selectedModules,
            options: draft.options,
          });
          if (active) setReviewData(res.data.data);
        }
      } catch (err) {
        if (active) setError(extractApiError(err, 'Failed to resolve configuration'));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadReview();
    return () => {
      active = false;
    };
  }, [buildIdParam]);

  async function handleGenerateZip() {
    setDownloading(true);
    setError('');
    try {
      const genRes = await api.post('/generate', {
        buildId: draft.buildId || undefined,
        store: draft.store,
        modules: draft.selectedModules,
        options: draft.options,
      });
      const { downloadToken, fileName } = genRes.data.data;
      const zipRes = await api.get(`/download/${downloadToken}`, { responseType: 'blob' });
      const blobUrl = URL.createObjectURL(zipRes.data);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(extractApiError(err, 'Failed to generate ZIP'));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#27304A] pb-6">
        <div>
          <Link
            to="/build"
            className="inline-flex items-center gap-1.5 text-xs text-[#8A93AD] hover:text-[#E5E9F5] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Wizard</span>
          </Link>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#E5E9F5]">
            Project Architecture Review
          </h1>
          <p className="text-sm text-[#8A93AD] mt-1">
            Final blueprint for <span className="text-[#E5E9F5]">{draft.store.name}</span> ({draft.store.currency})
          </p>
        </div>

        <button
          type="button"
          disabled={downloading || loading || Boolean(error)}
          onClick={handleGenerateZip}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6366F1] text-sm font-semibold text-white hover:bg-[#5558E6] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'Generating ZIP...' : 'Generate & Download ZIP'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-72 rounded-xl border border-[#27304A] bg-[#151B2E] animate-pulse" />
      ) : reviewData ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#E5E9F5]">
                Resolved Modules & Dependency Map
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#14B8A6]">
                <CheckCircle2 className="w-4 h-4" />
                Ready for Generation
              </span>
            </div>
            <DependencyGraph
              resolvedModules={reviewData.resolution.resolvedModules}
              autoAdded={reviewData.resolution.autoAdded}
              dependencyReasons={reviewData.resolution.dependencyReasons}
              dependencyEdges={reviewData.resolution.dependencyEdges}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-4">
              <h2 className="text-base font-semibold text-[#E5E9F5]">Project File Tree</h2>
              <FileTreePreview
                files={reviewData.resolution.fileTree}
                rootLabel={draft.store.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
              />
            </div>

            <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-4">
              <h2 className="text-base font-semibold text-[#E5E9F5]">Generated .env.example</h2>
              <pre className="rounded-xl border border-[#27304A] bg-[#0B1020] p-4 text-xs font-mono text-[#E5E9F5] overflow-x-auto max-h-96">
                {reviewData.envPreview}
              </pre>
            </div>
          </div>

          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#E5E9F5]">Generated README.md Preview</h2>
            <pre className="rounded-xl border border-[#27304A] bg-[#0B1020] p-4 text-xs font-mono text-[#8A93AD] overflow-x-auto max-h-96 whitespace-pre-wrap">
              {reviewData.readmePreview}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}
