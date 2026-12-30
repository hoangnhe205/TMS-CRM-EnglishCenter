const notifRepo = require('../repositories/notification.repository');
const AppError = require('../utils/appError');

async function listMyNotifications(req, res, next) {
  try {
    const data = await notifRepo.findUserNotifications(req.user.UserID, 30);
    res.json({
      success: true,
      message: 'Lấy danh sách thông báo thành công',
      data,
    });
  } catch (e) { next(e); }
}

async function markRead(req, res, next) {
  try {
    if (!/^\d+$/.test(String(req.params.id))) {
      throw new AppError(400, 'ID thông báo không hợp lệ');
    }
    const updated = await notifRepo.markNotificationRead(req.params.id, req.user.UserID);
    if (!updated) throw new AppError(404, 'Không tìm thấy thông báo');
    res.json({ success: true, message: 'Đã đánh dấu đã đọc', data: { notification: updated } });
  } catch (e) { next(e); }
}

async function markAllRead(req, res, next) {
  try {
    await notifRepo.markAllNotificationsRead(req.user.UserID);
    res.json({ success: true, message: 'Đã đánh dấu tất cả thông báo là đã đọc' });
  } catch (e) { next(e); }
}

module.exports = {
  listMyNotifications,
  markRead,
  markAllRead,
};
