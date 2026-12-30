const prisma = require('../config/prisma');

async function findUserNotifications(userId, limit = 25) {
  const uid = BigInt(userId);
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { UserID: uid },
      orderBy: [{ SentAt: 'desc' }, { NotificationID: 'desc' }],
      take: limit,
    }),
    prisma.notification.count({
      where: { UserID: uid, IsRead: false },
    }),
  ]);
  return { items, unreadCount };
}

async function markNotificationRead(notificationId, userId) {
  const existing = await prisma.notification.findUnique({
    where: { NotificationID: BigInt(notificationId) },
  });
  if (!existing || BigInt(existing.UserID) !== BigInt(userId)) {
    return null;
  }
  return prisma.notification.update({
    where: { NotificationID: BigInt(notificationId) },
    data: {
      IsRead: true,
      Status: 'READ',
      ReadAt: new Date(),
    },
  });
}

async function markAllNotificationsRead(userId) {
  return prisma.notification.updateMany({
    where: { UserID: BigInt(userId), IsRead: false },
    data: {
      IsRead: true,
      Status: 'READ',
      ReadAt: new Date(),
    },
  });
}

module.exports = {
  findUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
