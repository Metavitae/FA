import { getDrive, findChildFolder } from "./_drive.js";
import { INITIAL_PROJECTS } from "../src/projects.js";

function formatHM(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0 && m === 0) return "0m";
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

// Pure file I/O, no AI: writes a plain-text time-log file into the project's
// own Log folder when the founder pauses FA's timer for it.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "POST only" });
    return;
  }
  const { projectId, deltaSeconds, cumulativeSeconds } = req.body || {};
  if (!projectId || typeof deltaSeconds !== "number") {
    res.status(400).json({ error: "projectId and deltaSeconds are required" });
    return;
  }
  if (deltaSeconds < 30) {
    res.status(200).json({ skipped: true, reason: "session shorter than 30s" });
    return;
  }

  const project = INITIAL_PROJECTS.find((p) => p.id === projectId);
  if (!project || !project.folderId) {
    res.status(404).json({ error: "Unknown project or no Drive folder on record" });
    return;
  }

  try {
    const drive = getDrive();
    const logFolder = await findChildFolder(drive, project.folderId, "Log");
    if (!logFolder) {
      res.status(404).json({ error: `No Log folder found under ${project.name}` });
      return;
    }

    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const baseName = `${today}_FA-time-log`;

    const existing = await drive.files.list({
      q: `'${logFolder.id}' in parents and name contains '${baseName}' and trashed = false`,
      fields: "files(name)",
      pageSize: 20,
    });
    const takenNames = new Set((existing.data.files || []).map((f) => f.name));
    let fileName = `${baseName}.md`;
    let n = 2;
    while (takenNames.has(fileName)) {
      fileName = `${baseName}-${n}.md`;
      n++;
    }

    const content =
      `# Time logged via FA\n\n` +
      `Session length: ${formatHM(deltaSeconds)}\n` +
      `Cumulative time tracked in FA this session: ${formatHM(cumulativeSeconds)}\n\n` +
      `Logged automatically when the founder paused FA's timer for this project — ` +
      `the hours belong to this project's own record, FA is only the stopwatch.\n`;

    await drive.files.create({
      requestBody: { name: fileName, parents: [logFolder.id], mimeType: "text/plain" },
      media: { mimeType: "text/plain", body: content },
      fields: "id, name",
    });

    res.status(200).json({ ok: true, fileName });
  } catch (e) {
    res.status(500).json({ error: e.message || "Drive write failed" });
  }
}
