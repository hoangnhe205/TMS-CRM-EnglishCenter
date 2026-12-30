const app = require('./app');
const config = require('./config/env');
const prisma = require('./config/prisma');
const { checkDatabaseConnection } = require('./repositories/health.repository');

async function startServer() {
  try {
    const dbInfo = await checkDatabaseConnection();
    console.log(
      `✅ Ket noi MySQL thanh cong: ${dbInfo.database} (v${dbInfo.version}) | ${dbInfo.actualTablesCount}/${dbInfo.expectedTablesCount} bang | ${dbInfo.latencyMs}ms`
    );
    if (!dbInfo.allExpectedTablesPresent) {
      console.warn(
        `⚠️  Thieu cac bang: ${dbInfo.missingTables.join(', ')}. Hay chay: npm run db:migrate`
      );
    }
  } catch (err) {
    console.error('⚠️  Chua ket noi duoc MySQL:', err.message);
    console.error('   Kiem tra Docker/MySQL 8.0 va DATABASE_URL trong backend/.env');
  }

  const server = app.listen(config.port, () => {
    console.log(`🚀 TMS-CRM Backend API dang chay tai http://localhost:${config.port}`);
    console.log(`   Health check:   http://localhost:${config.port}/api/v1/health`);
    console.log(`   System summary: http://localhost:${config.port}/api/v1/system/summary`);
  });

  const gracefulShutdown = async (signal) => {
    console.log(`\nNhan tin hieu ${signal}, dang dong ket noi...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer();
