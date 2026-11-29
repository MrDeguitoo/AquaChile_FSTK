import { google } from 'googleapis';
import { Readable } from 'stream';

// const SCOPES = ['https://www.googleapis.com/auth/drive.file']; // Defined inline where used

let authClient = null;

/**
 * Get authenticated Google OAuth2 client for Drive
 * @returns {Promise<OAuth2Client>} Authenticated client
 */
export async function getAuthClient() {
  if (authClient) {
    return authClient;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Google OAuth credentials not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REFRESH_TOKEN in .env');
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  try {
    await oauth2Client.getAccessToken();
    authClient = oauth2Client;
    return authClient;
  } catch (error) {
    console.error('Failed to authenticate with Google Drive:', error);
    throw new Error(`Google Drive authentication failed: ${error.message}`);
  }
}

/**
 * Upload a file to Google Drive
 * @param {Object} options - Upload options
 * @param {string} options.name - File name
 * @param {string} options.mimeType - MIME type
 * @param {Buffer|Readable} options.content - File content
 * @param {string} [options.folderId] - Parent folder ID (defaults to GOOGLE_DRIVE_FOLDER_ID)
 * @returns {Promise<Object>} Upload result with file info
 */
export async function uploadFile({ name, mimeType, content, folderId }) {
  const auth = await getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  const parentFolder = folderId || process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (!parentFolder) {
    throw new Error('No folder ID provided. Set GOOGLE_DRIVE_FOLDER_ID in .env or pass folderId parameter.');
  }

  console.log('[DEBUG drive.js] Uploading file:', name, 'to folder:', parentFolder, 'mimeType:', mimeType);

  try {
    const response = await drive.files.create({
      requestBody: {
        name,
        parents: [parentFolder],
      },
      media: {
        mimeType,
        body: content,
      },
      fields: 'id,name,size,mimeType,webViewLink,webContentLink,createdTime',
    });

    console.log('[DEBUG drive.js] File uploaded successfully:', response.data.id);
    return { success: true, file: response.data };
  } catch (error) {
    console.error('[ERROR drive.js] Error uploading file to Google Drive:', error);
    // Provide more detailed error info
    const errorDetails = {
      code: error.code,
      message: error.message,
      errors: error.errors
    };
    console.error('[ERROR drive.js] Error details:', JSON.stringify(errorDetails, null, 2));
    return { success: false, error: error.message, details: errorDetails };
  }
}

/**
 * Upload a file from a local path
 * @param {string} filePath - Local file path
 * @param {string} [folderId] - Parent folder ID
 * @returns {Promise<Object>} Upload result
 */
export async function uploadFileFromPath(filePath, folderId) {
  const fs = await import('fs');
  const content = fs.createReadStream(filePath);
  const name = filePath.split('/').pop().split('\\').pop(); // Handle both Unix and Windows paths
  const mimeType = getMimeType(name);
  return uploadFile({ name, mimeType, content, folderId });
}

/**
 * Get MIME type from file extension
 * @param {string} filename - File name
 * @returns {string} MIME type
 */
function getMimeType(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const mimeTypes = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    txt: 'text/plain',
    csv: 'text/csv',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
  };
  return mimeTypes[ext] || 'application/octet-stream';
}

/**
 * Download a file from Google Drive
 * @param {string} fileId - File ID
 * @returns {Promise<Object>} File content and metadata
 */
