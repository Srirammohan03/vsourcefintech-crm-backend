const prisma = require("../prismaClient");
const { removeUploadedImage, uploadedImagePath } = require("../utils/imageFiles");

function positiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function parseBoolean(value) {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return undefined;
}

function displayOrder(value) {
  if (value === undefined || value === "") return undefined;
  const order = Number(value);
  return Number.isInteger(order) && order >= 0 ? order : null;
}

function parseIds(value) {
  if (!Array.isArray(value) || value.length === 0) return null;
  const ids = value.map(Number);
  return ids.every((id) => Number.isInteger(id) && id > 0) &&
    new Set(ids).size === ids.length
    ? ids
    : null;
}

function uploadedTitle(file) {
  return String(file.originalname || "Office image").replace(/\.[^.]+$/, "").trim();
}

async function cleanupFiles(files) {
  const results = await Promise.allSettled(
    files.map((file) => removeUploadedImage(uploadedImagePath(file, "gallery")))
  );
  results
    .filter((result) => result.status === "rejected")
    .forEach((result) =>
      console.error("Failed to clean up uploaded office image:", result.reason)
    );
}

async function cleanupImages(images) {
  const results = await Promise.allSettled(images.map((image) => removeUploadedImage(image)));
  results
    .filter((result) => result.status === "rejected")
    .forEach((result) =>
      console.error("Failed to remove deleted office image:", result.reason)
    );
}

async function getLocations(_req, res) {
  try {
    const locations = await prisma.officeLocation.findMany({
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
      include: {
        categories: {
          orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
          include: { images: { orderBy: [{ displayOrder: "asc" }, { id: "asc" }] } },
        },
      },
    });
    return res.json(locations);
  } catch (error) {
    console.error("Failed to load office gallery:", error);
    return res.status(500).json({ message: "Failed to load office gallery" });
  }
}

async function createLocation(req, res) {
  const name = String(req.body.name || "").trim();
  const isPublished = parseBoolean(req.body.isPublished);
  const order = displayOrder(req.body.displayOrder);
  if (!name) return res.status(400).json({ message: "Location name is required" });
  if (
    (req.body.isPublished !== undefined && isPublished === undefined) ||
    order === null
  ) {
    return res.status(400).json({ message: "Invalid office location details" });
  }

  try {
    const maximum = await prisma.officeLocation.aggregate({ _max: { displayOrder: true } });
    const location = await prisma.officeLocation.create({
      data: {
        name,
        isPublished: isPublished ?? false,
        displayOrder: order ?? (maximum._max.displayOrder ?? -1) + 1,
      },
      include: { categories: true },
    });
    return res.status(201).json(location);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ message: "An office location with this name already exists" });
    }
    console.error("Failed to create office location:", error);
    return res.status(500).json({ message: "Failed to create office location" });
  }
}

async function updateLocation(req, res) {
  const id = positiveId(req.params.id);
  const name = req.body.name === undefined ? undefined : String(req.body.name).trim();
  const isPublished = parseBoolean(req.body.isPublished);
  const order = displayOrder(req.body.displayOrder);
  if (!id) return res.status(400).json({ message: "Invalid office location ID" });
  if (name !== undefined && !name) return res.status(400).json({ message: "Location name cannot be empty" });
  if (
    (req.body.isPublished !== undefined && isPublished === undefined) ||
    order === null
  ) {
    return res.status(400).json({ message: "Invalid office location details" });
  }

  try {
    const location = await prisma.officeLocation.update({
      where: { id },
      data: {
        ...(name === undefined ? {} : { name }),
        ...(isPublished === undefined ? {} : { isPublished }),
        ...(order === undefined ? {} : { displayOrder: order }),
      },
      include: {
        categories: {
          orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
          include: { images: { orderBy: [{ displayOrder: "asc" }, { id: "asc" }] } },
        },
      },
    });
    return res.json(location);
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ message: "Office location not found" });
    if (error.code === "P2002") {
      return res.status(409).json({ message: "An office location with this name already exists" });
    }
    console.error("Failed to update office location:", error);
    return res.status(500).json({ message: "Failed to update office location" });
  }
}

async function deleteLocation(req, res) {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid office location ID" });
  try {
    const location = await prisma.officeLocation.findUnique({
      where: { id },
      include: { categories: { include: { images: { select: { image: true } } } } },
    });
    if (!location) return res.status(404).json({ message: "Office location not found" });
    await prisma.officeLocation.delete({ where: { id } });
    await cleanupImages(
      location.categories.flatMap((category) => category.images.map((image) => image.image))
    );
    return res.json({ message: "Office location deleted" });
  } catch (error) {
    console.error("Failed to delete office location:", error);
    return res.status(500).json({ message: "Failed to delete office location" });
  }
}

