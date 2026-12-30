const { z } = require('zod');
const adminSettingsService = require('../services/adminSettings.service');

const DATA_TYPES = ['STRING', 'NUMBER', 'BOOLEAN', 'JSON'];

const createSettingSchema = z.object({
  SettingKey: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[A-Z][A-Z0-9_]*$/, 'SettingKey phải ở dạng UPPER_SNAKE_CASE (VD: MAX_DISCOUNT_RATE)'),
  SettingValue: z.string().min(1, 'Giá trị tham số không được để trống'),
  DataType: z.enum(DATA_TYPES).default('STRING'),
  Category: z.string().trim().min(2).max(50),
  Description: z.string().trim().max(255).optional().nullable(),
});

const updateSettingSchema = z.object({
  SettingValue: z.string().min(1, 'Giá trị tham số không được để trống').optional(),
  DataType: z.enum(DATA_TYPES).optional(),
  Category: z.string().trim().min(2).max(50).optional(),
  Description: z.string().trim().max(255).optional().nullable(),
});

async function listSettings(req, res, next) {
  try {
    const data = await adminSettingsService.listSettings(req.query);
    res.status(200).json({
      success: true,
      message: 'Lấy danh sách cấu hình hệ thống thành công',
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function createSetting(req, res, next) {
  try {
    const parsed = createSettingSchema.parse(req.body);
    const setting = await adminSettingsService.createSetting(parsed, req.user, req);
    res.status(201).json({
      success: true,
      message: 'Thêm tham số hệ thống thành công',
      data: { setting },
    });
  } catch (err) {
    next(err);
  }
}

async function updateSetting(req, res, next) {
  try {
    const parsed = updateSettingSchema.parse(req.body);
    const setting = await adminSettingsService.updateSetting(req.params.key, parsed, req.user, req);
    res.status(200).json({
      success: true,
      message: 'Cập nhật tham số hệ thống thành công',
      data: { setting },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listSettings,
  createSetting,
  updateSetting,
};
