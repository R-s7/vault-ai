import { useEffect, useState, useCallback } from "react";
import { Folder, Plus, Search, LogOut, Sparkles } from "lucide-react";
import { api, getToken, setToken } from "./api/client";
import AuthForm from "./components/AuthForm";
import UploadModal from "./components/UploadModal";
import ItemCard from "./components/ItemCard";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [folders, setFolders] = useState([]);
  const [items, setItems] = useState([]);
  const [activeFolder, setActiveFolder] = useState(null);
  const [query, setQuery] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [notice, setNotice] = useState("");

  const loadVault = useCallback(async () => {
    const [folderRes, itemRes] = await Promise.all([
      api.listFolders(),
      api.listItems({ folderId: activeFolder, q: query.trim() || undefined }),
    ]);
    setFolders(folderRes.folders || []);
    setItems(itemRes.items || []);
  }, [activeFolder, query]);

  useEffect(() => {
    if (!getToken()) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setToken(null))
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      loadVault().catch((err) => console.error(err));
    }, 200);
    return () => clearTimeout(timer);
  }, [user, loadVault]);

  function handleLogout() {
    setToken(null);
    setUser(null);
    setFolders([]);
    setItems([]);
    setActiveFolder(null);
  }

  async function handleDelete(item) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    try {
      await api.deleteItem(item._id);
      await loadVault();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleDownload(item) {
    try {
      await api.downloadFile(item);
    } catch (err) {
      alert(err.message);
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center text-sm">
        Loading VaultAI...
      </div>
    );
  }

  if (!user) {
    return <AuthForm onAuth={setUser} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 p-4 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2 px-2 mb-6">
            <div className="p-1.5 rounded-lg bg-indigo-600/20 text-indigo-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="font-semibold tracking-tight">VaultAI</span>
          </div>

          <button
            onClick={() => setShowUpload(true)}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl py-2.5 text-sm font-medium mb-6 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add File or Link
          </button>

          <nav className="space-y-1">
            <button
              onClick={() => setActiveFolder(null)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
                activeFolder === null
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:bg-slate-800/50 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2">
                <Folder className="w-4 h-4" />
                All Items
              </span>
            </button>

            {folders.map((folder) => (
              <button
                key={folder._id}
                onClick={() => setActiveFolder(folder._id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
                  activeFolder === folder._id
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:bg-slate-800/50 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Folder className="w-4 h-4 shrink-0" />
                  <span className="truncate">{folder.name}</span>
                </span>
                <span className="text-xs text-slate-500">{folder.itemCount}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-between px-2">
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="text-slate-400 hover:text-white cursor-pointer"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h1 className="text-xl font-semibold">
              {activeFolder
                ? folders.find((f) => f._id === activeFolder)?.name || "Folder"
                : "All Saved Items"}
            </h1>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, tags, summary..."
                className="w-full rounded-xl bg-slate-900 border border-slate-800 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {notice && (
            <div className="mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm px-4 py-2.5">
              {notice}
            </div>
          )}

          {items.length === 0 ? (
            <div className="border border-dashed border-slate-800 rounded-2xl p-12 text-center">
              <p className="text-slate-400 text-sm mb-3">
                No items here yet. Upload a PDF, image, doc, or save a link.
              </p>
              <button
                onClick={() => setShowUpload(true)}
                className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add your first item
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((item) => (
                <ItemCard
                  key={item._id}
                  item={item}
                  onDownload={handleDownload}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onSaved={async ({ folder }) => {
            setShowUpload(false);
            setNotice(`Saved & sorted into "${folder.name}"`);
            setTimeout(() => setNotice(""), 4000);
            await loadVault();
          }}
        />
      )}
    </div>
  );
}