async function reorderLocations(req, res) {
  const ids = parseIds(req.body.ids);
  if (!ids) return res.status(400).json({ message: "Provide ordered office location IDs" });
  try {
    const existing = await prisma.officeLocation.findMany({ select: { id: true } });
    if (existing.length !== ids.length || existing.some(({ id }) => !ids.includes(id))) {
      return res.status(409).json({ message: "Location order is out of date; refresh and try again" });
    }
    await prisma.$transaction(
      ids.map((id, displayOrder) =>
        prisma.officeLocation.update({ where: { id }, data: { displayOrder } })
      )
    );
    return res.json({ message: "Office location order saved" });
  } catch (error) {
    console.error("Failed to reorder office locations:", error);
    return res.status(500).json({ message: "Failed to reorder office locations" });
  }
}

async function createCategory(req, res) {
  const locationId = positiveId(req.params.locationId);
  const name = String(req.body.name || "").trim();
  const isPublished = parseBoolean(req.body.isPublished);
  const order = displayOrder(req.body.displayOrder);
  if (!locationId || !name) {
    return res.status(400).json({ message: "Select a location and provide a category name" });
  }
  if (
    (req.body.isPublished !== undefined && isPublished === undefined) ||
    order === null
  ) {
    return res.status(400).json({ message: "Invalid office category details" });
  }
  try {
    const location = await prisma.officeLocation.findUnique({ where: { id: locationId } });
    if (!location) return res.status(404).json({ message: "Office location not found" });
    const duplicate = await prisma.officeImageCategory.findFirst({
      where: { locationId, name: { equals: name, mode: "insensitive" } },
    });
    if (duplicate) return res.status(409).json({ message: "This category already exists at the location" });
    const maximum = await prisma.officeImageCategory.aggregate({
      where: { locationId },
      _max: { displayOrder: true },
    });
    const category = await prisma.officeImageCategory.create({
      data: {
        locationId,
        name,
        isPublished: isPublished ?? false,
        displayOrder: order ?? (maximum._max.displayOrder ?? -1) + 1,
      },
      include: { images: true },
    });
    return res.status(201).json(category);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ message: "This category already exists at the location" });
    }
    console.error("Failed to create office image category:", error);
    return res.status(500).json({ message: "Failed to create office image category" });
  }
}

async function updateCategory(req, res) {
  const id = positiveId(req.params.id);
  const name = req.body.name === undefined ? undefined : String(req.body.name).trim();
  const isPublished = parseBoolean(req.body.isPublished);
  const order = displayOrder(req.body.displayOrder);
  if (!id) return res.status(400).json({ message: "Invalid office category ID" });
  if (name !== undefined && !name) return res.status(400).json({ message: "Category name cannot be empty" });
  if (
    (req.body.isPublished !== undefined && isPublished === undefined) ||
    order === null
  ) {
    return res.status(400).json({ message: "Invalid office category details" });
  }
  try {
    const existing = await prisma.officeImageCategory.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: "Office category not found" });
    if (name !== undefined) {
      const duplicate = await prisma.officeImageCategory.findFirst({
        where: {
          id: { not: id },
          locationId: existing.locationId,
          name: { equals: name, mode: "insensitive" },
        },
      });
      if (duplicate) return res.status(409).json({ message: "This category already exists at the location" });
    }
    const category = await prisma.officeImageCategory.update({
      where: { id },
      data: {
        ...(name === undefined ? {} : { name }),
        ...(isPublished === undefined ? {} : { isPublished }),
        ...(order === undefined ? {} : { displayOrder: order }),
      },
      include: { images: { orderBy: [{ displayOrder: "asc" }, { id: "asc" }] } },
    });
    return res.json(category);
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ message: "Office category not found" });
    if (error.code === "P2002") {
      return res.status(409).json({ message: "This category already exists at the location" });
    }
    console.error("Failed to update office category:", error);
    return res.status(500).json({ message: "Failed to update office category" });
  }
}

async function deleteCategory(req, res) {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid office category ID" });
  try {
    const category = await prisma.officeImageCategory.findUnique({
      where: { id },
      include: { images: { select: { image: true } } },
    });
    if (!category) return res.status(404).json({ message: "Office category not found" });
    await prisma.officeImageCategory.delete({ where: { id } });
    await cleanupImages(category.images.map((image) => image.image));
    return res.json({ message: "Office category deleted" });
  } catch (error) {
    console.error("Failed to delete office category:", error);
    return res.status(500).json({ message: "Failed to delete office category" });
  }
}

async function reorderCategories(req, res) {
  const locationId = positiveId(req.body.locationId);
  const ids = parseIds(req.body.ids);
  if (!locationId || !ids) {
    return res.status(400).json({ message: "Provide a location and its ordered category IDs" });
  }
  try {
    const existing = await prisma.officeImageCategory.findMany({
      where: { locationId },
      select: { id: true },
    });
    if (existing.length !== ids.length || existing.some(({ id }) => !ids.includes(id))) {
      return res.status(409).json({ message: "Category order is out of date; refresh and try again" });
    }
    await prisma.$transaction(
      ids.map((id, displayOrder) =>
        prisma.officeImageCategory.update({ where: { id }, data: { displayOrder } })
      )
    );
    return res.json({ message: "Office category order saved" });
  } catch (error) {
    console.error("Failed to reorder office categories:", error);
    return res.status(500).json({ message: "Failed to reorder office categories" });
  }
}

