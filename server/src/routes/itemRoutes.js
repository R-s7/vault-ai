import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { uploadSingle } from "../middleware/upload.js";
import {
  uploadFileItem,
  saveLinkItem,
  listItems,
  listFolders,
  downloadItemFile,
  deleteItem,
} from "../controllers/itemController.js";

const router = Router();

// Every vault route requires a valid JWT
router.use(requireAuth);

router.get("/folders", listFolders);
router.get("/items", listItems);
router.post("/items/link", saveLinkItem);
router.post("/items/upload", uploadSingle, uploadFileItem);
router.get("/items/:id/file", downloadItemFile);
router.delete("/items/:id", deleteItem);

export default router;