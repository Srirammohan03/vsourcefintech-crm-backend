const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const imageUploadHandler = require("../middleware/imageUpload");
const { multipleImageUploadHandler } = imageUploadHandler;
const {
  getPublicGallery,
  getGalleryCategories,
  createGalleryCategory,
  updateGalleryCategory,
  deleteGalleryCategory,
  reorderGalleryCategories,
  getGalleryGroups,
  createGalleryGroup,
  updateGalleryGroup,
  deleteGalleryGroup,
  bulkDeleteGalleryGroups,
  reorderGalleryGroups,
  addGalleryImages,
  updateGalleryImage,
  deleteGalleryImage,
  bulkDeleteGalleryImages,
  reorderGalleryImages,
} = require("../controllers/galleryController");
const officeRoutes = require("./officeGalleryRoutes");

const router = express.Router();

router.get("/public", getPublicGallery);
router.use(authMiddleware, adminMiddleware);

router.get("/categories", getGalleryCategories);
router.post("/categories", createGalleryCategory);
router.put("/categories/reorder", reorderGalleryCategories);
router.put("/categories/:id", updateGalleryCategory);
router.delete("/categories/:id", deleteGalleryCategory);

router.get("/groups", getGalleryGroups);
router.post("/groups", multipleImageUploadHandler("gallery", "images"), createGalleryGroup);
router.delete("/groups/bulk", bulkDeleteGalleryGroups);
router.put("/groups/reorder", reorderGalleryGroups);
router.put("/groups/:id", updateGalleryGroup);
router.delete("/groups/:id", deleteGalleryGroup);
router.post(
  "/groups/:id/images",
  multipleImageUploadHandler("gallery", "images"),
  addGalleryImages
);

router.put("/images/reorder", reorderGalleryImages);
router.delete("/images/bulk", bulkDeleteGalleryImages);
router.put("/images/:id", imageUploadHandler("gallery"), updateGalleryImage);
router.delete("/images/:id", deleteGalleryImage);
router.use("/office", officeRoutes);

module.exports = router;
