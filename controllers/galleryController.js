const prisma = require("../prismaClient");
const { removeUploadedImage, uploadedImagePath } = require("../utils/imageFiles");

function parseBoolean(value) {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return undefined;
}

function parsePositiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function parseDisplayOrder(value) {
  if (value === undefined || value === "") return undefined;
  const displayOrder = Number(value);
  return Number.isInteger(displayOrder) && displayOrder >= 0
    ? displayOrder
    : null;
}

function parseIds(value) {
  if (!Array.isArray(value) || value.length === 0) return null;
  const ids = value.map(Number);
  return ids.every((id) => Number.isInteger(id) && id > 0) &&
    new Set(ids).size === ids.length
    ? ids
    : null;
}

function imageTitle(file) {
  return String(file.originalname || "Gallery image").replace(/\.[^.]+$/, "").trim();
}

async function removeUploadedFiles(files) {
  const results = await Promise.allSettled(
    files.map((file) => removeUploadedImage(uploadedImagePath(file, "gallery")))
  );
  results
    .filter((result) => result.status === "rejected")
    .forEach((result) =>
      console.error("Failed to clean up uploaded gallery image:", result.reason)
    );
}

async function removeStoredImages(images) {
  const results = await Promise.allSettled(images.map(removeUploadedImage));
  results
    .filter((result) => result.status === "rejected")
    .forEach((result) =>
      console.error("Failed to clean up deleted gallery image:", result.reason)
    );
}

async function getPublicGallery(_req, res) {
  try {
    const [categories, groups, locations] = await prisma.$transaction([
      prisma.galleryCategory.findMany({
        where: { isPublished: true },
        orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
        select: { id: true, name: true, displayOrder: true, isPublished: true },
      }),
      prisma.galleryGroup.findMany({
        where: {
          isVisible: true,
          isPublished: true,
          category: { isPublished: true },
        },
        orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
        include: {
          category: { select: { id: true, name: true } },
          images: {
            where: { isVisible: true, isPublished: true },
            orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
          },
        },
      }),
      prisma.officeLocation.findMany({
        where: { isPublished: true },
        orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
        include: {
          categories: {
            where: { isPublished: true },
            orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
            include: {
              images: {
                where: { isPublished: true },
                orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
              },
            },
          },
        },
      }),
    ]);
    return res.json({ categories, groups, locations });
  } catch (error) {
    console.error("Failed to load public gallery:", error);
    return res.status(500).json({ message: "Failed to load gallery" });
  }
}

async function getGalleryCategories(_req, res) {
  try {
    const categories = await prisma.galleryCategory.findMany({
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
      include: { _count: { select: { groups: true } } },
    });
    return res.json(categories);
  } catch (error) {
    console.error("Failed to load gallery categories:", error);
    return res.status(500).json({ message: "Failed to load gallery categories" });
  }
}

async function createGalleryCategory(req, res) {
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ message: "Category name is required" });

  try {
    const duplicate = await prisma.galleryCategory.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
    });
    if (duplicate) {
      return res.status(409).json({ message: "A category with this name already exists" });
    }

    const maximum = await prisma.galleryCategory.aggregate({
      _max: { displayOrder: true },
    });
    const category = await prisma.galleryCategory.create({
      data: {
        name,
        displayOrder: (maximum._max.displayOrder ?? -1) + 1,
      },
    });
    return res.status(201).json(category);
  } catch (error) {
    console.error("Failed to create gallery category:", error);
    return res.status(500).json({ message: "Failed to create gallery category" });
  }
}

async function updateGalleryCategory(req, res) {
  const id = parsePositiveId(req.params.id);
  const name = req.body.name === undefined ? undefined : String(req.body.name).trim();
  const isPublished = parseBoolean(req.body.isPublished);
  const displayOrder = parseDisplayOrder(req.body.displayOrder);
  const overlayTitle = String(req.body.overlayTitle || "SUCCESS OF VSOURCE").trim();
  const overlaySubtitle = String(
    req.body.overlaySubtitle || "TRUSTED BY 100000+ STUDENTS"
  ).trim();
  if (!id) return res.status(400).json({ message: "Invalid gallery category ID" });
  if (name !== undefined && !name) {
    return res.status(400).json({ message: "Category name cannot be empty" });
  }
  if (
    (req.body.isPublished !== undefined && isPublished === undefined) ||
    displayOrder === null
  ) {
    return res.status(400).json({ message: "Invalid gallery category details" });
  }

  try {
    const existing = await prisma.galleryCategory.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: "Gallery category not found" });
    if (existing.isSystem && name !== undefined && name !== existing.name) {
      return res.status(409).json({ message: "Default gallery category names cannot be changed" });
    }
    if (name !== undefined) {
      const duplicate = await prisma.galleryCategory.findFirst({
        where: { id: { not: id }, name: { equals: name, mode: "insensitive" } },
      });
      if (duplicate) {
        return res.status(409).json({ message: "A category with this name already exists" });
      }
    }

    const category = await prisma.galleryCategory.update({
      where: { id },
      data: {
        ...(name === undefined ? {} : { name }),
        ...(isPublished === undefined ? {} : { isPublished }),
        ...(displayOrder === undefined ? {} : { displayOrder }),
      },
    });
    return res.json(category);
  } catch (error) {
    console.error("Failed to update gallery category:", error);
    return res.status(500).json({ message: "Failed to update gallery category" });
  }
}