async function addImages(req, res) {
  const categoryId = positiveId(req.params.categoryId);
  const files = req.files || [];
  if (!categoryId || files.length === 0) {
    await cleanupFiles(files);
    return res.status(400).json({ message: "Select an office category and at least one image" });
  }
  try {
    const category = await prisma.officeImageCategory.findUnique({ where: { id: categoryId } });
    if (!category) {
      await cleanupFiles(files);
      return res.status(404).json({ message: "Office category not found" });
    }
    const maximum = await prisma.officeImage.aggregate({
      where: { categoryId },
      _max: { displayOrder: true },
    });
    const nextOrder = (maximum._max.displayOrder ?? -1) + 1;
    await prisma.officeImage.createMany({
      data: files.map((file, index) => ({
        title: uploadedTitle(file),
        image: uploadedImagePath(file, "gallery"),
        categoryId,
        displayOrder: nextOrder + index,
      })),
    });
    const images = await prisma.officeImage.findMany({
      where: { categoryId },
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    return res.status(201).json(images);
  } catch (error) {
    await cleanupFiles(files);
    console.error("Failed to add office images:", error);
    return res.status(500).json({ message: "Failed to add office images" });
  }
}

async function updateImage(req, res) {
  const id = positiveId(req.params.id);
  const { title, description } = req.body;
  const isPublished = parseBoolean(req.body.isPublished);
  const order = displayOrder(req.body.displayOrder);
  if (!id) {
    if (req.file) await cleanupFiles([req.file]);
    return res.status(400).json({ message: "Invalid office image ID" });
  }
  if (
    (title !== undefined && !String(title).trim()) ||
    (req.body.isPublished !== undefined && isPublished === undefined) ||
    order === null
  ) {
    if (req.file) await cleanupFiles([req.file]);
    return res.status(400).json({ message: "Invalid office image details" });
  }
  try {
    const existing = await prisma.officeImage.findUnique({ where: { id } });
    if (!existing) {
      if (req.file) await cleanupFiles([req.file]);
      return res.status(404).json({ message: "Office image not found" });
    }
    const updated = await prisma.officeImage.update({
      where: { id },
      data: {
        ...(title === undefined ? {} : { title: String(title).trim() }),
        ...(description === undefined ? {} : { description: String(description).trim() }),
        ...(isPublished === undefined ? {} : { isPublished }),
        ...(order === undefined ? {} : { displayOrder: order }),
        ...(req.file ? { image: uploadedImagePath(req.file, "gallery") } : {}),
      },
    });
    if (req.file && existing.image !== updated.image) await cleanupImages([existing.image]);
    return res.json(updated);
  } catch (error) {
    if (req.file) await cleanupFiles([req.file]);
    console.error("Failed to update office image:", error);
    return res.status(500).json({ message: "Failed to update office image" });
  }
}

async function deleteImage(req, res) {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid office image ID" });
  try {
    const image = await prisma.officeImage.findUnique({ where: { id } });
    if (!image) return res.status(404).json({ message: "Office image not found" });
    await prisma.officeImage.delete({ where: { id } });
    await cleanupImages([image.image]);
    return res.json({ message: "Office image deleted" });
  } catch (error) {
    console.error("Failed to delete office image:", error);
    return res.status(500).json({ message: "Failed to delete office image" });
  }
}

async function bulkDeleteImages(req, res) {
  const ids = parseIds(req.body.ids);
  if (!ids) return res.status(400).json({ message: "Provide unique office image IDs" });
  try {
    const images = await prisma.officeImage.findMany({
      where: { id: { in: ids } },
      select: { id: true, image: true },
    });
    if (images.length !== ids.length) {
      return res.status(404).json({ message: "One or more office images were not found" });
    }
    await prisma.officeImage.deleteMany({ where: { id: { in: ids } } });
    await cleanupImages(images.map((image) => image.image));
    return res.json({ deleted: images.length });
  } catch (error) {
    console.error("Failed to bulk delete office images:", error);
    return res.status(500).json({ message: "Failed to delete office images" });
  }
}

async function reorderImages(req, res) {
  const categoryId = positiveId(req.body.categoryId);
  const ids = parseIds(req.body.ids);
  if (!categoryId || !ids) {
    return res.status(400).json({ message: "Provide a category and its ordered image IDs" });
  }
  try {
    const existing = await prisma.officeImage.findMany({
      where: { categoryId },
      select: { id: true },
    });
    if (existing.length !== ids.length || existing.some(({ id }) => !ids.includes(id))) {
      return res.status(409).json({ message: "Image order is out of date; refresh and try again" });
    }
    await prisma.$transaction(
      ids.map((id, displayOrder) =>
        prisma.officeImage.update({ where: { id }, data: { displayOrder } })
      )
    );
    return res.json({ message: "Office image order saved" });
  } catch (error) {
    console.error("Failed to reorder office images:", error);
    return res.status(500).json({ message: "Failed to reorder office images" });
  }
}

module.exports = {
  getLocations,
  createLocation,
  updateLocation,
  deleteLocation,
  reorderLocations,
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
  addImages,
  updateImage,
  deleteImage,
  bulkDeleteImages,
  reorderImages,
};
