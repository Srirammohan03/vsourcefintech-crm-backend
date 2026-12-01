require("dotenv").config();

const prisma = require("../prismaClient");

const team = [
  ["Mr. MOHAMMED MUSTAFA", "FOUNDER", "VSOURCE COMPANY", "imgi_6_1698599558.jpg"],
  ["Mr. NAGENDER RAO", "MANAGING DIRECTOR", "12 YEARS WITH VSOURCE", "imgi_7_1742728530.jpg"],
  ["Mr. CHARAN TEJA", "CEO", "8 YEARS WITH VSOURCE", "imgi_8_1742879268.jpg"],
  ["Mr. Y RANJITH", "CFO", "12 YEARS WITH VSOURCE", "imgi_9_1698845224.jpg"],
  ["Mr. SHAIK YASIN", "EXECUTIVE DIRECTOR", "8 YEARS WITH VSOURCE", "imgi_10_1742793595.jpg"],
  ["Mr. AKRAM", "DIRECTOR, ADMISSIONS", "12 YEARS WITH VSOURCE", "imgi_11_1746726161.jpg"],
  ["Mr. SATYAM TOMER", "CHEIF TECHNICAL OFFICER", "12 YEARS WITH VSOURCE", "imgi_12_1659255847.jpg"],
  ["Mr. VIRENDRA SINGH", "VICE PRESIDENT", "VSOURCE COMPANY", "imgi_13_1633425065.jpg"],
  ["Mr. VIJAY KUMAR", "CHIEF ADVISOR", "VSOURCE GROUP", "imgi_14_1681479951.jpg"],
  ["Mr. ARUN", "CHEIF OPERATING OFFICER", "10 YEARS WITH VSOURCE", "1653732726.jpg"],
  ["Mr. TEJESH NAIDU", "DIRECTOR, OPERATIONS", "VSOURCE COMPANY", "imgi_16_1698838414.jpg"],
  ["Mr. RAJASHEKAR", "DIRECTOR, EDUCATION", "9 YEARS WITH VSOURCE", "imgi_18_1653732679.jpg"],
  ["Mr. HABIB", "DIRECTOR, MARKETING", "10 YEARS WITH VSOURCE", "imgi_17_1746727815.jpg"],
  ["Mr. MOULALI", "DIRECTOR, FINTECH", "", "imgi_19_1746799571.jpg"],
  ["Dr. GIORGI MIKADZE", "DIRECTOR, SERVICES. LLC", "GEORGIA", "imgi_21_1653732920.jpg"],
  ["Dr. MARIAM KANDELAKI", "DIRECTOR, STUDENT WELFARE", "GEORGIA", "imgi_22_1742967303.jpg"],
  ["Mr. SREENATH REDDY", "DIRECTOR, ADMINISTRATION", "VSOURCE COMPANY", "imgi_23_1698835988.jpg"],
  ["Ms. K CHAITHANYA", "HR", "VSOURCE COMPANY", "imgi_24_1742794381.jpg"],
  ["Ms. RADHA", "BRANCH MANAGER", "Bengaluru", "imgi_35_1653733108.jpg"],
  ["Mr. SRINIVAS CHOWDARY", "BRANCH MANAGER", "Tirupati", "imgi_29_1742733198.jpg"],
  ["Mr. SRINADH YADAV", "BRANCH MANAGER", "VIJAYAWADA", "imgi_30_1706010104.jpg"],
  ["Mrs. TAKO", "ADMINISTRATION", "GEORGIA", "imgi_37_1742967370.jpg"],
  ["Mr. ZAZA", "ADMINISTRATION", "GEORGIA", "imgi_38_1702987001.jpg"],
  ["Ms. NINO", "ADMINISTRATION", "GEORGIA", "imgi_40_1742967444.jpg"],
  ["Mr. DIMITRILP", "ADMINISTRATION", "GEORGIA", "imgi_41_1703151553.jpg"],
  ["Mr. ALEKSANDRE", "ACCOUNTANT", "GEORGIA", "imgi_39_1653732858.jpg"],
];

async function seedManagementTeam() {
  const existingCount = await prisma.managementTeamMember.count();
  if (existingCount > 0) {
    console.log("Management team already has records; leaving them unchanged");
    return;
  }

  await prisma.managementTeamMember.createMany({
    data: team.map(([name, designation, department, image], displayOrder) => ({
      name,
      designation,
      department,
      experience: "",
      location: "",
      image: `legacy:${image}`,
      displayOrder,
      isPublished: true,
    })),
  });
  console.log(`Seeded ${team.length} existing management team members`);
}

seedManagementTeam()
  .catch((error) => {
    console.error("Failed to seed management team:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
