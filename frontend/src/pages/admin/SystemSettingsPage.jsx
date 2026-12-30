import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Loader2,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Settings2,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import {
  fetchAdminSettings,
  createAdminSetting,
  updateAdminSetting,
} from '../../services/api';
import { formatDateTime } from '../../constants/roles';

const DATA_TYPES = ['STRING', 'NUMBER', 'BOOLEAN', 'JSON'];

const EMPTY_FORM = {
  SettingKey: '',
  SettingValue: '',
  DataType: 'STRING',
  Category: 'GENERAL',
  Description: '',
};

export default function SystemSettingsPage() {
  const [settings, setSettings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminSettings({
        category: selectedCategory || undefined,
      });
      setSettings(res.data.items);
      setCategories(res.data.categories);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải cấu hình hệ thống');
    } finally {
      setLoading(false);
    }
  }, [selectedCategory]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      SettingKey: item.SettingKey,
      SettingValue: item.SettingValue,
      DataType: item.DataType,
      Category: item.Category,
      Description: item.Description || '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (editing) {
        await updateAdminSetting(editing.SettingKey, {
          SettingValue: form.SettingValue,
          DataType: form.DataType,
          Category: form.Category.trim(),
          Description: form.Description.trim() || null,
        });
        showToast('success', `Đã cập nhật tham số "${editing.SettingKey}" (đã ghi Audit Log)`);
      } else {
        await createAdminSetting({
          SettingKey: form.SettingKey.trim().toUpperCase(),
          SettingValue: form.SettingValue,
          DataType: form.DataType,
          Category: form.Category.trim().toUpperCase(),
          Description: form.Description.trim() || null,
        });
        showToast('success', `Đã thêm tham số "${form.SettingKey}" (đã ghi Audit Log)`);
      }
      setModalOpen(false);
      await loadSettings();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Lưu tham số hệ thống thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title="Cấu hình tham số hệ thống"
      subtitle="UC 4.2.2 — Quản lý tham số vận hành (tỷ lệ hoa hồng, học phí tối thiểu, VietQR...)"
      actions={
        <>
          <button
            onClick={loadSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Thêm tham số
          </button>
        </>
      }
    >
      {toast && (
        <div
          className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2 mb-5">
        <button
          onClick={() => setSelectedCategory('')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
            selectedCategory === ''
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Tất cả nhóm
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              selectedCategory === cat
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Settings Cards */}
      {loading && settings.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto mb-2" />
          <p className="text-sm text-slate-500">Đang tải cấu hình hệ thống...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {settings.map((item) => (
            <div
              key={item.SettingID}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                        <Settings2 className="w-3 h-3" />
                        {item.Category}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-mono font-semibold">
                        {item.DataType}
                      </span>
                    </div>
                    <h3 className="mt-2 font-mono text-sm font-bold text-slate-900 break-all">
                      {item.SettingKey}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {item.Description || 'Không có mô tả'}
                    </p>
                  </div>
                  <button
                    onClick={() => openEdit(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Sửa
                  </button>
                </div>

                <div className="mt-3 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 break-all max-h-24 overflow-y-auto">
                  {item.SettingValue}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                <span>
                  Cập nhật bởi:{' '}
                  <strong className="text-slate-600">
                    {item.Updater?.Username || 'system'}
                  </strong>
                </span>
                <span>{formatDateTime(item.UpdatedAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editing ? `Cập nhật ${editing.SettingKey}` : 'Thêm tham số hệ thống'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {formError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Setting Key (UPPER_SNAKE_CASE) *
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editing)}
                  value={form.SettingKey}
                  onChange={(e) => setForm({ ...form, SettingKey: e.target.value })}
                  placeholder="VD: MAX_DISCOUNT_PERCENT"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm disabled:bg-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nhóm *</label>
                  <input
                    type="text"
                    required
                    value={form.Category}
                    onChange={(e) => setForm({ ...form, Category: e.target.value })}
                    placeholder="GENERAL / FINANCE / ACADEMIC"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kiểu dữ liệu *
                  </label>
                  <select
                    value={form.DataType}
                    onChange={(e) => setForm({ ...form, DataType: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {DATA_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Giá trị *
                </label>
                <textarea
                  rows={form.DataType === 'JSON' ? 4 : 2}
                  required
                  value={form.SettingValue}
                  onChange={(e) => setForm({ ...form, SettingValue: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả</label>
                <input
                  type="text"
                  value={form.Description}
                  onChange={(e) => setForm({ ...form, Description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Lưu cấu hình
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
