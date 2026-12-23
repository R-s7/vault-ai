import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import crypto from "crypto";

function sanitizeExtension(originalName = "") {
  const ext = path.extname(String(originalName)).toLowerCase().slice(0, 16);
  return /^\.[a-z0-9]+$/.test(ext) ? ext : "";
}

export function createLocalStorageAdapter({ baseDir }) {
  const rootDir = path.resolve(baseDir);

  function resolveSafePath(storageKey) {
    if (!storageKey || typeof storageKey !== "string") {
      throw new Error("Invalid storageKey");
    }
    const resolved = path.resolve(rootDir, storageKey);
    if (!resolved.startsWith(rootDir + path.sep)) {
      throw new Error("Invalid storageKey: path traversal rejected");
    }
    return resolved;
  }

  return {
    provider: "local",

    async save({ buffer, originalName, ownerId }) {
      if (!Buffer.isBuffer(buffer)) {
        throw new Error("Storage save requires a Buffer");
      }

      const ext = sanitizeExtension(originalName);
      const safeOwner = String(ownerId || "shared").replace(/[^a-zA-Z0-9_-]/g, "");
      const storageKey = `${safeOwner}/${crypto.randomUUID()}${ext}`;
      const targetPath = resolveSafePath(storageKey);

      await fsp.mkdir(path.dirname(targetPath), { recursive: true });
      await fsp.writeFile(targetPath, buffer);

      return {
        storageProvider: "local",
        storageKey,
        sizeBytes: buffer.length,
      };
    },

    async exists(storageKey) {
      try {
        const targetPath = resolveSafePath(storageKey);
        await fsp.access(targetPath, fs.constants.R_OK);
        return true;
      } catch {
        return false;
      }
    },

    async readBuffer(storageKey) {
      const targetPath = resolveSafePath(storageKey);
      return fsp.readFile(targetPath);
    },

    getReadStream(storageKey) {
      const targetPath = resolveSafePath(storageKey);
      return fs.createReadStream(targetPath);
    },

    async getAccessInfo(storageKey) {
      // A future S3/GCS adapter can return { mode: "signed-url", url: "..." }
      resolveSafePath(storageKey);
      return {
        mode: "stream",
        url: null,
      };
    },

    async delete(storageKey) {
      if (!storageKey) return;
      const targetPath = resolveSafePath(storageKey);
      try {
        await fsp.unlink(targetPath);
      } catch (err) {
        if (err.code !== "ENOENT") {
          throw err;
        }
      }
    },
  };
}