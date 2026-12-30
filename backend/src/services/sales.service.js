const AppError = require('../utils/appError');
const salesRepository = require('../repositories/sales.repository');
const auditService = require('./audit.service');

const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'];

const PROMO_CODES = {
  WELCOME10: { code: 'WELCOME10', type: 'PERCENT', value: 10, label: 'Giảm 10% học viên mới' },
  EARLY500: { code: 'EARLY500', type: 'FIXED', value: 500000, label: 'Ưu đãi đăng ký sớm 500.000đ' },
  IELTS26: { code: 'IELTS26', type: 'FIXED', value: 500000, label: 'Ưu đãi khóa IELTS 500.000đ' },
  REF300: { code: 'REF300', type: 'FIXED', value: 300000, label: 'Ưu đãi giới thiệu bạn bè 300.000đ' },
  VIP15: { code: 'VIP15', type: 'PERCENT', value: 15, label: 'Ưu đãi đặc biệt 15%' },
};

function normalizePhone(phone = '') {
  return String(phone).replace(/[^\d+]/g, '');
}

function toMonthKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function toMonthLabel(year, monthIndex) {
  return `T${monthIndex + 1}/${year}`;
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

async function checkDuplicatePhone(phone, excludeLeadId = null) {
  const raw = String(phone || '').trim();
  const normalized = normalizePhone(raw);
  if (!normalized || normalized.length < 6) {
    return { phone: raw, normalizedPhone: normalized, duplicate: false, existingLeads: [] };
  }

  const existingLeads = await salesRepository.findLeadsByPhone(normalized, raw, excludeLeadId);
  return {
    phone: raw,
    normalizedPhone: normalized,
    duplicate: existingLeads.length > 0,
    existingLeads,
  };
}

async function listLeads({ search = '', status = '', source = '', scope = 'all' }, actor) {
  const where = {};

  if (scope === 'mine') {
    where.SalesID = BigInt(actor.UserID);
  }
  if (status && LEAD_STATUSES.includes(status)) {
    where.Status = status;
  }
  if (source) {
    where.Source = source;
  }
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { FullName: { contains: q } },
      { Phone: { contains: q } },
      { Email: { contains: q } },
    ];
  }

  const { items, countsByStatus, salesUsers } = await salesRepository.findLeads({ where });

  const enriched = items.map((lead) => {
    const latestInteraction = lead.Interactions[0] || null;
    return {
      LeadID: lead.LeadID,
      FullName: lead.FullName,
      Phone: lead.Phone,
      Email: lead.Email,
      Source: lead.Source,
      Status: lead.Status,
      SalesID: lead.SalesID,
      Sales: lead.Sales,
      Student: lead.Student,
      CreatedAt: lead.CreatedAt,
      interactionsCount: lead._count.Interactions,
      latestInteraction,
      nextFollowUpAt: latestInteraction?.NextFollowUpAt || null,
    };
  });

  const normalizedCounts = LEAD_STATUSES.reduce((acc, st) => {
    acc[st] = countsByStatus[st] || 0;
    return acc;
  }, {});

  return {
    items: enriched,
    countsByStatus: normalizedCounts,
    total: enriched.length,
    salesUsers,
  };
}

async function createLead(payload, actor, req) {
  const dupCheck = await checkDuplicatePhone(payload.Phone);
  if (dupCheck.duplicate) {
    const first = dupCheck.existingLeads[0];
    const ownerInfo = first.Sales
      ? `${first.Sales.FullName} (@${first.Sales.Username})`
      : 'chưa phân công';
    throw new AppError(
      409,
      `Số điện thoại ${payload.Phone} đã tồn tại (Lead: ${first.FullName}, Sales phụ trách: ${ownerInfo})`,
      {
        duplicate: true,
        existingLead: first,
      }
    );
  }

  const assignedSalesId = payload.SalesID ? BigInt(payload.SalesID) : BigInt(actor.UserID);
  const created = await salesRepository.createLead({
    FullName: payload.FullName,
    Phone: payload.Phone.trim(),
    Email: payload.Email || null,
    Source: payload.Source,
    Status: 'NEW',
    SalesID: assignedSalesId,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_LEAD',
    entityName: 'Leads',
    entityId: created.LeadID,
    oldValues: null,
    newValues: {
      FullName: created.FullName,
      Phone: created.Phone,
      Email: created.Email,
      Source: created.Source,
      Status: created.Status,
      SalesID: created.SalesID,
    },
    req,
  });

  return created;
}

