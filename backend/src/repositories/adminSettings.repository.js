const prisma = require('../config/prisma');

const SETTING_INCLUDE = {
  Updater: {
    select: {
      UserID: true,
      Username: true,
      FullName: true,
    },
  },
};

async function findSettings({ category }) {
  const where = category ? { Category: category } : {};
  const [items, categoriesRows] = await Promise.all([
    prisma.systemSetting.findMany({
      where,
      include: SETTING_INCLUDE,
      orderBy: [{ Category: 'asc' }, { SettingKey: 'asc' }],
    }),
    prisma.systemSetting.findMany({
      select: { Category: true },
      distinct: ['Category'],
      orderBy: { Category: 'asc' },
    }),
  ]);

  return {
    items,
    categories: categoriesRows.map((c) => c.Category),
  };
}

async function findSettingByKey(key) {
  return prisma.systemSetting.findUnique({
    where: { SettingKey: key },
    include: SETTING_INCLUDE,
  });
}

async function createSetting(data) {
  return prisma.systemSetting.create({
    data,
    include: SETTING_INCLUDE,
  });
}

async function updateSettingByKey(key, data) {
  return prisma.systemSetting.update({
    where: { SettingKey: key },
    data,
    include: SETTING_INCLUDE,
  });
}

module.exports = {
  findSettings,
  findSettingByKey,
  createSetting,
  updateSettingByKey,
};
