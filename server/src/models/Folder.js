import mongoose from "mongoose";

const folderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    isAiGenerated: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

folderSchema.index({ user: 1, slug: 1 }, { unique: true });

export default mongoose.model("Folder", folderSchema);