async function getLeadDetail(leadId) {
  const lead = await salesRepository.findLeadDetailById(leadId);
  if (!lead) {
    throw new AppError(404, 'Không tìm thấy Lead');
  }

  // Enrich linked Student invoices with paid/remaining calculations
  if (lead.Student?.Invoices) {
    lead.Student.Invoices = lead.Student.Invoices.map((inv) => {
      const paidAmount = inv.Payments.reduce((sum, p) => sum + Number(p.Amount || 0), 0);
      const totalAmount = Number(inv.TotalAmount || 0);
      return {
        ...inv,
        GrossAmount: Number(inv.GrossAmount),
        DiscountAmount: Number(inv.DiscountAmount),
        TotalAmount: totalAmount,
        paidAmount,
        remainingAmount: Math.max(0, totalAmount - paidAmount),
      };
    });
  }

  return lead;
}

async function updateLead(leadId, payload, actor, req) {
  const existing = await salesRepository.findLeadBasicById(leadId);
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy Lead');
  }

  if (payload.Phone && normalizePhone(payload.Phone) !== normalizePhone(existing.Phone)) {
    const dupCheck = await checkDuplicatePhone(payload.Phone, leadId);
    if (dupCheck.duplicate) {
      const first = dupCheck.existingLeads[0];
      const ownerInfo = first.Sales
        ? `${first.Sales.FullName} (@${first.Sales.Username})`
        : 'chưa phân công';
      throw new AppError(
        409,
        `Số điện thoại ${payload.Phone} đã thuộc Lead "${first.FullName}" (Sales: ${ownerInfo})`,
        { duplicate: true, existingLead: first }
      );
    }
  }

  const updateData = {};
  if (payload.FullName !== undefined) updateData.FullName = payload.FullName;
  if (payload.Phone !== undefined) updateData.Phone = payload.Phone.trim();
  if (payload.Email !== undefined) updateData.Email = payload.Email || null;
  if (payload.Source !== undefined) updateData.Source = payload.Source;
  if (payload.SalesID !== undefined) {
    updateData.SalesID = payload.SalesID ? BigInt(payload.SalesID) : null;
  }

  const updated = await salesRepository.updateLead(leadId, updateData);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_LEAD',
    entityName: 'Leads',
    entityId: updated.LeadID,
    oldValues: {
      FullName: existing.FullName,
      Phone: existing.Phone,
      Email: existing.Email,
      Source: existing.Source,
      SalesID: existing.SalesID,
    },
    newValues: {
      FullName: updated.FullName,
      Phone: updated.Phone,
      Email: updated.Email,
      Source: updated.Source,
      SalesID: updated.SalesID,
    },
    req,
  });

  return updated;
}

async function updateLeadStatus(leadId, nextStatus, actor, req) {
  const existing = await salesRepository.findLeadBasicById(leadId);
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy Lead');
  }

  if (existing.Status === 'CONVERTED' && nextStatus !== 'CONVERTED') {
    throw new AppError(400, 'Lead đã chuyển đổi thành học viên, không thể đổi ngược trạng thái');
  }

  if (nextStatus === 'CONVERTED' && existing.Status !== 'CONVERTED') {
    throw new AppError(
      400,
      'Vui lòng dùng chức năng "Tạo đơn đăng ký khóa học" để chuyển Lead thành CONVERTED'
    );
  }

  if (existing.Status === nextStatus) {
    return existing;
  }

  const updated = await salesRepository.updateLead(leadId, { Status: nextStatus });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_LEAD_STATUS',
    entityName: 'Leads',
    entityId: updated.LeadID,
    oldValues: { Status: existing.Status },
    newValues: { Status: updated.Status },
    req,
  });

  return updated;
}

