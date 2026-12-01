require("dotenv").config();

const prisma = require("../prismaClient");

const defaultCategories = [
  ["Photos", 0],
  ["Students", 1],
  ["Student Success", 2],
  ["Our Office", 3],
];
const defaultOfficeLocations = ["Dilsukhnagar", "JNTU", "Vijayawada"];
const defaultOfficeCategories = [
  "Counseling Area",
  "Application Processing - UK",
  "Cafeteria",
];

function categoryName(legacyCategory) {
  if (legacyCategory === "photos") return "Photos";
  if (legacyCategory === "student_success") return "Student Success";
  return String(legacyCategory || "Other").replace(/[_-]+/g, " ");
}

async function migrateGalleryGroups() {
  await prisma.$transaction(async (transaction) => {
    for (const [name, displayOrder] of defaultCategories) {
      await transaction.galleryCategory.upsert({
        where: { name },
        create: { name, displayOrder, isSystem: true, isPublished: true },
        update: { displayOrder, isSystem: true },
      });
    }

    for (const [locationOrder, name] of defaultOfficeLocations.entries()) {
      const location = await transaction.officeLocation.upsert({
        where: { name },
        create: { name, displayOrder: locationOrder, isPublished: true },
        update: {},
      });
      for (const [categoryOrder, categoryName] of defaultOfficeCategories.entries()) {
        await transaction.officeImageCategory.upsert({
          where: {
            locationId_name: { locationId: location.id, name: categoryName },
          },
          create: {
            locationId: location.id,
            name: categoryName,
            displayOrder: categoryOrder,
            isPublished: true,
          },
          update: {},
        });
      }
    }

    const columns = await transaction.$queryRaw`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'GalleryImage'
        AND column_name = 'category'
    `;
    if (columns.length === 0) {
      console.log("Default gallery categories are ready; no legacy category column remains");
      return;
    }

    const legacyImages = await transaction.$queryRaw`
      SELECT id, category
      FROM "GalleryImage"
      WHERE "groupId" IS NULL
      ORDER BY "displayOrder" ASC, id ASC
    `;
    const legacyCategories = [...new Set(legacyImages.map((image) => image.category))];

    for (const legacyCategory of legacyCategories) {
      const name = categoryName(legacyCategory);
      const category = await transaction.galleryCategory.upsert({
        where: { name },
        create: { name, displayOrder: 3, isSystem: false },
        update: {},
      });
      const imageIds = legacyImages
        .filter((image) => image.category === legacyCategory)
        .map((image) => image.id);

      const group = await transaction.galleryGroup.create({
        data: {
          name: `Imported ${name} images`,
          categoryId: category.id,
          isVisible: true,
          isPublished: true,
          displayOrder: 0,
        },
      });

      await transaction.galleryImage.updateMany({
        where: { id: { in: imageIds } },
        data: { groupId: group.id },
      });
    }

    console.log(`Migrated ${legacyImages.length} existing gallery images`);
  });
}

migrateGalleryGroups()
  .catch((error) => {
    console.error("Failed to migrate gallery groups:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
