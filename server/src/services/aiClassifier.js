import { GoogleGenAI } from "@google/genai";

function fallbackClassification(itemType) {
  const map = {
    link: "Links",
    pdf: "Documents",
    image: "Images",
    document: "Documents",
    other: "General",
  };
  const folder = map[itemType] || "General";
  return {
    folderName: folder,
    category: folder,
    tags: [itemType],
    summary: [],
  };
}

export function slugify(text) {
  return String(text || "general")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "general";
}

export function detectItemType(mimeType = "", originalName = "") {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = originalName.toLowerCase();

  if (lowerMime === "application/pdf" || lowerName.endsWith(".pdf")) return "pdf";
  if (lowerMime.startsWith("image/")) return "image";
  if (
    lowerMime.startsWith("text/") ||
    lowerMime.includes("word") ||
    lowerMime.includes("sheet") ||
    lowerMime.includes("presentation") ||
    /\.(doc|docx|txt|md|csv|xls|xlsx|ppt|pptx)$/i.test(lowerName)
  ) {
    return "document";
  }
  return "other";
}

export async function fetchLinkPreview(url) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "VaultAI/1.0" },
    });
    clearTimeout(timeout);

    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const descMatch = html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
    );
    return {
      title: titleMatch ? titleMatch[1].trim().slice(0, 180) : url,
      description: descMatch ? descMatch[1].trim().slice(0, 400) : "",
    };
  } catch {
    return { title: url, description: "" };
  }
}

export async function classifyItem({
  itemType,
  title,
  note = "",
  url = "",
  description = "",
  fileBuffer = null,
  mimeType = "",
  sizeBytes = 0,
  existingFolders = [],
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your-gemini-api-key-here") {
    return fallbackClassification(itemType);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const promptText = `You organize a user's personal digital vault.
Analyze the item below and choose the BEST short folder name (1-3 words, Title Case).
Examples: "Links", "Study Material", "Personal Documents", "Bills & Receipts", "Work Projects", "Images".

Existing folders for this user: ${
      existingFolders.length ? existingFolders.join(", ") : "None yet"
    }
Reuse an existing folder if it fits well; otherwise suggest a clean new folder name.

Item details:
- Type: ${itemType}
- Title/Filename: ${title}
- MIME Type: ${mimeType || "n/a"}
${url ? `- URL: ${url}` : ""}
${description ? `- Page description: ${description}` : ""}
${note ? `- User note: ${note}` : ""}

Respond with strict JSON only matching this exact shape:
{
  "folderName": "string (1-3 words, Title Case)",
  "category": "string (short category label)",
  "tags": ["up to 4 short lowercase tags"],
  "summary": ["up to 3 short bullet strings summarizing what this item is"]
}`;

    const parts = [{ text: promptText }];

    // Send PDFs and images natively if under 12MB
    if (
      filePath &&
      sizeBytes > 0 &&
      sizeBytes < 12 * 1024 * 1024 &&
      (itemType === "image" || itemType === "pdf")
    ) {
      const buffer = await fs.readFile(filePath);
      parts.push({
        inlineData: {
          mimeType: mimeType || (itemType === "pdf" ? "application/pdf" : "image/jpeg"),
          data: buffer.toString("base64"),
        },
      });
    } else if (
      filePath &&
      sizeBytes > 0 &&
      sizeBytes < 2 * 1024 * 1024 &&
      (mimeType.startsWith("text/") || /\.(md|csv|json|txt)$/i.test(title))
    ) {
      const text = await fs.readFile(filePath, "utf8");
      parts.push({ text: `\nFile content preview:\n${text.slice(0, 4000)}` });
    }

    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const parsed = JSON.parse(response.text);
    return {
      folderName: String(parsed.folderName || "General").trim().slice(0, 60),
      category: String(parsed.category || "General").trim().slice(0, 60),
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.slice(0, 5).map((t) => String(t).toLowerCase().trim())
        : [],
      summary: Array.isArray(parsed.summary)
        ? parsed.summary.slice(0, 3).map((s) => String(s).trim())
        : [],
    };
  } catch (err) {
    console.warn("AI classification failed, using fallback:", err.message);
    return fallbackClassification(itemType);
  }
}