async function addInteraction(leadId, payload, actor, req) {
  const existing = await salesRepository.findLeadBasicById(leadId);
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy Lead');
  }

  const interactionAt = payload.InteractionAt ? new Date(payload.InteractionAt) : new Date();
  const nextFollowUpAt = payload.NextFollowUpAt ? new Date(payload.NextFollowUpAt) : null;
  const shouldAdvanceToContacted = existing.Status === 'NEW';

  const { interaction, updatedLeadStatus } =
    await salesRepository.createInteractionAndAutoAdvance({
      leadId,
      interactionData: {
        LeadID: BigInt(leadId),
        SalesID: BigInt(actor.UserID),
        InteractionType: payload.InteractionType,
        InteractionAt: interactionAt,
        Content: payload.Content,
        NextFollowUpAt: nextFollowUpAt,
      },
      shouldAdvanceToContacted,
    });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'ADD_INTERACTION',
    entityName: 'Interactions',
    entityId: interaction.InteractionID,
    oldValues: shouldAdvanceToContacted ? { LeadStatus: existing.Status } : null,
    newValues: {
      LeadID: Number(leadId),
      InteractionType: interaction.InteractionType,
      Content: interaction.Content,
      NextFollowUpAt: interaction.NextFollowUpAt,
      LeadStatus: updatedLeadStatus || existing.Status,
    },
    req,
  });

  return {
    interaction,
    leadStatus: updatedLeadStatus || existing.Status,
    autoAdvanced: shouldAdvanceToContacted,
  };
}

async function getCoursesAndPromos() {
  const courses = await salesRepository.findActiveCourses();
  return {
    courses: courses.map((c) => ({
      ...c,
      TuitionFee: Number(c.TuitionFee),
      DurationHours: Number(c.DurationHours),
      RateFactor: Number(c.RateFactor),
    })),
    promoCodes: Object.values(PROMO_CODES),
  };
}

async function registerCourseFromLead(leadId, payload, actor, req) {
  const existing = await salesRepository.findLeadBasicById(leadId);
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy Lead');
  }
  if (existing.Status === 'CONVERTED' || existing.Student) {
    throw new AppError(409, 'Lead này đã được chuyển đổi thành học viên trước đó');
  }

  const course = await salesRepository.findCourseById(payload.CourseID);
  if (!course || course.Status !== 'ACTIVE') {
    throw new AppError(404, 'Khóa học không tồn tại hoặc đã ngừng mở');
  }

  const grossAmount = Math.round(Number(course.TuitionFee));
  const normalizedPromo = payload.PromoCode ? payload.PromoCode.trim().toUpperCase() : null;

  let discountAmount = 0;
  if (payload.DiscountAmount !== undefined && payload.DiscountAmount !== null) {
    discountAmount = Math.round(Number(payload.DiscountAmount));
  } else if (normalizedPromo && PROMO_CODES[normalizedPromo]) {
    const promo = PROMO_CODES[normalizedPromo];
    if (promo.type === 'PERCENT') {
      discountAmount = Math.round((grossAmount * promo.value) / 100);
    } else {
      discountAmount = Math.round(promo.value);
    }
  } else if (normalizedPromo && !PROMO_CODES[normalizedPromo]) {
    throw new AppError(
      400,
      `Mã giảm giá "${normalizedPromo}" không hợp lệ. Mã hỗ trợ: ${Object.keys(PROMO_CODES).join(', ')}`
    );
  }

  if (discountAmount < 0 || discountAmount > grossAmount) {
    throw new AppError(400, 'Số tiền giảm giá phải nằm trong khoảng từ 0 đến học phí gốc');
  }

  const totalAmount = grossAmount - discountAmount;

  const dueDate = payload.DueDate
    ? new Date(`${payload.DueDate}T00:00:00.000Z`)
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const dateOfBirth = payload.DateOfBirth
    ? new Date(`${payload.DateOfBirth}T00:00:00.000Z`)
    : null;

  const accountants = await salesRepository.findActiveAccountants();
  const salesId = existing.SalesID || BigInt(actor.UserID);

  const result = await salesRepository.registerCourseFromLeadTx({
    leadId,
    salesId,
    assignSales: !existing.SalesID,
    studentData: {
      UserID: null,
      LeadID: BigInt(leadId),
      FullName: (payload.FullName || existing.FullName).trim(),
      DateOfBirth: dateOfBirth,
      Phone: (payload.Phone || existing.Phone).trim(),
      GuardianPhone: payload.GuardianPhone || null,
      Status: 'ACTIVE',
    },
    invoiceData: {
      CourseID: course.CourseID,
      EnrollmentID: null,
      GrossAmount: grossAmount,
      DiscountAmount: discountAmount,
      PromoCode: normalizedPromo,
      TotalAmount: totalAmount,
      DueDate: dueDate,
      Status: 'UNPAID',
      SalesID: salesId,
    },
    accountantIds: accountants.map((a) => a.UserID),
    courseName: course.CourseName,
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'REGISTER_COURSE_FROM_LEAD',
    entityName: 'Leads',
    entityId: leadId,
    oldValues: { Status: existing.Status },
    newValues: {
      Status: 'CONVERTED',
      StudentID: result.student.StudentID,
      InvoiceID: result.invoice.InvoiceID,
      CourseCode: course.CourseCode,
      GrossAmount: grossAmount,
      DiscountAmount: discountAmount,
      PromoCode: normalizedPromo,
      TotalAmount: totalAmount,
    },
    req,
  });

  return {
    ...result,
    invoice: {
      ...result.invoice,
      GrossAmount: Number(result.invoice.GrossAmount),
      DiscountAmount: Number(result.invoice.DiscountAmount),
      TotalAmount: Number(result.invoice.TotalAmount),
    },
  };
}

