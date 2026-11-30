import { google } from 'googleapis';
import fs from 'fs';

class GoogleDriveService {
  constructor() {
    this.drive = null;
    this.rootFolderId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
    this.initAuth();
  }

  initAuth() {
    try {
      const serviceAccountEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
      const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');

      if (!serviceAccountEmail || !privateKey) {
        console.warn('Google Drive credentials not configured');
        return;
      }

      const auth = new google.auth.JWT({
        email: serviceAccountEmail,
        key: privateKey,
        scopes: ['https://www.googleapis.com/auth/drive'],
      });

      this.drive = google.drive({ version: 'v3', auth });
    } catch (error) {
      console.error('Failed to initialize Google Drive auth:', error.message);
    }
  }

  async ensureFolder(folderPath) {
    if (!this.drive || !this.rootFolderId) {
      return null;
    }

    try {
      const folders = folderPath.split('/').filter(Boolean);
      let currentParentId = this.rootFolderId;

      for (const folderName of folders) {
        const existingFolder = await this.findFolder(folderName, currentParentId);
        if (existingFolder) {
          currentParentId = existingFolder.id;
        } else {
          const newFolder = await this.createFolder(folderName, currentParentId);
          currentParentId = newFolder.id;
        }
      }

      return currentParentId;
    } catch (error) {
      console.error('Error ensuring folder:', error.message);
      return null;
    }
  }

  async findFolder(folderName, parentId) {
    try {
      const response = await this.drive.files.list({
        q: `name='${folderName}' and '${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
        fields: 'files(id, name)',
        spaces: 'drive',
      });

      return response.data.files[0] || null;
    } catch (error) {
      console.error('Error finding folder:', error.message);
      return null;
    }
  }

  async createFolder(folderName, parentId) {
    try {
      const response = await this.drive.files.create({
        requestBody: {
          name: folderName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentId],
        },
        fields: 'id, name',
      });

      return response.data;
    } catch (error) {
      console.error('Error creating folder:', error.message);
      return null;
    }
  }

  async uploadFile(buffer, fileName, mimeType, folderPath) {
    if (!this.drive) {
      return null;
    }

    try {
      const folderId = await this.ensureFolder(folderPath);
      if (!folderId) {
        return null;
      }

      const response = await this.drive.files.create({
        requestBody: {
          name: fileName,
          parents: [folderId],
        },
        media: {
          mimeType,
          body: buffer,
        },
        fields: 'id, webViewLink',
      });

      return {
        fileId: response.data.id,
        webViewLink: response.data.webViewLink,
      };
    } catch (error) {
      console.error('Error uploading file:', error.message);
      return null;
    }
  }

  async deleteFile(fileId) {
    if (!this.drive) {
      return false;
    }

    try {
      await this.drive.files.delete({ fileId });
      return true;
    } catch (error) {
      console.error('Error deleting file:', error.message);
      return false;
    }
  }

  async getFile(fileId) {
    if (!this.drive) {
      return null;
    }

    try {
      const response = await this.drive.files.get({
        fileId,
        fields: 'id, name, mimeType, size, webViewLink, createdTime, modifiedTime, parents',
      });

      return response.data;
    } catch (error) {
      console.error('Error getting file:', error.message);
      return null;
    }
  }

  getPostulacionFolderPath(postulacionId) {
    return `AquaChile/Postulaciones/${postulacionId}`;
  }

  getCandidatoFolderPath(candidatoId) {
    return `AquaChile/Candidatos/${candidatoId}`;
  }
}

export const googleDriveService = new GoogleDriveService();
export default GoogleDriveService;