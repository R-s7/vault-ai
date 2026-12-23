import mongoose from "mongoose";

const itemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    folder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Folder",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    type: {
      type: String,
      enum: ["link", "pdf", "image", "document", "other"],
      required: true,
    },
    // For links
    originalUrl: { type: String, default: null },
    // For uploaded files (local path in dev, cloud URL in prod)
    storageProvider: {type: String, enum: ["local", "s3", "gcs", null], default: null,},
    storageKey: { type: String, default: null },
    originalName: { type: String, default: null },
    mimeType: { type: String, default: null },
    sizeBytes: { type: Number, default: 0 },

    // AI classification metadata
    category: { type: String, default: "General" },
    tags: { type: [String], default: [] },

    // v2 hooks (optional until we build them)
    summary: { type: [String], default: [] },
    embedding: { type: [Number], default: [] },
    expiryDate: { type: Date, default: null },
    shareToken: { type: String, default: null, index: true },
    shareExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model("Item", itemSchema);