const prisma = require("../prismaClient");
const { removeUploadedImage, uploadedImagePath } = require("../utils/imageFiles");

function parseBoolean(value) {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return undefined;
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

async function getPublicTeam(_req, res) {
  try {
    const members = await prisma.managementTeamMember.findMany({
      where: { isPublished: true },
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    return res.json(members);
  } catch (error) {
    console.error("Failed to load public management team:", error);
    return res.status(500).json({ message: "Failed to load management team" });
  }
}

async function getManagementTeam(req, res) {
  try {
    const search = String(req.query.search || "").trim();
    const designation = String(req.query.designation || "").trim();
    const isPublished =
      req.query.isPublished === "true"
        ? true
        : req.query.isPublished === "false"
          ? false
          : undefined;
    const where = {
      ...(designation ? { designation } : {}),
      ...(isPublished === undefined ? {} : { isPublished }),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { designation: { contains: search, mode: "insensitive" } },
              { department: { contains: search, mode: "insensitive" } },
              { experience: { contains: search, mode: "insensitive" } },
              { location: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const members = await prisma.managementTeamMember.findMany({
      where,
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    return res.json(members);
  } catch (error) {
    console.error("Failed to load management team:", error);
    return res.status(500).json({ message: "Failed to load management team" });
  }
}

async function createManagementTeamMember(req, res) {
  const {
    name,
    designation,
    department = "",
    experience = "",
    location = "",
    isPublished,
    displayOrder,
  } = req.body;
  const order = parseDisplayOrder(displayOrder);
  const published = parseBoolean(isPublished);

  if (!req.file || !String(name || "").trim() || !String(designation || "").trim()) {
    if (req.file) await removeUploadedImage(uploadedImagePath(req.file, "team"));
    return res.status(400).json({
      message: "Profile photograph, full name and designation are required",
    });
  }
  if (order === null || published === undefined) {
    await removeUploadedImage(uploadedImagePath(req.file, "team"));
    return res.status(400).json({ message: "Invalid publication status or display order" });
  }

  try {
    const nextOrder =
      order ??
      ((await prisma.managementTeamMember.aggregate({ _max: { displayOrder: true } }))._max
        .displayOrder ?? -1) + 1;
    const member = await prisma.managementTeamMember.create({
      data: {
        name: String(name).trim(),
        designation: String(designation).trim(),
        department: String(department).trim(),
        experience: String(experience).trim(),
        location: String(location).trim(),
        image: uploadedImagePath(req.file, "team"),
        displayOrder: nextOrder,
        isPublished: published,
      },
    });
    return res.status(201).json(member);
  } catch (error) {
    try {
      await removeUploadedImage(uploadedImagePath(req.file, "team"));
    } catch (cleanupError) {
      console.error("Failed to clean up uploaded team image:", cleanupError);
    }
    console.error("Failed to create management team member:", error);
    return res.status(500).json({ message: "Failed to create management team member" });
  }
}

async function updateManagementTeamMember(req, res) {
  const id = Number(req.params.id);
  const {
    name,
    designation,
    department,
    experience,
    location,
    isPublished,
    displayOrder,
  } = req.body;
  const order = parseDisplayOrder(displayOrder);
  const published = parseBoolean(isPublished);

  if (!Number.isInteger(id) || id < 1) {
    if (req.file) await removeUploadedImage(uploadedImagePath(req.file, "team"));
    return res.status(400).json({ message: "Invalid management team member ID" });
  }
  if (
    order === null ||
    (isPublished !== undefined && published === undefined) ||
    (name !== undefined && !String(name).trim()) ||
    (designation !== undefined && !String(designation).trim())
  ) {
    if (req.file) await removeUploadedImage(uploadedImagePath(req.file, "team"));
    return res.status(400).json({ message: "Invalid management team member details" });
  }

  try {
    const existing = await prisma.managementTeamMember.findUnique({ where: { id } });
    if (!existing) {
      if (req.file) await removeUploadedImage(uploadedImagePath(req.file, "team"));
      return res.status(404).json({ message: "Management team member not found" });
    }

    const updated = await prisma.managementTeamMember.update({
      where: { id },
      data: {
        ...(name === undefined ? {} : { name: String(name).trim() }),
        ...(designation === undefined ? {} : { designation: String(designation).trim() }),
        ...(department === undefined ? {} : { department: String(department).trim() }),
        ...(experience === undefined ? {} : { experience: String(experience).trim() }),
        ...(location === undefined ? {} : { location: String(location).trim() }),
        ...(published === undefined ? {} : { isPublished: published }),
        ...(order === undefined ? {} : { displayOrder: order }),
        ...(req.file ? { image: uploadedImagePath(req.file, "team") } : {}),
      },
    });

    if (req.file && existing.image !== updated.image) {
      try {
        await removeUploadedImage(existing.image);
      } catch (error) {
        console.error("Failed to remove replaced team photograph:", error);
      }
    }
    return res.json(updated);
  } catch (error) {
    if (req.file) {
      try {
        await removeUploadedImage(uploadedImagePath(req.file, "team"));
      } catch (cleanupError) {
        console.error("Failed to clean up uploaded team image:", cleanupError);
      }
    }
    console.error("Failed to update management team member:", error);
    return res.status(500).json({ message: "Failed to update management team member" });
  }
}

async function deleteManagementTeamMember(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "Invalid management team member ID" });
  }

  try {
    const member = await prisma.managementTeamMember.findUnique({ where: { id } });
    if (!member) return res.status(404).json({ message: "Management team member not found" });
    await prisma.managementTeamMember.delete({ where: { id } });
    try {
      await removeUploadedImage(member.image);
    } catch (error) {
      console.error("Failed to remove deleted team photograph:", error);
    }
    return res.json({ message: "Management team member deleted" });
  } catch (error) {
    console.error("Failed to delete management team member:", error);
    return res.status(500).json({ message: "Failed to delete management team member" });
  }
}

async function reorderManagementTeam(req, res) {
  const ids = parseIds(req.body.ids);
  if (!ids) return res.status(400).json({ message: "Provide every team member ID in order" });

  try {
    const submittedIds = [...ids].sort((left, right) => left - right);
    const existingIds = (
      await prisma.managementTeamMember.findMany({ select: { id: true } })
    )
      .map((member) => member.id)
      .sort((left, right) => left - right);
    if (
      existingIds.length !== ids.length ||
      existingIds.some((id, index) => id !== submittedIds[index])
    ) {
      return res.status(400).json({ message: "Order must include every team member exactly once" });
    }

    await prisma.$transaction(
      ids.map((id, displayOrder) =>
        prisma.managementTeamMember.update({
          where: { id },
          data: { displayOrder },
        })
      )
    );
    const members = await prisma.managementTeamMember.findMany({
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    return res.json(members);
  } catch (error) {
    console.error("Failed to save management team order:", error);
    return res.status(500).json({ message: "Failed to save management team order" });
  }
}

module.exports = {
  getPublicTeam,
  getManagementTeam,
  createManagementTeamMember,
  updateManagementTeamMember,
  deleteManagementTeamMember,
  reorderManagementTeam,
};