async function getMyKpi({ month } = {}, actor) {
  const now = new Date();
  const periodMonth =
    month && /^\d{4}-\d{2}$/.test(month) ? month : toMonthKey(now);

  const raw = await salesRepository.getSalesKpiRawData(actor.UserID);
  const commissionRate = raw.defaultCommissionRate;

  // Build 6-month trend ending at current month
  const monthBuckets = [];
  const bucketMap = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = toMonthKey(d);
    const bucket = {
      month: key,
      label: toMonthLabel(d.getFullYear(), d.getMonth()),
      leadsCount: 0,
      convertedCount: 0,
      qualifiedRevenue: 0,
      commissionAmount: 0,
    };
    monthBuckets.push(bucket);
    bucketMap[key] = bucket;
  }

  // Commission records map
  const commissionByMonth = {};
  for (const c of raw.commissions) {
    commissionByMonth[c.PeriodMonth] = {
      ...c,
      QualifiedRevenue: Number(c.QualifiedRevenue),
      CommissionRate: Number(c.CommissionRate),
      BaseCommission: Number(c.BaseCommission),
      AdjustmentAmount: Number(c.AdjustmentAmount),
      TotalAmount: Number(c.TotalAmount),
    };
  }

  // Leads metrics
  let leadsAssignedMonth = 0;
  let leadsConvertedMonth = 0;
  let totalConvertedAllTime = 0;

  for (const lead of raw.leads) {
    const createdKey = toMonthKey(new Date(lead.CreatedAt));
    if (bucketMap[createdKey]) {
      bucketMap[createdKey].leadsCount += 1;
    }
    if (createdKey === periodMonth) {
      leadsAssignedMonth += 1;
    }
    if (lead.Status === 'CONVERTED') {
      totalConvertedAllTime += 1;
      const convertedDate = lead.Student?.Invoices?.[0]?.IssuedAt || lead.CreatedAt;
      const convKey = toMonthKey(new Date(convertedDate));
      if (bucketMap[convKey]) {
        bucketMap[convKey].convertedCount += 1;
      }
      if (convKey === periodMonth) {
        leadsConvertedMonth += 1;
      }
    }
  }

  // Interactions metrics & upcoming follow-ups
  let interactionsMonth = 0;
  const upcomingFollowUps = [];
  for (const inter of raw.interactions) {
    const key = toMonthKey(new Date(inter.InteractionAt));
    if (key === periodMonth) {
      interactionsMonth += 1;
    }
    if (
      inter.NextFollowUpAt &&
      inter.Lead &&
      !['CONVERTED', 'LOST'].includes(inter.Lead.Status)
    ) {
      const due = new Date(inter.NextFollowUpAt);
      upcomingFollowUps.push({
        interactionId: inter.InteractionID,
        leadId: inter.Lead.LeadID,
        leadName: inter.Lead.FullName,
        leadPhone: inter.Lead.Phone,
        leadStatus: inter.Lead.Status,
        interactionType: inter.InteractionType,
        content: inter.Content,
        nextFollowUpAt: inter.NextFollowUpAt,
        isOverdue: due.getTime() < now.getTime(),
      });
    }
  }
  upcomingFollowUps.sort(
    (a, b) => new Date(a.nextFollowUpAt).getTime() - new Date(b.nextFollowUpAt).getTime()
  );

  // Invoices & successful payments metrics
  let qualifiedRevenueMonth = 0;
  let settledRevenueMonth = 0;
  let unsettledRevenueMonth = 0;
  let invoicesCountMonth = 0;
  const monthInvoices = [];

  for (const inv of raw.invoices) {
    const issuedKey = toMonthKey(new Date(inv.IssuedAt));
    let paidInSelectedMonth = 0;
    let totalPaid = 0;
    let hasUnsettledPayment = false;

    for (const p of inv.Payments) {
      const amount = Number(p.Amount || 0);
      totalPaid += amount;
      const pDate = p.PaidAt ? new Date(p.PaidAt) : new Date(p.CreatedAt);
      const pKey = toMonthKey(pDate);

      if (bucketMap[pKey]) {
        bucketMap[pKey].qualifiedRevenue += amount;
      }
      if (pKey === periodMonth) {
        qualifiedRevenueMonth += amount;
        paidInSelectedMonth += amount;
        if (p.CommissionID) {
          settledRevenueMonth += amount;
        } else {
          unsettledRevenueMonth += amount;
          hasUnsettledPayment = true;
        }
      }
    }

    if (issuedKey === periodMonth) {
      invoicesCountMonth += 1;
    }

    if (issuedKey === periodMonth || paidInSelectedMonth > 0) {
      monthInvoices.push({
        invoiceId: inv.InvoiceID,
        studentName: inv.Student.FullName,
        courseCode: inv.Course.CourseCode,
        courseName: inv.Course.CourseName,
        totalAmount: Number(inv.TotalAmount),
        paidAmount: totalPaid,
        paidInMonth: paidInSelectedMonth,
        status: inv.Status,
        issuedAt: inv.IssuedAt,
        commissionSettled: paidInSelectedMonth > 0 && !hasUnsettledPayment,
      });
    }
  }

  for (const bucket of monthBuckets) {
    const official = commissionByMonth[bucket.month];
    bucket.commissionAmount = official
      ? official.TotalAmount
      : Math.round((bucket.qualifiedRevenue * commissionRate) / 100);
  }

  const currentMonthCommission = commissionByMonth[periodMonth] || null;
  const estimatedCommissionMonth = currentMonthCommission
    ? currentMonthCommission.TotalAmount
    : Math.round((qualifiedRevenueMonth * commissionRate) / 100);

  const totalLeadsAllTime = raw.leads.length;
  const conversionRateMonth =
    leadsAssignedMonth > 0 ? round1((leadsConvertedMonth / leadsAssignedMonth) * 100) : 0;
  const overallConversionRate =
    totalLeadsAllTime > 0 ? round1((totalConvertedAllTime / totalLeadsAllTime) * 100) : 0;

  return {
    periodMonth,
    commissionRate: currentMonthCommission?.CommissionRate ?? commissionRate,
    kpis: {
      leadsAssignedMonth,
      leadsConvertedMonth,
      conversionRateMonth,
      interactionsMonth,
      invoicesCountMonth,
      qualifiedRevenueMonth,
      settledRevenueMonth,
      unsettledRevenueMonth,
      estimatedCommissionMonth,
      isOfficialCommission: Boolean(currentMonthCommission),
      totalLeadsAllTime,
      totalConvertedAllTime,
      overallConversionRate,
    },
    currentMonthCommission,
    commissionHistory: Object.values(commissionByMonth),
    monthlyTrend: monthBuckets,
    monthInvoices,
    upcomingFollowUps: upcomingFollowUps.slice(0, 10),
  };
}

module.exports = {
  PROMO_CODES,
  checkDuplicatePhone,
  listLeads,
  createLead,
  getLeadDetail,
  updateLead,
  updateLeadStatus,
  addInteraction,
  getCoursesAndPromos,
  registerCourseFromLead,
  getMyKpi,
};
