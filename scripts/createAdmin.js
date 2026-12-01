require("dotenv").config();

const bcrypt = require("bcryptjs");
const prisma = require("../prismaClient");

async function createAdmin() {
  const email = process.env.ADMIN_EMAIL || "admin@vsource.com";
  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    throw new Error("Set ADMIN_PASSWORD before running this script");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    update: {
      password: hashedPassword,
      role: "admin",
      isActive: true,
    },
    create: {
      name: "Super Admin",
      email,
      password: hashedPassword,
      role: "admin",
    },
  });

  console.log(`Admin account ready for ${email}`);
}

createAdmin()
  .catch((error) => {
    console.error("Failed to create admin account:", error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());