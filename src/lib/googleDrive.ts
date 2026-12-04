import { google } from "googleapis";
import { Readable } from "stream";

function getOAuthClient() {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Missing GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, or GOOGLE_OAUTH_REFRESH_TOKEN in .env.local"
    );
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

function getDriveClient() {
  const auth = getOAuthClient();
  return google.drive({ version: "v3", auth });
}

function getFolderId(): string {
  return process.env.GOOGLE_DRIVE_FOLDER_ID || "1vI9Iu3LUqwTsOd3XgUudzD1Umof13YKa";
}

export async function listDriveFiles() {
  const drive = getDriveClient();
  const folderId = getFolderId();

  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed = false`,
    fields: "files(id, name, mimeType, size, webViewLink)",
    orderBy: "createdTime desc",
  });

  return res.data.files ?? [];
}

export async function uploadDriveFile(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}) {
  const drive = getDriveClient();
  const folderId = getFolderId();

  const stream = Readable.from(params.buffer);

  const res = await drive.files.create({
    requestBody: {
      name: params.fileName,
      parents: [folderId],
    },
    media: {
      mimeType: params.mimeType,
      body: stream,
    },
    fields: "id, name, mimeType, size, webViewLink, webContentLink",
  });

  return res.data;
}