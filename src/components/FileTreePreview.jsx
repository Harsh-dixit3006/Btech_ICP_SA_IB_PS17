import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FileCode2, Folder } from 'lucide-react';

function buildNestedTree(paths) {
  const root = { name: 'root', children: {}, isFile: false };
  for (const filePath of paths) {
    const parts = filePath.split('/');
    let current = root;
    parts.forEach((part, index) => {
      const isLast = index === parts.length - 1;
      if (!current.children[part]) {
        current.children[part] = {
          name: part,
          path: parts.slice(0, index + 1).join('/'),
          children: {},
          isFile: isLast,
        };
      }
      current = current.children[part];
    });
  }
  return root;
}

function TreeNode({ node, depth = 0 }) {
  const [expanded, setExpanded] = useState(depth < 2);
  const childEntries = Object.values(node.children).sort((a, b) => {
    if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  if (node.isFile) {
    return (
      <div
        className="flex items-center gap-2 py-1 text-xs font-mono text-[#E5E9F5] hover:bg-[#1E2640] rounded px-2"
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
      >
        <FileCode2 className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
        <span className="truncate">{node.name}</span>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center gap-1.5 py-1 text-xs font-mono text-[#8A93AD] hover:text-[#E5E9F5] hover:bg-[#1E2640] rounded px-2 text-left"
        style={{ paddingLeft: `${depth * 14 + 4}px` }}
      >
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        )}
        <Folder className="w-3.5 h-3.5 text-[#6366F1] shrink-0" />
        <span className="font-medium">{node.name}/</span>
      </button>
      {expanded && childEntries.map((child) => <TreeNode key={child.path} node={child} depth={depth + 1} />)}
    </div>
  );
}

export default function FileTreePreview({ files = [], rootLabel = 'generated-store' }) {
  const tree = useMemo(() => buildNestedTree(files), [files]);
  const topEntries = Object.values(tree.children).sort((a, b) => {
    if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="rounded-xl border border-[#27304A] bg-[#0B1020] p-4">
      <div className="flex items-center justify-between border-b border-[#27304A] pb-2.5 mb-3">
        <span className="text-xs font-mono text-[#E5E9F5] font-medium">{rootLabel}/</span>
        <span className="text-xs font-mono text-[#8A93AD] tabular-nums">{files.length} files</span>
      </div>
      <div className="max-h-96 overflow-y-auto pr-1 space-y-0.5">
        {topEntries.map((entry) => (
          <TreeNode key={entry.path} node={entry} depth={0} />
        ))}
      </div>
    </div>
  );
}