export async function downloadFile(fileId) {
  const auth = await getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  try {
    // Get file metadata
    const metadataResponse = await drive.files.get({
      fileId,
      fields: 'id,name,mimeType,size,webViewLink,webContentLink,createdTime,modifiedTime',
    });

    // Get file content
    const contentResponse = await drive.files.get({
      fileId,
      alt: 'media',
    }, { responseType: 'stream' });

    return {
      success: true,
      metadata: metadataResponse.data,
      content: contentResponse.data,
    };
  } catch (error) {
    console.error('Error downloading file from Google Drive:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Delete a file from Google Drive
 * @param {string} fileId - File ID
 * @returns {Promise<Object>} Delete result
 */
export async function deleteFile(fileId) {
  const auth = await getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  try {
    await drive.files.delete({ fileId });
    return { success: true };
  } catch (error) {
    console.error('Error deleting file from Google Drive:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get a shareable link for a file
 * @param {string} fileId - File ID
 * @param {boolean} [anyoneWithLink=true] - Make accessible to anyone with link
 * @returns {Promise<Object>} Link info
 */
export async function getFileLink(fileId, anyoneWithLink = true) {
  const auth = await getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  try {
    if (anyoneWithLink) {
      // Create permission for anyone with link
      await drive.permissions.create({
        fileId,
        requestBody: {
          role: 'reader',
          type: 'anyone',
        },
      });
    }

    // Get the file with link fields
    const response = await drive.files.get({
      fileId,
      fields: 'id,name,webViewLink,webContentLink',
    });

    return {
      success: true,
      link: response.data.webViewLink,
      downloadLink: response.data.webContentLink,
    };
  } catch (error) {
    console.error('Error getting file link:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Create a folder in Google Drive
 * @param {string} name - Folder name
 * @param {string} [parentId] - Parent folder ID
 * @returns {Promise<Object>} Created folder info
 */
export async function createFolder(name, parentId) {
  const auth = await getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  const folderParentId = parentId || process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (!folderParentId) {
    throw new Error('No parent folder ID provided. Set GOOGLE_DRIVE_FOLDER_ID in .env or pass parentId parameter.');
  }

  console.log('[DEBUG drive.js] Creating folder:', name, 'in parent:', folderParentId);

  try {
    const response = await drive.files.create({
      requestBody: {
        name,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [folderParentId],
      },
      fields: 'id,name,webViewLink',
    });

    console.log('[DEBUG drive.js] Folder created:', response.data.id);
    return { success: true, folder: response.data };
  } catch (error) {
    console.error('Error creating folder in Google Drive:', error);
    // Check if folder already exists
    if (error.code === 409 || error.message?.includes('already exists') || error.message?.includes('duplicate')) {
      // Try to find the existing folder
      try {
        const listResult = await drive.files.list({
          q: `'${folderParentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${name}' and trashed=false`,
          fields: 'files(id,name,webViewLink)',
        });
        if (listResult.data.files && listResult.data.files.length > 0) {
          console.log('[DEBUG drive.js] Found existing folder:', listResult.data.files[0].id);
          return { success: true, folder: listResult.data.files[0] };
        }
      } catch (findError) {
        console.error('[ERROR drive.js] Failed to find existing folder:', findError);
      }
    }
    return { success: false, error: error.message };
  }
}

/**
 * Create a folder for a candidate (named with RUT + name)
 * @param {Object} candidato - Candidate data
 * @returns {Promise<Object>} Created folder info
 */
export async function createCandidateFolder(candidato) {
  const rut = candidato.rut || candidato.id || 'sin-rut';
  const nombre = candidato.nombre || 'sin-nombre';
  const folderName = `${rut} - ${nombre}`;
  return createFolder(folderName);
}

/**
 * Create a JSON file with candidate data in their folder
 * @param {Object} candidato - Candidate data
 * @param {string} folderId - Parent folder ID
 * @returns {Promise<Object>} Upload result
 */
export async function createCandidateDataFile(candidato, folderId) {
  const data = {
    id: candidato.id,
    rut: candidato.rut,
    nombre: candidato.nombre,
    email: candidato.email,
    cargo: candidato.cargo,
    familia_cargo: candidato.familia_cargo,
    fecha_registro: new Date().toISOString(),
  };
  const jsonContent = JSON.stringify(data, null, 2);
  const fileName = `datos_candidato_${candidato.rut || candidato.id}.json`;

  return uploadFile({
    name: fileName,
    mimeType: 'application/json',
    content: Readable.from(Buffer.from(jsonContent, 'utf-8')),
    folderId,
  });
}

/**
 * List files in a folder
 * @param {string} folderId - Folder ID
 * @param {number} [maxResults=100] - Maximum results
 * @returns {Promise<Object>} List of files
 */
export async function listFiles(folderId, maxResults = 100) {
  const auth = await getAuthClient();
  const drive = google.drive({ version: 'v3', auth });

  try {
    const response = await drive.files.list({
      q: `'${folderId}' in parents and trashed=false`,
      maxResults,
      fields: 'files(id,name,mimeType,size,webViewLink,createdTime)',
      orderBy: 'createdTime desc',
    });
    return { success: true, files: response.data.files || [] };
  } catch (error) {
    console.error('Error listing files in Google Drive:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Upload CV file for a candidate
 * @param {Object} file - File object (from multer or express-fileupload)
 * @param {Object} candidato - Candidate data
 * @returns {Promise<Object>} Upload result with file info
 */
export async function uploadCandidateCV(file, candidato) {
  // Handle both multer (originalname, buffer, path) and express-fileupload (name, data) formats
  const fileName = file.originalname || file.name;
  const fileSize = file.size;
  const fileMimeType = file.mimetype;
  const hasBuffer = !!(file.buffer || file.data);
  const hasPath = !!file.path;

  const rut = candidato.rut || candidato.id || 'sin-rut';
  const nombre = candidato.nombre || 'sin-nombre';

  console.log('[DEBUG drive.js] uploadCandidateCV called:', {
    fileName,
    fileSize,
    fileMimeType,
    hasBuffer,
    hasPath,
    candidato: { id: candidato.id, rut, nombre },
    candidatoRaw: candidato  // Log the full candidato object
  });

  // Create or get candidate folder
  let folderResult = await createCandidateFolder(candidato);

  if (!folderResult.success) {
    console.log('[DEBUG drive.js] Folder creation failed, trying to find existing folder:', folderResult.error);
    // Folder might already exist, try to find it
    const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
    const listResult = await listFiles(rootFolderId);
    if (listResult.success) {
      const existingFolder = listResult.files.find(f =>
        f.name.includes(rut) && f.name.includes(nombre)
      );
      if (existingFolder) {
        folderResult = { success: true, folder: existingFolder };
        console.log('[DEBUG drive.js] Found existing folder:', existingFolder.id);
      }
    }
  }

  if (!folderResult.success) {
    console.error('[ERROR drive.js] Could not create or find candidate folder');
    return { success: false, error: 'Could not create or find candidate folder' };
  }

  // Upload the CV - handle both memory storage (file.buffer/file.data) and disk storage (file.path)
  const safeNombre = nombre.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-]/g, '');
  const fileNameUpload = `CV_${safeNombre}_${Date.now()}${getFileExtension(fileName)}`;
  console.log('[DEBUG drive.js] Uploading file:', fileNameUpload, 'to folder:', folderResult.folder.id);

  let content;
  if (file.buffer) {
    // Multer memory storage - Buffer to stream
    content = Readable.from(file.buffer);
    console.log('[DEBUG drive.js] Using file.buffer for upload (converted to stream)');
  } else if (file.data) {
    // express-fileupload memory storage - Buffer to stream
    content = Readable.from(file.data);
    console.log('[DEBUG drive.js] Using file.data for upload (converted to stream)');
  } else if (file.path) {
    // Disk storage - read from file path
    const fs = await import('fs');
    content = fs.createReadStream(file.path);
    console.log('[DEBUG drive.js] Using file.path for upload:', file.path);
  } else {
    console.error('[ERROR drive.js] No file content available');
    return { success: false, error: 'No file content available for upload' };
  }

  try {
    const result = await uploadFile({
      name: fileNameUpload,
      mimeType: fileMimeType,
      content,
      folderId: folderResult.folder.id,
    });
    console.log('[DEBUG drive.js] CV upload result:', result);

    // Create JSON file with candidate data
    const dataFileResult = await createCandidateDataFile(candidato, folderResult.folder.id);
    console.log('[DEBUG drive.js] Data file upload result:', dataFileResult);

    return result;
  } catch (error) {
    console.error('[ERROR drive.js] Upload failed:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get file extension from filename
 * @param {string} filename - File name
 * @returns {string} Extension with dot
 */
function getFileExtension(filename) {
  const ext = filename.split('.').pop();
  return ext ? `.${ext}` : '';
}

export default {
  getAuthClient,
  uploadFile,
  uploadFileFromPath,
  downloadFile,
  deleteFile,
  getFileLink,
  createFolder,
  createCandidateFolder,
  listFiles,
  uploadCandidateCV,
};