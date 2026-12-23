import {
  Link2,
  FileText,
  Image as ImageIcon,
  File,
  Download,
  ExternalLink,
  Trash2,
  Folder,
} from "lucide-react";

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function TypeIcon({ type }) {
  if (type === "link") return <Link2 className="w-4 h-4 text-sky-400" />;
  if (type === "image") return <ImageIcon className="w-4 h-4 text-emerald-400" />;
  if (type === "pdf" || type === "document")
    return <FileText className="w-4 h-4 text-amber-400" />;
  return <File className="w-4 h-4 text-slate-400" />;
}

export default function ItemCard({ item, onDownload, onDelete }) {
  return (
    <div className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col justify-between gap-3 transition">
      <div>
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 shrink-0">
              <TypeIcon type={item.type} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-100 truncate">
                {item.title}
              </h3>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <Folder className="w-3 h-3" />
                {item.folder?.name || item.category || "General"}
                {item.sizeBytes ? ` · ${formatBytes(item.sizeBytes)}` : ""}
              </p>
            </div>
          </div>
        </div>

        {Array.isArray(item.summary) && item.summary.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-slate-300 list-disc list-inside">
            {item.summary.map((point, idx) => (
              <li key={idx} className="leading-relaxed">
                {point}
              </li>
            ))}
          </ul>
        )}

        {Array.isArray(item.tags) && item.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
        {item.type === "link" && item.originalUrl ? (
          <a
            href={item.originalUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Link
          </a>
        ) : (
          <button
            onClick={() => onDownload(item)}
            className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
        )}

        <button
          onClick={() => onDelete(item)}
          className="text-xs text-slate-500 hover:text-red-400 flex items-center gap-1 cursor-pointer"
          title="Delete item"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}