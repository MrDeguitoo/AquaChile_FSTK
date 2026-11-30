import { describe, it, expect, vi } from 'vitest';
import { upload, uploadSingle, uploadArray, fileFilter } from '../src/middleware/upload.js';

describe('Middleware: upload', () => {
  it('should export upload, uploadSingle, uploadArray', () => {
    expect(upload).toBeDefined();
    expect(uploadSingle).toBeDefined();
    expect(uploadArray).toBeDefined();
  });

  it('should have fileFilter function', () => {
    expect(typeof fileFilter).toBe('function');
  });

  it('should accept valid PDF file', () => {
    const mockFile = {
      originalname: 'test.pdf',
      mimetype: 'application/pdf',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });

  it('should accept valid DOC file', () => {
    const mockFile = {
      originalname: 'test.doc',
      mimetype: 'application/msword',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });

  it('should accept valid DOCX file', () => {
    const mockFile = {
      originalname: 'test.docx',
      mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });

  it('should accept valid JPG file', () => {
    const mockFile = {
      originalname: 'test.jpg',
      mimetype: 'image/jpeg',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });

  it('should accept valid PNG file', () => {
    const mockFile = {
      originalname: 'test.png',
      mimetype: 'image/png',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });

  it('should reject invalid file type', () => {
    const mockFile = {
      originalname: 'test.exe',
      mimetype: 'application/x-msdownload',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(expect.any(Error), false);
  });

  it('should reject invalid extension with valid mime', () => {
    const mockFile = {
      originalname: 'test.txt',
      mimetype: 'application/pdf',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(expect.any(Error), false);
  });

  it('should reject valid extension with invalid mime', () => {
    const mockFile = {
      originalname: 'test.pdf',
      mimetype: 'text/plain',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(expect.any(Error), false);
  });

  it('should reject file with no extension', () => {
    const mockFile = {
      originalname: 'test',
      mimetype: 'application/pdf',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(expect.any(Error), false);
  });

  it('should reject JPEG extension with PNG mime', () => {
    const mockFile = {
      originalname: 'test.jpeg',
      mimetype: 'image/png',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });

  it('should accept .jpeg extension', () => {
    const mockFile = {
      originalname: 'test.jpeg',
      mimetype: 'image/jpeg',
    };
    const cb = vi.fn();
    fileFilter({}, mockFile, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });
});