const express = require("express");
const prisma = require("../prismaClient");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/stats", authMiddleware, async (req, res) => {
  try {

    const delayedPopup =
      await prisma.delayedPopupLead.count();

    const abroadForms =
      await prisma.abroadFormLead.count();

    res.json({
      delayedPopup,
      abroadForms,
      totalLeads:
        delayedPopup + abroadForms,
    });

  } catch (error) {

    res.status(500).json({
      message: error.message,
    });

  }
});

module.exports = router;