async function reorderGalleryCategories(req, res) {
  const ids = parseIds(req.body.ids);
  if (!ids) return res.status(400).json({ message: "Provide ordered gallery category IDs" });

  try {
    const existing = await prisma.galleryCategory.findMany({ select: { id: true } });
    if (existing.length !== ids.length || existing.some(({ id }) => !ids.includes(id))) {
      return res.status(409).json({ message: "Category order is out of date; refresh and try again" });
    }

    await prisma.$transaction(
      ids.map((id, displayOrder) =>
        prisma.galleryCategory.update({ where: { id }, data: { displayOrder } })
      )
    );
    return res.json({ message: "Gallery category order saved" });
  } catch (error) {
    console.error("Failed to reorder gallery categories:", error);
    return res.status(500).json({ message: "Failed to reorder gallery categories" });
  }
}

async function deleteGalleryCategory(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid gallery category ID" });

  try {
    const category = await prisma.galleryCategory.findUnique({
      where: { id },
      include: { _count: { select: { groups: true } } },
    });
    if (!category) return res.status(404).json({ message: "Gallery category not found" });
    if (category.isSystem) {
      return res.status(409).json({ message: "Default gallery categories cannot be deleted" });
    }
    if (category._count.groups > 0) {
      return res.status(409).json({
        message: "Move or delete this category's groups before deleting the category",
      });
    }

    await prisma.galleryCategory.delete({ where: { id } });
    return res.json({ message: "Gallery category deleted" });
  } catch (error) {
    console.error("Failed to delete gallery category:", error);
    return res.status(500).json({ message: "Failed to delete gallery category" });
  }
}

async function getGalleryGroups(req, res) {
  const categoryId =
    req.query.categoryId === undefined ? undefined : parsePositiveId(req.query.categoryId);
  if (req.query.categoryId !== undefined && !categoryId) {
    return res.status(400).json({ message: "Invalid gallery category ID" });
  }
  const search = String(req.query.search || "").trim();

  try {
    const groups = await prisma.galleryGroup.findMany({
      where: {
        ...(categoryId ? { categoryId } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                {
                  images: {
                    some: {
                      OR: [
                        { title: { contains: search, mode: "insensitive" } },
                        { description: { contains: search, mode: "insensitive" } },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ categoryId: "asc" }, { displayOrder: "asc" }, { id: "asc" }],
      include: {
        category: { select: { id: true, name: true } },
        images: { orderBy: [{ displayOrder: "asc" }, { id: "asc" }] },
      },
    });
    return res.json(groups);
  } catch (error) {
    console.error("Failed to load gallery groups:", error);
    return res.status(500).json({ message: "Failed to load gallery groups" });
  }
}

async function createGalleryGroup(req, res) {
  const files = req.files || [];
  const name = String(req.body.name || "").trim();
  const categoryId = parsePositiveId(req.body.categoryId);
  const isVisible = parseBoolean(req.body.isVisible);
  const isPublished = parseBoolean(req.body.isPublished);
  const displayOrder = parseDisplayOrder(req.body.displayOrder);
  const overlayTitle = String(req.body.overlayTitle || "SUCCESS OF VSOURCE").trim();
  const overlaySubtitle = String(
    req.body.overlaySubtitle || "TRUSTED BY 100000+ STUDENTS"
  ).trim();

  if (!name || !categoryId) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: "Group name and category are required" });
  }
  if (!overlayTitle || !overlaySubtitle || overlayTitle.length > 160 || overlaySubtitle.length > 160) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: "Student Success overlay text must be 1 to 160 characters" });
  }
  if (
    (req.body.isVisible !== undefined && isVisible === undefined) ||
    (req.body.isPublished !== undefined && isPublished === undefined) ||
    displayOrder === null
  ) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: "Invalid gallery group details" });
  }

  try {
    const category = await prisma.galleryCategory.findUnique({ where: { id: categoryId } });
    if (!category) {
      await removeUploadedFiles(files);
      return res.status(404).json({ message: "Gallery category not found" });
    }

    const group = await prisma.$transaction(async (transaction) => {
      const maximum = await transaction.galleryGroup.aggregate({
        where: { categoryId },
        _max: { displayOrder: true },
      });
      const created = await transaction.galleryGroup.create({
        data: {
          name,
          categoryId,
          overlayTitle,
          overlaySubtitle,
          isVisible: isVisible ?? true,
          isPublished: isPublished ?? false,
          displayOrder: displayOrder ?? (maximum._max.displayOrder ?? -1) + 1,
        },
      });

      if (files.length > 0) {
        await transaction.galleryImage.createMany({
          data: files.map((file, index) => ({
            title: imageTitle(file),
            image: uploadedImagePath(file, "gallery"),
            groupId: created.id,
            displayOrder: index,
            isPublished: false,
          })),
        });
      }

      return transaction.galleryGroup.findUnique({
        where: { id: created.id },
        include: {
          category: { select: { id: true, name: true } },
          images: { orderBy: [{ displayOrder: "asc" }, { id: "asc" }] },
        },
      });
    });

    return res.status(201).json(group);
  } catch (error) {
    await removeUploadedFiles(files);
    console.error("Failed to create gallery group:", error);
    return res.status(500).json({ message: "Failed to create gallery group" });
  }
}

