const prisma = require("../prismaClient");
const XLSX = require("xlsx");

const createLead = async (req, res) => {
  try {

    const {
      studentName,
      mobile,
      serviceRequired,
    } = req.body;

    const lead =
      await prisma.delayedPopupLead.create({
        data: {
          studentName,
          mobile,
          serviceRequired,
        },
      });

    res.status(201).json(lead);

  } catch (error) {

    res.status(500).json({
      message: error.message,
    });

  }
};

const getLeads = async (req, res) => {
  try {

    const search =
      req.query.search || "";

    const page =
      parseInt(req.query.page) || 1;

    const limit =
      parseInt(req.query.limit) || 10;

    const skip =
      (page - 1) * limit;

    const where = {
      OR: [
        {
          studentName: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          mobile: {
            contains: search,
          },
        },
        {
          serviceRequired: {
            contains: search,
            mode: "insensitive",
          },
        },
      ],
    };

    const total =
      await prisma.delayedPopupLead.count({
        where,
      });

    const data =
      await prisma.delayedPopupLead.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: "desc",
        },
      });

    res.json({
      data,
      total,
      page,
      pages: Math.ceil(total / limit),
    });

  } catch (error) {

    res.status(500).json({
      message: error.message,
    });

  }
};

const exportLeads = async (req, res) => {
  try {

    const leads =
      await prisma.delayedPopupLead.findMany({
        orderBy: {
          createdAt: "desc",
        },
      });

    const data =
      leads.map((lead) => ({
        ID: lead.id,
        Name: lead.studentName,
        Mobile: lead.mobile,
        Service: lead.serviceRequired,
        CreatedAt: lead.createdAt,
      }));

    const workbook =
      XLSX.utils.book_new();

    const worksheet =
      XLSX.utils.json_to_sheet(data);

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      "Delayed Popup Leads"
    );

    const buffer =
      XLSX.write(workbook, {
        type: "buffer",
        bookType: "xlsx",
      });

    res.setHeader(
      "Content-Disposition",
      "attachment; filename=DelayedPopupLeads.xlsx"
    );

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    res.send(buffer);

  } catch (error) {

    res.status(500).json({
      message: error.message,
    });

  }
};

module.exports = {
  createLead,
  getLeads,
  exportLeads,
};