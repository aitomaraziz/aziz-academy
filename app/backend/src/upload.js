const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

function getUploadDir(subDir) {
  // Use a writable directory outside the pkg snapshot
  const candidates = [
    path.join(process.cwd(), 'uploads', subDir),
    path.join(__dirname, '..', '..', 'uploads', subDir),
    path.join(require('os').tmpdir(), 'aziz-academy-uploads', subDir),
  ];

  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    } catch (e) {
      continue;
    }
  }

  // Fallback: use temp directory
  const fallback = path.join(require('os').tmpdir(), 'aziz-academy-uploads', subDir);
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

function createUploader(subDir, maxSize = 500 * 1024 * 1024, allowedExts = []) {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, getUploadDir(subDir));
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${uuidv4()}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: maxSize },
    fileFilter: (req, file, cb) => {
      if (allowedExts.length === 0) return cb(null, true);
      const ext = path.extname(file.originalname).toLowerCase();
      if (allowedExts.includes(ext)) cb(null, true);
      else cb(new Error('نوع الملف غير مسموح'));
    },
  });
}

module.exports = { createUploader, getUploadDir };