async function updateGalleryGroup(req, res) {
  const id = parsePositiveId(req.params.id);
  const { name } = req.body;
  const categoryId =
    req.body.categoryId === undefined ? undefined : parsePositiveId(req.body.categoryId);
  const isVisible = parseBoolean(req.body.isVisible);
  const isPublished = parseBoolean(req.body.isPublished);
  const displayOrder = parseDisplayOrder(req.body.displayOrder);
  const overlayTitle =
    req.body.overlayTitle === undefined ? undefined : String(req.body.overlayTitle).trim();
  const overlaySubtitle =
    req.body.overlaySubtitle === undefined ? undefined : String(req.body.overlaySubtitle).trim();

  if (!id) return res.status(400).json({ message: "Invalid gallery group ID" });
  if (name !== undefined && !String(name).trim()) {
    return res.status(400).json({ message: "Group name cannot be empty" });
  }
  if (
    (req.body.categoryId !== undefined && !categoryId) ||
    (req.body.isVisible !== undefined && isVisible === undefined) ||
    (req.body.isPublished !== undefined && isPublished === undefined) ||
    (overlayTitle !== undefined && (!overlayTitle || overlayTitle.length > 160)) ||
    (overlaySubtitle !== undefined && (!overlaySubtitle || overlaySubtitle.length > 160)) ||
    displayOrder === null
  ) {
    return res.status(400).json({ message: "Invalid gallery group details" });
  }

  try {
    const existing = await prisma.galleryGroup.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: "Gallery group not found" });
    if (categoryId !== undefined) {
      const category = await prisma.galleryCategory.findUnique({ where: { id: categoryId } });
      if (!category) return res.status(404).json({ message: "Gallery category not found" });
    }

    let order = displayOrder;
    if (categoryId !== undefined && categoryId !== existing.categoryId && order === undefined) {
      const maximum = await prisma.galleryGroup.aggregate({
        where: { categoryId },
        _max: { displayOrder: true },
      });
      order = (maximum._max.displayOrder ?? -1) + 1;
    }

    const group = await prisma.galleryGroup.update({
      where: { id },
      data: {
        ...(name === undefined ? {} : { name: String(name).trim() }),
        ...(categoryId === undefined ? {} : { categoryId }),
        ...(isVisible === undefined ? {} : { isVisible }),
        ...(isPublished === undefined ? {} : { isPublished }),
        ...(order === undefined ? {} : { displayOrder: order }),
        ...(overlayTitle === undefined ? {} : { overlayTitle }),
        ...(overlaySubtitle === undefined ? {} : { overlaySubtitle }),
      },
      include: {
        category: { select: { id: true, name: true } },
        images: { orderBy: [{ displayOrder: "asc" }, { id: "asc" }] },
      },
    });
    return res.json(group);
  } catch (error) {
    console.error("Failed to update gallery group:", error);
    return res.status(500).json({ message: "Failed to update gallery group" });
  }
}

