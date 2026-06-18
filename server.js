require("dotenv").config();

const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

const authRoutes = require("./routes/authRoutes");

app.use("/api/auth", authRoutes);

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