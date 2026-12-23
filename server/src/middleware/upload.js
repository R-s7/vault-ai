import multer from "multer";

const maxMb = Number(process.env.MAX_UPLOAD_MB) || 25;

const rawUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxMb * 1024 * 1024 },
}).single("file");

export function uploadSingle(req, res, next) {
  rawUpload(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res
        .status(413)
        .json({ error: `File exceeds the ${maxMb}MB upload limit` });
    }
    return res.status(400).json({ error: err.message || "File upload failed" });
  });
}