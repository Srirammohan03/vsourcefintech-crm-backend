require("dotenv").config();

const bcrypt = require("bcryptjs");
const prisma = require("../prismaClient");

async function createAdmin() {
  const hashedPassword = await bcrypt.hash("Admin@123", 10);

  const existing = await prisma.user.findUnique({
    where: {
      email: "admin@vsource.com",
    },
  });

  if (existing) {
    console.log("Admin already exists");
    process.exit();
  }

  const admin = await prisma.user.create({
    data: {
      name: "Super Admin",
      email: "admin@vsource.com",
      password: hashedPassword,
      role: "admin",
    },
  });

  console.log("Admin Created");
  console.log(admin);

  process.exit();
}

createAdmin().catch(console.error);