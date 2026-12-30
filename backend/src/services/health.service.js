const healthRepository = require('../repositories/health.repository');
const config = require('../config/env');

async function getHealthStatus() {
  const db = await healthRepository.checkDatabaseConnection();
  return {
    service: 'TMS-CRM English Center API',
    environment: config.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: db,
  };
}

async function getSystemOverview() {
  const [db, summary] = await Promise.all([
    healthRepository.checkDatabaseConnection(),
    healthRepository.getSystemSummary(),
  ]);

  return {
    database: {
      connected: db.connected,
      version: db.version,
      name: db.database,
      latencyMs: db.latencyMs,
      expectedTablesCount: db.expectedTablesCount,
      actualTablesCount: db.actualTablesCount,
      allExpectedTablesPresent: db.allExpectedTablesPresent,
      missingTables: db.missingTables,
    },
    ...summary,
  };
}

module.exports = {
  getHealthStatus,
  getSystemOverview,
};
