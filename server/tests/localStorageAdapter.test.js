import { test } from "node:test";
import assert from "node:assert/strict";
import fsp from "fs/promises";
import os from "os";
import path from "path";
import { createLocalStorageAdapter } from "../src/services/storage/localStorageAdapter.js";

test("local storage adapter: save, exists, readBuffer, accessInfo, delete", async () => {
  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), "vaultai-storage-"));
  const adapter = createLocalStorageAdapter({ baseDir: tempDir });

  try {
    const saved = await adapter.save({
      buffer: Buffer.from("hello vault"),
      originalName: "notes.txt",
      mimeType: "text/plain",
      ownerId: "user123",
    });

    assert.equal(saved.storageProvider, "local");
    assert.ok(saved.storageKey.startsWith("user123/"));
    assert.equal(saved.sizeBytes, 11);
    assert.equal(await adapter.exists(saved.storageKey), true);

    const content = await adapter.readBuffer(saved.storageKey);
    assert.equal(content.toString("utf8"), "hello vault");

    const access = await adapter.getAccessInfo(saved.storageKey);
    assert.equal(access.mode, "stream");

    await adapter.delete(saved.storageKey);
    assert.equal(await adapter.exists(saved.storageKey), false);

    // Deleting a missing file should be a safe no-op
    await assert.doesNotReject(() => adapter.delete(saved.storageKey));
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true });
  }
});

test("local storage adapter rejects path traversal keys", async () => {
  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), "vaultai-sec-"));
  const adapter = createLocalStorageAdapter({ baseDir: tempDir });

  try {
    await assert.rejects(() => adapter.readBuffer("../../etc/passwd"));
    await assert.rejects(() => adapter.delete("../outside.txt"));
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true });
  }
});