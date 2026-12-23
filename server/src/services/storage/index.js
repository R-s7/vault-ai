import { createLocalStorageAdapter } from "./localStorageAdapter.js";

function createStorageService() {
  const provider = (process.env.STORAGE_PROVIDER || "local").toLowerCase().trim();

  switch (provider) {
    case "local":
      return createLocalStorageAdapter({
        baseDir: process.env.LOCAL_STORAGE_DIR || "uploads",
      });
    default:
      throw new Error(
        `Unsupported STORAGE_PROVIDER "${provider}". Supported providers: local`
      );
  }
}

// Lazy singleton so dotenv has already loaded before reading process.env
let instance = null;

export function getStorageService() {
  if (!instance) {
    instance = createStorageService();
  }
  return instance;
}