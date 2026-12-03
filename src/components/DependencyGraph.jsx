import { ArrowRight } from 'lucide-react';

export default function DependencyGraph({
  resolvedModules = [],
  autoAdded = [],
  dependencyReasons = {},
  dependencyEdges = [],
}) {
  const autoSet = new Set(autoAdded);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs text-[#8A93AD] mb-3">
          Topological initialization order (dependencies load before dependents):
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {resolvedModules.map((modKey, index) => {
            const isAuto = autoSet.has(modKey);
            return (
              <div key={modKey} className="flex items-center gap-2">
                <div
                  className={`px-3 py-2 rounded-lg border text-xs font-mono ${
                    isAuto
                      ? 'border-[#14B8A6]/60 bg-[#14B8A6]/10 text-[#14B8A6]'
                      : 'border-[#6366F1]/60 bg-[#6366F1]/10 text-[#E5E9F5]'
                  }`}
                >
                  <span className="text-[#8A93AD] mr-1.5">{index + 1}.</span>
                  <span className="font-semibold">{modKey}</span>
                  {isAuto && (
                    <span className="block text-[11px] text-[#14B8A6]/90 mt-0.5">
                      {(dependencyReasons[modKey] || []).join(' · ')}
                    </span>
                  )}
                </div>
                {index < resolvedModules.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-[#8A93AD] shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {dependencyEdges.length > 0 && (
        <div className="border-t border-[#27304A] pt-4">
          <p className="text-xs text-[#8A93AD] mb-2">Resolved dependency links:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {dependencyEdges.map((edge) => (
              <div
                key={`${edge.from}-${edge.to}`}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#27304A] bg-[#0B1020] text-xs font-mono text-[#E5E9F5]"
              >
                <span className="text-[#6366F1]">{edge.from}</span>
                <span className="text-[#8A93AD]">requires</span>
                <span className="text-[#14B8A6]">{edge.to}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
