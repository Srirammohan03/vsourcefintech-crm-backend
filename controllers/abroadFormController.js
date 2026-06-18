const prisma = require("../prismaClient");
const XLSX = require("xlsx");

const createLead = async (req, res) => {
  try {

    const lead =
      await prisma.abroadFormLead.create({
        data: req.body,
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
          name: {
            contains: search,
            mode: "insensitive",
          },
        },

        {
          email: {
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
          country: {
            contains: search,
            mode: "insensitive",
          },
        },

      ],

    };

    const total =
      await prisma.abroadFormLead.count({
        where,
      });

    const data =
      await prisma.abroadFormLead.findMany({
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
      await prisma.abroadFormLead.findMany({
        orderBy: {
          createdAt: "desc",
        },
      });

    const data =
      leads.map((lead) => ({
        ID: lead.id,
        Name: lead.name,
        Email: lead.email,
        Mobile: lead.mobile,
        Country: lead.country,
        AdmissionStatus: lead.admissionStatus,
        LoanType: lead.loanType,
        LoanAmount: lead.loanAmount,
        CreatedAt: lead.createdAt,
      }));

    const workbook =
      XLSX.utils.book_new();

    const worksheet =
      XLSX.utils.json_to_sheet(data);

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      "Abroad Form Leads"
    );

    const buffer =
      XLSX.write(workbook, {
        type: "buffer",
        bookType: "xlsx",
      });

    res.setHeader(
      "Content-Disposition",
      "attachment; filename=AbroadFormLeads.xlsx"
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