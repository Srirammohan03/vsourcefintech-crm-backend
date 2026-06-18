const express = require("express");

const {
  createLead,
  getLeads,
  exportLeads,
} = require("../controllers/abroadFormController");

const authMiddleware =
  require("../middleware/authMiddleware");

const router = express.Router();

router.post(
  "/create",
  createLead
);

router.get(
  "/all",
  authMiddleware,
  getLeads
);

router.get(
  "/export",
  authMiddleware,
  exportLeads
);

module.exports = router;