async function deleteGalleryGroup(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid gallery group ID" });

  try {
    const group = await prisma.galleryGroup.findUnique({
      where: { id },
      include: { images: { select: { image: true } } },
    });
    if (!group) return res.status(404).json({ message: "Gallery group not found" });

    await prisma.galleryGroup.delete({ where: { id } });
    const results = await Promise.allSettled(
      group.images.map((image) => removeUploadedImage(image.image))
    );
    results
      .filter((result) => result.status === "rejected")
      .forEach((result) =>
        console.error("Failed to remove a deleted gallery image file:", result.reason)
      );
    return res.json({ message: "Gallery group deleted" });
  } catch (error) {
    console.error("Failed to delete gallery group:", error);
    return res.status(500).json({ message: "Failed to delete gallery group" });
  }
}

async function bulkDeleteGalleryGroups(req, res) {
  const ids = parseIds(req.body.ids);
  if (!ids) return res.status(400).json({ message: "Provide unique gallery group IDs" });

  try {
    const groups = await prisma.galleryGroup.findMany({
      where: { id: { in: ids } },
      include: { images: { select: { image: true } } },
    });
    if (groups.length !== ids.length) {
      return res.status(404).json({ message: "One or more gallery groups were not found" });
    }

    await prisma.galleryGroup.deleteMany({ where: { id: { in: ids } } });
    await removeStoredImages(groups.flatMap((group) => group.images.map((image) => image.image)));
    return res.json({ deleted: groups.length });
  } catch (error) {
    console.error("Failed to bulk delete gallery groups:", error);
    return res.status(500).json({ message: "Failed to delete gallery groups" });
  }
}

async function reorderGalleryGroups(req, res) {
  const categoryId = parsePositiveId(req.body.categoryId);
  const ids = parseIds(req.body.ids);
  if (!categoryId || !ids) {
    return res.status(400).json({ message: "Provide a category and its ordered group IDs" });
  }

  try {
    const existing = await prisma.galleryGroup.findMany({
      where: { categoryId },
      select: { id: true },
    });
    if (
      existing.length !== ids.length ||
      existing.some((group) => !ids.includes(group.id))
    ) {
      return res.status(409).json({ message: "Group order is out of date; refresh and try again" });
    }

    await prisma.$transaction(
      ids.map((id, displayOrder) =>
        prisma.galleryGroup.update({ where: { id }, data: { displayOrder } })
      )
    );
    return res.json({ message: "Gallery group order saved" });
  } catch (error) {
    console.error("Failed to reorder gallery groups:", error);
    return res.status(500).json({ message: "Failed to reorder gallery groups" });
  }
}

