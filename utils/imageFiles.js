const fs = require("fs/promises");
const path = require("path");

const uploadsRoot = path.join(__dirname, "..", "uploads");

function uploadedImagePath(file, area) {
  return `/uploads/${area}/${file.filename}`;
}

async function removeUploadedImage(image) {
  const match = /^\/uploads\/(gallery|team)\/([a-f0-9]+\.(?:avif|gif|jpg|png|webp))$/i.exec(
    image || ""
  );
  if (!match) {
    return;
  }

  const filePath = path.join(uploadsRoot, match[1], match[2]);
  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

module.exports = {
  uploadedImagePath,
  removeUploadedImage,
};
