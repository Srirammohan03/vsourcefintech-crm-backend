require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();

const PORT = process.env.PORT || 5000;
const UPLOADS_DIR = path.resolve(__dirname, "uploads");

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  "/uploads",
  express.static(UPLOADS_DIR, {
    maxAge: "1h",
    etag: true,
    lastModified: true,
    immutable: false,
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  }),
);

app.use("/uploads", (req, res) => {
  return res.status(404).json({
    success: false,
    message: "Uploaded file not found",
  });
});

const authRoutes = require("./routes/authRoutes");
const galleryRoutes = require("./routes/galleryRoutes");
const managementTeamRoutes = require("./routes/managementTeamRoutes");
const delayedPopupRoutes = require("./routes/delayedPopupRoutes");
const abroadFormRoutes = require("./routes/abroadFormRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

app.use("/api/auth", authRoutes);
app.use("/api/cms/gallery", galleryRoutes);
app.use("/api/cms/management-team", managementTeamRoutes);
app.use("/api/delayed-popup", delayedPopupRoutes);
app.use("/api/abroad-form", abroadFormRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.get("/", (req, res) => {
  res.send("CRM Backend Running");
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Uploads directory: ${UPLOADS_DIR}`);
  console.log(`Uploads available at: /uploads`);
});
