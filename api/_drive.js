import { google } from "googleapis";

// Shared Drive client, authenticated as the service account.
// Requires GOOGLE_SERVICE_ACCOUNT_JSON (the full service-account key JSON,
// as a single-line string) set as a Vercel environment variable.
export function getDrive() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not set");
  }
  const credentials = JSON.parse(raw);
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  return google.drive({ version: "v3", auth });
}

// Finds a direct child folder of `parentId` whose title matches `name` exactly.
export async function findChildFolder(drive, parentId, name) {
  const res = await drive.files.list({
    q: `'${parentId}' in parents and name = '${name}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: "files(id, name)",
    pageSize: 5,
  });
  return res.data.files && res.data.files[0] ? res.data.files[0] : null;
}
