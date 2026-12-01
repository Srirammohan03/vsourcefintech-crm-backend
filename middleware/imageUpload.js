const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const multer = require("multer");

const uploadRoot = path.join(__dirname, "..", "uploads");
const extensionsByMimeType = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

function createImageUpload(area, maximumFiles = 1) {
  const destination = path.join(uploadRoot, area);
  fs.mkdirSync(destination, { recursive: true });

  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, callback) => callback(null, destination),
      filename: (_req, file, callback) => {
        const extension = extensionsByMimeType[file.mimetype];
        if (!extension) {
          return callback(new Error("Upload a JPG, PNG or WebP image"));
        }

        callback(null, `${crypto.randomBytes(16).toString("hex")}${extension}`);
      },
    }),
    limits: {
      fileSize: 10 * 1024 * 1024,
      files: maximumFiles,
    },
    fileFilter: (_req, file, callback) => {
      if (!extensionsByMimeType[file.mimetype]) {
        return callback(new Error("Upload a JPG, PNG or WebP image"));
      }

      callback(null, true);
    },
  });
}

function imageUploadHandler(area) {
  const upload = createImageUpload(area).single("image");

  return (req, res, next) => {
    upload(req, res, (error) => {
      if (!error) {
        return next();
      }

      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({ message: error.message });
    });
  };
}

function multipleImageUploadHandler(area, field) {
  const upload = createImageUpload(area, 100).array(field, 100);

  return (req, res, next) => {
    upload(req, res, (error) => {
      if (!error) {
        return next();
      }

      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({ message: error.message });
    });
  };
}

module.exports = imageUploadHandler;
module.exports.multipleImageUploadHandler = multipleImageUploadHandler;
