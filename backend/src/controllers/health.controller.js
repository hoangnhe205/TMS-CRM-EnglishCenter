const healthService = require('../services/health.service');

async function healthCheck(req, res, next) {
  try {
    const data = await healthService.getHealthStatus();
    const isHealthy = data.database.connected && data.database.allExpectedTablesPresent;
    res.status(isHealthy ? 200 : 503).json({
      success: isHealthy,
      message: isHealthy
        ? 'API va co so du lieu MySQL 8.0 ket noi thanh cong'
        : 'Co so du lieu thieu bang bat buoc',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function systemSummary(req, res, next) {
  try {
    const data = await healthService.getSystemOverview();
    res.status(200).json({
      success: true,
      message: 'Lay thong ke tong quan he thong thanh cong',
      data,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  healthCheck,
  systemSummary,
};
