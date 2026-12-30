import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  GraduationCap,
  Tag,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Receipt,
} from 'lucide-react';
import { fetchSalesCourses, registerCourseFromLead } from '../../services/api';
import { formatVND } from '../../constants/roles';

function getDefaultDueDate() {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export default function CourseRegistrationModal({ lead, isOpen, onClose, onSuccess }) {
  const [courses, setCourses] = useState([]);
  const [promoCodes, setPromoCodes] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  const [courseId, setCourseId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [manualDiscount, setManualDiscount] = useState('');
  const [dueDate, setDueDate] = useState(getDefaultDueDate());

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!isOpen || !lead) return;
    setFullName(lead.FullName || '');
    setPhone(lead.Phone || '');
    setDateOfBirth('');
    setGuardianPhone('');
    setPromoCode('');
    setManualDiscount('');
    setDueDate(getDefaultDueDate());
    setError(null);
    setResult(null);

    let active = true;
    setLoadingCatalog(true);
    fetchSalesCourses()
      .then((res) => {
        if (!active) return;
        setCourses(res.data.courses || []);
        setPromoCodes(res.data.promoCodes || []);
        if (res.data.courses?.length > 0) {
          setCourseId(String(res.data.courses[0].CourseID));
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Không thể tải danh mục khóa học');
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, lead]);

  const selectedCourse = useMemo(
    () => courses.find((c) => String(c.CourseID) === String(courseId)) || null,
    [courses, courseId]
  );

  const selectedPromo = useMemo(() => {
    const code = promoCode.trim().toUpperCase();
    return promoCodes.find((p) => p.code === code) || null;
  }, [promoCodes, promoCode]);

  const pricing = useMemo(() => {
    const gross = selectedCourse ? Math.round(Number(selectedCourse.TuitionFee)) : 0;
    let discount = 0;
    if (manualDiscount !== '' && !Number.isNaN(Number(manualDiscount))) {
      discount = Math.round(Number(manualDiscount));
    } else if (selectedPromo) {
      discount =
        selectedPromo.type === 'PERCENT'
          ? Math.round((gross * selectedPromo.value) / 100)
          : Math.round(selectedPromo.value);
    }
    discount = Math.max(0, Math.min(gross, discount));
    return {
      gross,
      discount,
      total: gross - discount,
    };
  }, [selectedCourse, selectedPromo, manualDiscount]);

  if (!isOpen || !lead) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        CourseID: Number(courseId),
        FullName: fullName.trim(),
        Phone: phone.trim(),
        DateOfBirth: dateOfBirth || null,
        GuardianPhone: guardianPhone.trim() || null,
        PromoCode: promoCode.trim() ? promoCode.trim().toUpperCase() : null,
        DueDate: dueDate || null,
      };
      if (manualDiscount !== '') {
        payload.DiscountAmount = Number(manualDiscount);
      }

      const res = await registerCourseFromLead(lead.LeadID, payload);
      setResult(res.data);
      if (onSuccess) {
        onSuccess(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Tạo đơn đăng ký khóa học thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Tạo đơn đăng ký khóa học</h2>
              <p className="text-xs text-slate-500">
                UC 4.2.8 — Chuyển Lead thành Học viên & tự sinh Hóa đơn
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {result ? (
          <div className="p-6 space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-emerald-900">
                  Chuyển đổi Lead thành công!
                </h3>
                <p className="text-xs text-emerald-800 mt-1">
                  Trạng thái Lead đã chuyển sang <strong>CONVERTED</strong>, hồ sơ học viên và hóa
                  đơn đã được lưu vào MySQL trong cùng 1 transaction.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Học viên mới (Students)</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  #{result.student.StudentID} — {result.student.FullName}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Hóa đơn mới (Invoices)</p>
                <p className="font-bold text-indigo-700 mt-0.5">
                  #{result.invoice.InvoiceID} — {formatVND(result.invoice.TotalAmount)}
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
              >
                Hoàn tất
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Họ tên học viên *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số điện thoại *
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày sinh (tùy chọn)
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  SĐT phụ huynh (nếu có)
                </label>
                <input
                  type="text"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="090..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Chọn khóa học đăng ký *
              </label>
              {loadingCatalog ? (
                <div className="py-3 text-xs text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Đang tải khóa học...
                </div>
              ) : (
                <select
                  required
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-medium"
                >
                  {courses.map((c) => (
                    <option key={c.CourseID} value={c.CourseID}>
                      {c.CourseCode} — {c.CourseName} ({formatVND(c.TuitionFee)} • {c.TotalSessions}{' '}
                      buổi)
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5 text-amber-500" />
                  Mã giảm giá (PromoCode)
                </label>
                <select
                  value={promoCode}
                  onChange={(e) => {
                    setPromoCode(e.target.value);
                    setManualDiscount('');
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  <option value="">-- Không áp dụng mã --</option>
                  {promoCodes.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.code} — {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hạn thanh toán (DueDate)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Giảm giá tùy chỉnh VNĐ (bỏ trống nếu tính theo mã ưu đãi)
              </label>
              <input
                type="number"
                min={0}
                max={pricing.gross}
                value={manualDiscount}
                onChange={(e) => setManualDiscount(e.target.value)}
                placeholder="VD: 500000"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            {/* Price Breakdown */}
            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 mb-1">
                <Receipt className="w-4 h-4" />
                Tóm tắt hóa đơn sẽ khởi tạo (Invoices)
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Học phí gốc (GrossAmount)</span>
                <span className="font-medium">{formatVND(pricing.gross)}</span>
              </div>
              <div className="flex justify-between text-xs text-emerald-700">
                <span>
                  Giảm giá {promoCode ? `(${promoCode})` : ''}
                </span>
                <span className="font-medium">- {formatVND(pricing.discount)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-indigo-900 pt-2 border-t border-indigo-200">
                <span>Tổng thanh toán (TotalAmount)</span>
                <span>{formatVND(pricing.total)}</span>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting || !courseId}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Xác nhận đăng ký & xuất hóa đơn
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
