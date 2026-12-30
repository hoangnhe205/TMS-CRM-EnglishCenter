import React, { useCallback, useEffect, useState } from 'react';
import {
  Calculator,
  Send,
  FileText,
  Pencil,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Loader2,
  X,
  Banknote,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PayslipModal from '../../components/finance/PayslipModal';
import {
  fetchAccountantPayroll,
  generateAccountantPayroll,
  adjustAccountantPayroll,
  submitAccountantPayroll,
  markAccountantPayrollPaid,
  fetchAccountantPayslip,
} from '../../services/api';
import { formatVND } from '../../constants/roles';

function getCurrentMonth() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
}

export default function PayrollPage() {
  const [periodMonth, setPeriodMonth] = useState(getCurrentMonth());
  const [payrolls, setPayrolls] = useState([]);
  const [unbilledPreview, setUnbilledPreview] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState(null);

  const [adjModal, setAdjModal] = useState(null);
  const [adjAmount, setAdjAmount] = useState('0');
  const [adjReason, setAdjReason] = useState('');
  const [adjError, setAdjError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [payslipData, setPayslipData] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAccountantPayroll({ periodMonth });
      setPayrolls(res.data.payrolls || []);
      setUnbilledPreview(res.data.unbilledPreview || []);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải dữ liệu bảng lương');
    } finally {
      setLoading(false);
    }
  }, [periodMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await generateAccountantPayroll({ PeriodMonth: periodMonth });
      showToast('success', res.message || `Đã tính bảng lương kỳ ${periodMonth}`);
      await loadData();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Tính bảng lương thất bại');
    } finally {
      setGenerating(false);
    }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    setAdjError(null);
    setSaving(true);
    try {
      await adjustAccountantPayroll(adjModal.PayrollID, {
        AdjustmentAmount: Number(adjAmount),
        AdjustmentReason: adjReason.trim() || null,
      });
      setAdjModal(null);
      showToast('success', 'Đã cập nhật điều chỉnh lương');
      await loadData();
    } catch (err) {
      setAdjError(err.response?.data?.message || 'Điều chỉnh thất bại');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitDirector = async (id) => {
    try {
      await submitAccountantPayroll(id);
      showToast('success', 'Đã trình duyệt bảng lương sang Ban Giám đốc');
      await loadData();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Trình duyệt thất bại');
    }
  };

  const handleMarkPaid = async (id) => {
    try {
      await markAccountantPayrollPaid(id);
      showToast('success', 'Đã xác nhận chi trả & phát hành phiếu lương điện tử');
      await loadData();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể xác nhận chi trả');
    }
  };

  const openPayslip = async (id) => {
    try {
      const res = await fetchAccountantPayslip(id);
      setPayslipData(res.data);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể mở phiếu lương');
    }
  };

  return (
    <AppLayout
      title="Tính bảng lương giảng dạy"
      subtitle="UC 4.2.20 — Gom buổi DONE chưa tính lương, snapshot AppliedHourlyRate = HourlyRate × RateFactor"
      actions={
        <>
          <input
            type="month"
            value={periodMonth}
            onChange={(e) => setPeriodMonth(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
          />
          <button onClick={loadData} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
          </button>
        </>
      }
    >
      {toast && (
        <div className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Unbilled Preview Box */}
      <section className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-bold text-indigo-950">
              Buổi dạy DONE chưa tính lương đến cuối kỳ {periodMonth} ({unbilledPreview.length} GV)
            </h2>
            <p className="text-xs text-indigo-700">
              Hệ thống chốt snapshot đơn giá vào `Payroll_Details`, chống tính trùng tuyệt đối.
            </p>
          </div>
          <button
            onClick={handleGenerate}
            disabled={generating || unbilledPreview.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
            Tính bảng lương kỳ {periodMonth}
          </button>
        </div>

        {unbilledPreview.length === 0 ? (
          <p className="text-xs text-indigo-700/80">Tất cả buổi dạy DONE trong kỳ đã được tính lương.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {unbilledPreview.map((item) => (
              <div key={item.teacherId} className="bg-white rounded-xl border border-indigo-200 p-3.5 text-xs space-y-1">
                <p className="font-bold text-slate-900">{item.teacherName}</p>
                <p className="text-slate-600">{item.sessionsCount} buổi • <strong>{item.totalHours} giờ</strong></p>
                <p className="font-bold text-emerald-700">Tạm tính: {formatVND(item.estimatedBaseAmount)}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Payroll List */}
      <section className="space-y-3">
        {payrolls.map((p) => (
          <div key={p.PayrollID} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">{p.PeriodMonth}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    p.Status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : p.Status === 'APPROVED' ? 'bg-indigo-100 text-indigo-700' : p.Status === 'PENDING' ? 'bg-amber-100 text-amber-800' : p.Status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {p.Status}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1">{p.Teacher?.User?.FullName}</h3>
                <p className="text-xs text-slate-500">
                  {p.Details.length} buổi • {p.TotalHours}h • Lương cơ bản: <strong>{formatVND(p.BaseAmount)}</strong> • Điều chỉnh: <strong>{formatVND(p.AdjustmentAmount)}</strong>
                  {p.AdjustmentReason && ` (${p.AdjustmentReason})`}
                </p>
              </div>

              <div className="flex flex-col sm:items-end gap-2">
                <p className="text-lg font-bold text-indigo-700">{formatVND(p.TotalAmount)}</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => openPayslip(p.PayrollID)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="w-3.5 h-3.5" /> Phiếu lương
                  </button>
                  {['DRAFT', 'REJECTED'].includes(p.Status) && (
                    <>
                      <button
                        onClick={() => {
                          setAdjModal(p);
                          setAdjAmount(String(p.AdjustmentAmount));
                          setAdjReason(p.AdjustmentReason || '');
                          setAdjError(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Điều chỉnh
                      </button>
                      <button
                        onClick={() => handleSubmitDirector(p.PayrollID)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
                      >
                        <Send className="w-3.5 h-3.5" /> Trình duyệt GĐ
                      </button>
                    </>
                  )}
                  {p.Status === 'APPROVED' && (
                    <button
                      onClick={() => handleMarkPaid(p.PayrollID)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      <Banknote className="w-3.5 h-3.5" /> Xác nhận chi trả
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Adjust Modal */}
      {adjModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Điều chỉnh lương — {adjModal.Teacher?.User?.FullName}</h2>
              <button onClick={() => setAdjModal(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAdjust} className="p-6 space-y-4">
              {adjError && <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{adjError}</div>}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Số tiền điều chỉnh (+/- VNĐ) *</label>
                <input type="number" required value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lý do điều chỉnh {Number(adjAmount) !== 0 && <span className="text-red-600">* (Bắt buộc)</span>}
                </label>
                <textarea rows={3} required={Number(adjAmount) !== 0} value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="VD: Thưởng dạy thay lớp IELTS" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAdjModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 text-white text-sm font-semibold">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />} Lưu điều chỉnh
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PayslipModal payslipData={payslipData} onClose={() => setPayslipData(null)} />
    </AppLayout>
  );
}