async function addGalleryImages(req, res) {
  const groupId = parsePositiveId(req.params.id);
  const files = req.files || [];
  if (!groupId || files.length === 0) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: "Select a gallery group and at least one image" });
  }

  try {
    const group = await prisma.galleryGroup.findUnique({ where: { id: groupId } });
    if (!group) {
      await removeUploadedFiles(files);
      return res.status(404).json({ message: "Gallery group not found" });
    }

    await prisma.$transaction(async (transaction) => {
      const maximum = await transaction.galleryImage.aggregate({
        where: { groupId },
        _max: { displayOrder: true },
      });
      const nextOrder = (maximum._max.displayOrder ?? -1) + 1;
      await transaction.galleryImage.createMany({
        data: files.map((file, index) => ({
          title: imageTitle(file),
          image: uploadedImagePath(file, "gallery"),
          groupId,
          displayOrder: nextOrder + index,
          isPublished: false,
        })),
      });
    });

    const images = await prisma.galleryImage.findMany({
      where: { groupId },
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    return res.status(201).json(images);
  } catch (error) {
    await removeUploadedFiles(files);
    console.error("Failed to add gallery images:", error);
    return res.status(500).json({ message: "Failed to add gallery images" });
  }
}

async function updateGalleryImage(req, res) {
  const id = parsePositiveId(req.params.id);
  const { title, description } = req.body;
  const isVisible = parseBoolean(req.body.isVisible);
  const isPublished = parseBoolean(req.body.isPublished);
  const displayOrder = parseDisplayOrder(req.body.displayOrder);

  if (!id) {
    if (req.file) await removeUploadedImage(uploadedImagePath(req.file, "gallery"));
    return res.status(400).json({ message: "Invalid gallery image ID" });
  }
  if (
    (title !== undefined && !String(title).trim()) ||
    (req.body.isVisible !== undefined && isVisible === undefined) ||
    (req.body.isPublished !== undefined && isPublished === undefined) ||
    displayOrder === null
  ) {
    if (req.file) await removeUploadedImage(uploadedImagePath(req.file, "gallery"));
    return res.status(400).json({ message: "Invalid gallery image details" });
  }

  try {
    const existing = await prisma.galleryImage.findUnique({ where: { id } });
    if (!existing) {
      if (req.file) await removeUploadedImage(uploadedImagePath(req.file, "gallery"));
      return res.status(404).json({ message: "Gallery image not found" });
    }

    const updated = await prisma.galleryImage.update({
      where: { id },
      data: {
        ...(title === undefined ? {} : { title: String(title).trim() }),
        ...(description === undefined ? {} : { description: String(description).trim() }),
        ...(isVisible === undefined ? {} : { isVisible }),
        ...(isPublished === undefined ? {} : { isPublished }),
        ...(displayOrder === undefined ? {} : { displayOrder }),
        ...(req.file ? { image: uploadedImagePath(req.file, "gallery") } : {}),
      },
    });

    if (req.file && existing.image !== updated.image) {
      try {
        await removeUploadedImage(existing.image);
      } catch (error) {
        console.error("Failed to remove replaced gallery image:", error);
      }
    }
    return res.json(updated);
  } catch (error) {
    if (req.file) {
      await removeUploadedFiles([req.file]);
    }
    console.error("Failed to update gallery image:", error);
    return res.status(500).json({ message: "Failed to update gallery image" });
  }
}

async function deleteGalleryImage(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid gallery image ID" });

  try {
    const image = await prisma.galleryImage.findUnique({ where: { id } });
    if (!image) return res.status(404).json({ message: "Gallery image not found" });
    await prisma.galleryImage.delete({ where: { id } });
    try {
      await removeUploadedImage(image.image);
    } catch (error) {
      console.error("Failed to remove deleted gallery image file:", error);
    }
    return res.json({ message: "Gallery image deleted" });
  } catch (error) {
    console.error("Failed to delete gallery image:", error);
    return res.status(500).json({ message: "Failed to delete gallery image" });
  }
}

async function bulkDeleteGalleryImages(req, res) {
  const ids = parseIds(req.body.ids);
  if (!ids) return res.status(400).json({ message: "Provide unique gallery image IDs" });

  try {
    const images = await prisma.galleryImage.findMany({
      where: { id: { in: ids } },
      select: { id: true, image: true },
    });
    if (images.length !== ids.length) {
      return res.status(404).json({ message: "One or more gallery images were not found" });
    }

    await prisma.galleryImage.deleteMany({ where: { id: { in: ids } } });
    await removeStoredImages(images.map((image) => image.image));
    return res.json({ deleted: images.length });
  } catch (error) {
    console.error("Failed to bulk delete gallery images:", error);
    return res.status(500).json({ message: "Failed to delete gallery images" });
  }
}

async function reorderGalleryImages(req, res) {
  const groupId = parsePositiveId(req.body.groupId);
  const ids = parseIds(req.body.ids);
  if (!groupId || !ids) {
    return res.status(400).json({ message: "Provide a gallery group and its ordered image IDs" });
  }

  try {
    const existing = await prisma.galleryImage.findMany({
      where: { groupId },
      select: { id: true },
    });
    if (
      existing.length !== ids.length ||
      existing.some((image) => !ids.includes(image.id))
    ) {
      return res.status(409).json({ message: "Image order is out of date; refresh and try again" });
    }

    await prisma.$transaction(
      ids.map((id, displayOrder) =>
        prisma.galleryImage.update({ where: { id }, data: { displayOrder } })
      )
    );
    return res.json({ message: "Gallery image order saved" });
  } catch (error) {
    console.error("Failed to reorder gallery images:", error);
    return res.status(500).json({ message: "Failed to reorder gallery images" });
  }
}

module.exports = {
  getPublicGallery,
  getGalleryCategories,
  createGalleryCategory,
  updateGalleryCategory,
  deleteGalleryCategory,
  reorderGalleryCategories,
  getGalleryGroups,
  createGalleryGroup,
  updateGalleryGroup,
  deleteGalleryGroup,
  bulkDeleteGalleryGroups,
  reorderGalleryGroups,
  addGalleryImages,
  updateGalleryImage,
  deleteGalleryImage,
  bulkDeleteGalleryImages,
  reorderGalleryImages,
};
