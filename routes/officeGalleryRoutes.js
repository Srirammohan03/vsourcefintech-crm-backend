const express = require("express");
const imageUploadHandler = require("../middleware/imageUpload");
const { multipleImageUploadHandler } = imageUploadHandler;
const {
  getLocations,
  createLocation,
  updateLocation,
  deleteLocation,
  reorderLocations,
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
  addImages,
  updateImage,
  deleteImage,
  bulkDeleteImages,
  reorderImages,
} = require("../controllers/officeGalleryController");

const router = express.Router();

router.get("/locations", getLocations);
router.post("/locations", createLocation);
router.put("/locations/reorder", reorderLocations);
router.put("/locations/:id", updateLocation);
router.delete("/locations/:id", deleteLocation);

router.post("/locations/:locationId/categories", createCategory);
router.put("/categories/reorder", reorderCategories);
router.put("/categories/:id", updateCategory);
router.delete("/categories/:id", deleteCategory);

router.post(
  "/categories/:categoryId/images",
  multipleImageUploadHandler("gallery", "images"),
  addImages
);
router.put("/images/reorder", reorderImages);
router.delete("/images/bulk", bulkDeleteImages);
router.put("/images/:id", imageUploadHandler("gallery"), updateImage);
router.delete("/images/:id", deleteImage);

module.exports = router;
