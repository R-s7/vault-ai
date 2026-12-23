import Folder from "../models/Folder.js";
import Item from "../models/Item.js";
import {
  classifyItem,
  detectItemType,
  fetchLinkPreview,
  slugify,
} from "../services/aiClassifier.js";
import { getStorageService } from "../services/storage/index.js";

function sanitizeDownloadFilename(name = "download") {
  return String(name).replace(/[\r\n"]/g, "_").trim() || "download";
}

async function findOrCreateFolder(userId, folderName) {
  const cleanName = folderName.trim().slice(0, 60) || "General";
  const slug = slugify(cleanName);

  return Folder.findOneAndUpdate(
    { user: userId, slug },
    { $setOnInsert: { user: userId, name: cleanName, slug, isAiGenerated: true } },
    { upsert: true, new: true }
  );
}

export async function uploadFileItem(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded (field name: 'file')" });
  }

  const storage = getStorageService();
  let stored = null;

  try {
    const existingFolders = await Folder.find({ user: req.user._id }).distinct("name");
    const itemType = detectItemType(req.file.mimetype, req.file.originalname);
    const title = req.body.title?.trim() || req.file.originalname;
    const note = req.body.note?.trim() || "";

    // 1. Persist file through the storage adapter
    stored = await storage.save({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      ownerId: req.user._id,
    });

    // 2. Classify from in-memory buffer (no extra disk read)
    const aiResult = await classifyItem({
      itemType,
      title,
      note,
      fileBuffer: req.file.buffer,
      mimeType: req.file.mimetype,
      sizeBytes: stored.sizeBytes,
      existingFolders,
    });

    const folder = await findOrCreateFolder(req.user._id, aiResult.folderName);

    // 3. Save provider-independent metadata in MongoDB
    const item = await Item.create({
      user: req.user._id,
      folder: folder._id,
      title,
      type: itemType,
      storageProvider: stored.storageProvider,
      storageKey: stored.storageKey,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      sizeBytes: stored.sizeBytes,
      category: aiResult.category,
      tags: aiResult.tags,
      summary: aiResult.summary,
    });

    return res.status(201).json({ item, folder });
  } catch (err) {
    // Clean up orphaned object if DB/folder creation failed after upload
    if (stored?.storageKey) {
      await storage.delete(stored.storageKey).catch((cleanupErr) => {
        console.error("Failed to rollback uploaded object:", cleanupErr.message);
      });
    }
    console.error("Upload item error:", err);
    return res.status(500).json({ error: "Failed to save uploaded item" });
  }
}

export async function saveLinkItem(req, res) {
  try {
    const { url, title, note } = req.body;
    if (!url || !/^https?:\/\/.+/i.test(url.trim())) {
      return res.status(400).json({ error: "Please provide a valid http(s) URL" });
    }

    const cleanUrl = url.trim();
    const preview = await fetchLinkPreview(cleanUrl);
    const itemTitle = title?.trim() || preview.title || cleanUrl;

    const existingFolders = await Folder.find({ user: req.user._id }).distinct("name");
    const aiResult = await classifyItem({
      itemType: "link",
      title: itemTitle,
      note: note?.trim() || "",
      url: cleanUrl,
      description: preview.description,
      existingFolders,
    });

    const folder = await findOrCreateFolder(req.user._id, aiResult.folderName);

    const item = await Item.create({
      user: req.user._id,
      folder: folder._id,
      title: itemTitle,
      type: "link",
      originalUrl: cleanUrl,
      category: aiResult.category,
      tags: aiResult.tags,
      summary: aiResult.summary,
    });

    return res.status(201).json({ item, folder });
  } catch (err) {
    console.error("Save link error:", err);
    return res.status(500).json({ error: "Failed to save link" });
  }
}

export async function listItems(req, res) {
  try {
    const filter = { user: req.user._id };

    if (req.query.folderId) {
      filter.folder = req.query.folderId;
    }
    if (req.query.q) {
      const regex = new RegExp(req.query.q.trim(), "i");
      filter.$or = [
        { title: regex },
        { category: regex },
        { tags: regex },
        { summary: regex },
      ];
    }

    const items = await Item.find(filter)
      .populate("folder", "name slug")
      .sort({ createdAt: -1 });

    return res.json({ items });
  } catch (err) {
    console.error("List items error:", err);
    return res.status(500).json({ error: "Failed to fetch items" });
  }
}

export async function listFolders(req, res) {
  try {
    const folders = await Folder.aggregate([
      { $match: { user: req.user._id } },
      {
        $lookup: {
          from: "items",
          localField: "_id",
          foreignField: "folder",
          as: "items",
        },
      },
      {
        $project: {
          name: 1,
          slug: 1,
          isAiGenerated: 1,
          itemCount: { $size: "$items" },
          updatedAt: 1,
        },
      },
      { $sort: { name: 1 } },
    ]);

    return res.json({ folders });
  } catch (err) {
    console.error("List folders error:", err);
    return res.status(500).json({ error: "Failed to fetch folders" });
  }
}

export async function downloadItemFile(req, res) {
  try {
    const item = await Item.findOne({ _id: req.params.id, user: req.user._id });
    if (!item || !item.storageKey) {
      return res.status(404).json({ error: "File not found" });
    }

    const storage = getStorageService();
    const access = await storage.getAccessInfo(item.storageKey);

    if (access.mode === "signed-url" && access.url) {
      return res.redirect(access.url);
    }

    const exists = await storage.exists(item.storageKey);
    if (!exists) {
      return res.status(404).json({ error: "File is missing from storage" });
    }

    const safeName = sanitizeDownloadFilename(item.originalName || item.title);
    res.setHeader("Content-Type", item.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);

    const stream = storage.getReadStream(item.storageKey);
    stream.on("error", (streamErr) => {
      console.error("Stream error:", streamErr.message);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to read file from storage" });
      } else {
        res.destroy(streamErr);
      }
    });
    stream.pipe(res);
  } catch (err) {
    console.error("Download error:", err);
    return res.status(500).json({ error: "Failed to download file" });
  }
}

export async function deleteItem(req, res) {
  try {
    const item = await Item.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }

    if (item.storageKey) {
      const storage = getStorageService();
      await storage.delete(item.storageKey).catch((err) => {
        console.warn("Storage delete failed after DB delete:", err.message);
      });
    }

    return res.json({ deleted: true, id: item._id });
  } catch (err) {
    console.error("Delete item error:", err);
    return res.status(500).json({ error: "Failed to delete item" });
  }
}