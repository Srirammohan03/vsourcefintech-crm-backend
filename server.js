require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json());
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    maxAge: "1y",
    immutable: true,
  })
);

const authRoutes = require("./routes/authRoutes");
const galleryRoutes = require("./routes/galleryRoutes");
const managementTeamRoutes = require("./routes/managementTeamRoutes");

app.use("/api/auth", authRoutes);
app.use("/api/cms/gallery", galleryRoutes);
app.use("/api/cms/management-team", managementTeamRoutes);

app.get("/", (req, res) => {
  res.send("CRM Backend Running");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on ${PORT}`);
});

const delayedPopupRoutes = require("./routes/delayedPopupRoutes");

app.use("/api/delayed-popup", delayedPopupRoutes);

const abroadFormRoutes = require("./routes/abroadFormRoutes");
app.use("/api/abroad-form", abroadFormRoutes);
const dashboardRoutes =
require("./routes/dashboardRoutes");
app.use(
  "/api/dashboard",
  dashboardRoutes
);