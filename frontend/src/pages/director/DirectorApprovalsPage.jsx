import React, { useCallback, useEffect, useState } from 'react';
import {
  Wallet,
  BadgeDollarSign,
  CheckCircle2,
  XCircle,
  FileText,
  RefreshCw,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PayslipModal from '../../components/finance/PayslipModal';
import {
  fetchDirectorApprovals,
  reviewDirectorPayroll,
  reviewDirectorCommission,
  fetchDirectorPayslip,
} from '../../services/api';
import { formatVND } from '../../constants/roles';

export default function DirectorApprovalsPage() {
  const [tab, setTab] = useState('payroll');
  const [payrolls, setPayrolls] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [summary, setSummary] = useState({ pendingPayrollsCount: 0, pendingCommissionsCount: 0, totalPendingAmount: 0 });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [reviewModal, setReviewModal] = useState(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [payslipData, setPayslipData] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchDirectorApprovals();
      setPayrolls(res.data.payrolls || []);
      setCommissions(res.data.commissions || []);
      setSummary(res.data.summary || { pendingPayrollsCount: 0, pendingCommissionsCount: 0, totalPendingAmount: 0 });
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải danh sách phê duyệt');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    setSubmitting(true);
    try {
      if (reviewModal.kind === 'payroll') {
        await reviewDirectorPayroll(reviewModal.item.PayrollID, {
          Decision: reviewModal.decision,
          Note: note.trim() || null,
        });
      } else {
        await reviewDirectorCommission(reviewModal.item.CommissionID, {
          Decision: reviewModal.decision,
          Note: note.trim() || null,
        });
      }
      showToast(
        'success',
        reviewModal.decision === 'APPROVED' ? 'Đã phê duyệt thành công!' : 'Đã từ chối hồ sơ.'
      );
      setReviewModal(null);
      await loadData();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Xử lý phê duyệt thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const openPayslip = async (id) => {
    try {
      const res = await fetchDirectorPayslip(id);
      setPayslipData(res.data);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể mở phiếu lương');
    }
  };

  return (
    <AppLayout
      title="Phê duyệt Bảng lương & Hoa hồng"
      subtitle="UC 4.2.5 — Chỉ Ban Giám đốc được phép duyệt chi & phát hành phiếu lương điện tử"
      actions={
        <button onClick={loadData} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      }
    >
      {toast && (
        <div className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-indigo-900">
          Chờ duyệt: <strong>{summary.pendingPayrollsCount} bảng lương</strong> • <strong>{summary.pendingCommissionsCount} hoa hồng</strong>
        </div>
        <span className="text-sm font-bold text-indigo-700">
          Tổng tiền chờ duyệt: {formatVND(summary.totalPendingAmount)}
        </span>
      </div>

      <div className="flex gap-2 mb-5">
        <button
          onClick={() => setTab('payroll')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border ${tab === 'payroll' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}
        >
          <Wallet className="w-4 h-4" /> Bảng lương ({summary.pendingPayrollsCount} chờ duyệt)
        </button>
        <button
          onClick={() => setTab('commission')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border ${tab === 'commission' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}
        >
          <BadgeDollarSign className="w-4 h-4" /> Hoa hồng ({summary.pendingCommissionsCount} chờ duyệt)
        </button>
      </div>

      {tab === 'payroll' ? (
        <div className="space-y-3">
          {payrolls.map((p) => (
            <div key={p.PayrollID} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100">{p.PeriodMonth}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    p.Status === 'PENDING' ? 'bg-amber-100 text-amber-800' : p.Status === 'APPROVED' || p.Status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}>{p.Status}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1">{p.Teacher?.User?.FullName}</h3>
                <p className="text-xs text-slate-500">
                  {p.Details.length} buổi • {p.TotalHours}h • Cơ bản: {formatVND(p.BaseAmount)} • ĐC: {formatVND(p.AdjustmentAmount)}
                  {p.AdjustmentReason && ` (${p.AdjustmentReason})`}
                </p>
              </div>
              <div className="flex flex-col sm:items-end gap-2">
                <p className="text-lg font-bold text-indigo-700">{formatVND(p.TotalAmount)}</p>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => openPayslip(p.PayrollID)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50">
                    <FileText className="w-3.5 h-3.5" /> Phiếu lương điện tử
                  </button>
                  {p.Status === 'PENDING' && (
                    <>
                      <button onClick={() => { setReviewModal({ kind: 'payroll', item: p, decision: 'REJECTED' }); setNote(''); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                        <XCircle className="w-3.5 h-3.5" /> Từ chối
                      </button>
                      <button onClick={() => { setReviewModal({ kind: 'payroll', item: p, decision: 'APPROVED' }); setNote(''); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Phê duyệt
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {commissions.map((c) => (
            <div key={c.CommissionID} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100">{c.PeriodMonth}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    c.Status === 'PENDING' ? 'bg-amber-100 text-amber-800' : c.Status === 'APPROVED' || c.Status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}>{c.Status}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1">{c.Sales?.FullName} (@{c.Sales?.Username})</h3>
                <p className="text-xs text-slate-500">
                  Doanh thu: {formatVND(c.QualifiedRevenue)} × {c.CommissionRate}% • ĐC: {formatVND(c.AdjustmentAmount)}
                  {c.AdjustmentReason && ` (${c.AdjustmentReason})`}
                </p>
              </div>
              <div className="flex flex-col sm:items-end gap-2">
                <p className="text-lg font-bold text-indigo-700">{formatVND(c.TotalAmount)}</p>
                {c.Status === 'PENDING' && (
                  <div className="flex gap-1.5">
                    <button onClick={() => { setReviewModal({ kind: 'commission', item: c, decision: 'REJECTED' }); setNote(''); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                      <XCircle className="w-3.5 h-3.5" /> Từ chối
                    </button>
                    <button onClick={() => { setReviewModal({ kind: 'commission', item: c, decision: 'APPROVED' }); setNote(''); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Phê duyệt
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {reviewModal.decision === 'APPROVED' ? 'Xác nhận PHÊ DUYỆT' : 'Xác nhận TỪ CHỐI'}
              </h2>
              <button onClick={() => setReviewModal(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleConfirm} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ghi chú phê duyệt</label>
                <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReviewModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button type="submit" disabled={submitting} className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold ${reviewModal.decision === 'APPROVED' ? 'bg-emerald-600' : 'bg-red-600'}`}>
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />} Xác nhận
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
