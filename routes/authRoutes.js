const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const prisma = require("../prismaClient");

const router = express.Router();

router.post("/login", async (req, res) => {

  const { email, password } = req.body;

  try {

    const user =
      await prisma.user.findUnique({
        where: {
          email
        }
      });

    if (!user) {
      return res.status(401).json({
        message: "User not found"
      });
    }

    const isMatch =
      await bcrypt.compare(
        password,
        user.password
      );

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid password"
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d"
      }
    );

const { password: _, ...safeUser } = user;

res.json({
  token,
  user: safeUser,
});

  } catch (error) {

    res.status(500).json({
      message: error.message
    });

  }

});

module.exports = router;