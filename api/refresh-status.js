import { getDrive, findChildFolder } from "./_drive.js";
import { INITIAL_PROJECTS } from "../src/projects.js";

// Pure file I/O, no AI: for each project with a known Drive folder, finds its
// Log subfolder and returns metadata + a short text snippet of the most
// recent entry. Does NOT infer status/verdict — that stays founder/Faro-set
// in src/projects.js, since deciding that from a Log entry is a reasoning
// task this endpoint deliberately doesn't attempt (see FA's no-credit-card,
// no-LLM-in-this-path constraint).
async function latestLogEntry(drive, projectFolderId) {
  const logFolder = await findChildFolder(drive, projectFolderId, "Log");
  if (!logFolder) return null;

  const list = await drive.files.list({
    q: `'${logFolder.id}' in parents and trashed = false`,
    fields: "files(id, name, mimeType, createdTime)",
    orderBy: "createdTime desc",
    pageSize: 1,
  });
  const file = list.data.files && list.data.files[0];
  if (!file) return null;

  let snippet = null;
  try {
    if (file.mimeType === "application/vnd.google-apps.document") {
      const exported = await drive.files.export(
        { fileId: file.id, mimeType: "text/plain" },
        { responseType: "text" }
      );
      snippet = String(exported.data).slice(0, 240);
    } else if (file.mimeType.startsWith("text/")) {
      const media = await drive.files.get(
        { fileId: file.id, alt: "media" },
        { responseType: "text" }
      );
      snippet = String(media.data).slice(0, 240);
    }
  } catch (e) {
    snippet = null; // metadata still useful even if we can't read content
  }

  return { title: file.name, createdTime: file.createdTime, snippet };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "GET only" });
    return;
  }
  try {
    const drive = getDrive();
    const results = await Promise.all(
      INITIAL_PROJECTS.filter((p) => p.folderId).map(async (p) => {
        try {
          const entry = await latestLogEntry(drive, p.folderId);
          return { id: p.id, lastLog: entry };
        } catch (e) {
          return { id: p.id, lastLog: null, error: e.message };
        }
      })
    );
    res.status(200).json({ checkedAt: new Date().toISOString(), projects: results });
  } catch (e) {
    res.status(500).json({ error: e.message || "Drive refresh failed" });
  }
}
