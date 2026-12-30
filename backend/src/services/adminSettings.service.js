const AppError = require('../utils/appError');
const adminSettingsRepository = require('../repositories/adminSettings.repository');
const auditService = require('./audit.service');

function validateValueForDataType(value, dataType) {
  const str = String(value);
  if (dataType === 'NUMBER') {
    if (!str.trim() || Number.isNaN(Number(str))) {
      throw new AppError(400, `Giá trị "${str}" không hợp lệ cho kiểu NUMBER`);
    }
  } else if (dataType === 'BOOLEAN') {
    if (!['true', 'false', '0', '1'].includes(str.trim().toLowerCase())) {
      throw new AppError(400, 'Giá trị kiểu BOOLEAN chỉ chấp nhận true/false hoặc 1/0');
    }
  } else if (dataType === 'JSON') {
    try {
      JSON.parse(str);
    } catch {
      throw new AppError(400, 'Giá trị kiểu JSON không đúng cú pháp JSON hợp lệ');
    }
  }
}

async function listSettings({ category = '' }) {
  return adminSettingsRepository.findSettings({ category: category.trim() || undefined });
}

async function createSetting(payload, actor, req) {
  validateValueForDataType(payload.SettingValue, payload.DataType);

  const setting = await adminSettingsRepository.createSetting({
    SettingKey: payload.SettingKey,
    SettingValue: payload.SettingValue,
    DataType: payload.DataType,
    Category: payload.Category,
    Description: payload.Description || null,
    UpdatedBy: BigInt(actor.UserID),
  });

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'CREATE_SETTING',
    entityName: 'System_Settings',
    entityId: setting.SettingID,
    oldValues: null,
    newValues: {
      SettingKey: setting.SettingKey,
      SettingValue: setting.SettingValue,
      DataType: setting.DataType,
      Category: setting.Category,
      Description: setting.Description,
    },
    req,
  });

  return setting;
}

async function updateSetting(key, payload, actor, req) {
  const existing = await adminSettingsRepository.findSettingByKey(key);
  if (!existing) {
    throw new AppError(404, `Không tìm thấy tham số cấu hình "${key}"`);
  }

  const targetDataType = payload.DataType || existing.DataType;
  const targetValue =
    payload.SettingValue !== undefined ? payload.SettingValue : existing.SettingValue;

  validateValueForDataType(targetValue, targetDataType);

  const updateData = {
    UpdatedBy: BigInt(actor.UserID),
  };
  if (payload.SettingValue !== undefined) updateData.SettingValue = payload.SettingValue;
  if (payload.Category !== undefined) updateData.Category = payload.Category;
  if (payload.Description !== undefined) updateData.Description = payload.Description || null;
  if (payload.DataType !== undefined) updateData.DataType = payload.DataType;

  const updated = await adminSettingsRepository.updateSettingByKey(key, updateData);

  await auditService.recordAudit({
    userId: actor.UserID,
    action: 'UPDATE_SETTING',
    entityName: 'System_Settings',
    entityId: updated.SettingID,
    oldValues: {
      SettingKey: existing.SettingKey,
      SettingValue: existing.SettingValue,
      DataType: existing.DataType,
      Category: existing.Category,
      Description: existing.Description,
    },
    newValues: {
      SettingKey: updated.SettingKey,
      SettingValue: updated.SettingValue,
      DataType: updated.DataType,
      Category: updated.Category,
      Description: updated.Description,
    },
    req,
  });

  return updated;
}

module.exports = {
  listSettings,
  createSetting,
  updateSetting,
};
