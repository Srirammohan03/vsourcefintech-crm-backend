const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const imageUploadHandler = require("../middleware/imageUpload");
const {
  getPublicTeam,
  getManagementTeam,
  createManagementTeamMember,
  updateManagementTeamMember,
  deleteManagementTeamMember,
  reorderManagementTeam,
} = require("../controllers/managementTeamController");

const router = express.Router();

router.get("/public", getPublicTeam);
router.use(authMiddleware, adminMiddleware);
router.get("/", getManagementTeam);
router.post("/", imageUploadHandler("team"), createManagementTeamMember);
router.put("/reorder", reorderManagementTeam);
router.put("/:id", imageUploadHandler("team"), updateManagementTeamMember);
router.delete("/:id", deleteManagementTeamMember);

module.exports = router;
