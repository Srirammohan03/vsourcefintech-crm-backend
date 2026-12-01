ALTER TABLE "GalleryCategory"
ADD COLUMN "isPublished" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "GalleryGroup"
ADD COLUMN "overlayTitle" TEXT NOT NULL DEFAULT 'SUCCESS OF VSOURCE',
ADD COLUMN "overlaySubtitle" TEXT NOT NULL DEFAULT 'TRUSTED BY 100000+ STUDENTS';

CREATE TABLE "OfficeLocation" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfficeLocation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfficeImageCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "locationId" INTEGER NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfficeImageCategory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfficeImage" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "image" TEXT NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfficeImage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OfficeLocation_name_key" ON "OfficeLocation"("name");
CREATE INDEX "OfficeLocation_isPublished_displayOrder_idx"
ON "OfficeLocation"("isPublished", "displayOrder");
CREATE UNIQUE INDEX "OfficeImageCategory_locationId_name_key"
ON "OfficeImageCategory"("locationId", "name");
CREATE INDEX "OfficeImageCategory_locationId_displayOrder_idx"
ON "OfficeImageCategory"("locationId", "displayOrder");
CREATE INDEX "OfficeImage_categoryId_displayOrder_idx"
ON "OfficeImage"("categoryId", "displayOrder");

ALTER TABLE "OfficeImageCategory"
ADD CONSTRAINT "OfficeImageCategory_locationId_fkey"
FOREIGN KEY ("locationId") REFERENCES "OfficeLocation"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OfficeImage"
ADD CONSTRAINT "OfficeImage_categoryId_fkey"
FOREIGN KEY ("categoryId") REFERENCES "OfficeImageCategory"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
