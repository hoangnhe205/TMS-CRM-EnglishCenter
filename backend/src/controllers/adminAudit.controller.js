const auditService = require('../services/audit.service');

async function listAuditLogs(req, res, next) {
  try {
    const data = await auditService.queryAuditLogs(req.query);
    res.status(200).json({
      success: true,
      message: 'Lấy nhật ký hệ thống (Audit Log) thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAuditLogs,
};
