const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const TOKEN_KEY = "vaultai_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && options.body) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  register: (payload) =>
    request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  me: () => request("/auth/me"),

  listFolders: () => request("/folders"),
  listItems: ({ folderId, q } = {}) => {
    const params = new URLSearchParams();
    if (folderId) params.set("folderId", folderId);
    if (q) params.set("q", q);
    const qs = params.toString();
    return request(`/items${qs ? `?${qs}` : ""}`);
  },
  saveLink: (payload) =>
    request("/items/link", { method: "POST", body: JSON.stringify(payload) }),
  uploadFile: (formData) =>
    request("/items/upload", { method: "POST", body: formData }),
  deleteItem: (id) => request(`/items/${id}`, { method: "DELETE" }),

  async downloadFile(item) {
    const res = await fetch(`${API_URL}/items/${item._id}/file`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Failed to download file");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = item.originalName || item.title || "download";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};