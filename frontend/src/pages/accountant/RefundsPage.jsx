import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  Loader2,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import {
  fetchAccountantRefunds,
  fetchAccountantInvoices,
  previewAccountantRefund,
  createAccountantRefund,
  processAccountantRefund,
} from '../../services/api';
import { formatDateTime, formatVND } from '../../constants/roles';

export default function RefundsPage() {
  const [refunds, setRefunds] = useState([]);
  const [paidInvoices, setPaidInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [invoiceId, setInvoiceId] = useState('');
  const [preview, setPreview] = useState(null);
  const [requestedAmount, setRequestedAmount] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const [processModal, setProcessModal] = useState(null); // { item, decision }
  const [approvedAmount, setApprovedAmount] = useState('');
  const [processNote, setProcessNote] = useState('');

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, iRes] = await Promise.all([
        fetchAccountantRefunds(),
        fetchAccountantInvoices(),
      ]);
      setRefunds(rRes.data.items || []);
      setPaidInvoices((iRes.data.items || []).filter((i) => i.paidAmount > 0 && i.Status !== 'REFUNDED'));
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải danh sách hoàn phí');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!createOpen || !invoiceId) {
      setPreview(null);
      return;
    }
    previewAccountantRefund(invoiceId)
      .then((res) => {
        setPreview(res.data);
        setRequestedAmount(String(res.data.suggestedRefundAmount));
      })
      .catch(() => setPreview(null));
  }, [createOpen, invoiceId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createAccountantRefund({
        InvoiceID: Number(invoiceId),
        RequestedAmount: Number(requestedAmount),
        Reason: reason.trim(),
      });
      setCreateOpen(false);
      setReason('');
      showToast('success', 'Đã tạo yêu cầu hoàn phí mới');
      await loadData();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Tạo yêu cầu hoàn phí thất bại');
    } finally {
      setSaving(false);
    }
  };

  const handleProcess = async (e) => {
    e.preventDefault();
    if (!processModal) return;
    setSaving(true);
    try {
      await processAccountantRefund(processModal.item.RefundRequestID, {
        Decision: processModal.decision,
        ApprovedAmount: processModal.decision === 'REJECTED' ? null : Number(approvedAmount),
        ProcessNote: processNote.trim() || null,
      });
      setProcessModal(null);
      showToast('success', 'Đã xử lý yêu cầu hoàn phí!');
      await loadData();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Xử lý hoàn phí thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title="Xử lý Hoàn phí học viên"
      subtitle="UC 4.2.19 — Tính số tiền hoàn tự động dựa trên số buổi chưa học"
      actions={
        <>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            onClick={() => {
              setInvoiceId(paidInvoices[0] ? String(paidInvoices[0].InvoiceID) : '');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Lập yêu cầu hoàn phí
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

      <div className="space-y-3">
        {refunds.map((r) => (
          <div key={r.RefundRequestID} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-slate-700">#{r.RefundRequestID} • HĐ #{r.InvoiceID}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  r.Status === 'PROCESSED' ? 'bg-emerald-100 text-emerald-700' : r.Status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                }`}>
                  {r.Status}
                </span>
                <span className="text-xs text-slate-400">{formatDateTime(r.CreatedAt)}</span>
              </div>
              <p className="text-sm font-bold text-slate-900">
                {r.Student.FullName} — {r.Invoice.Course.CourseName}
              </p>
              <p className="text-xs text-slate-600">
                Tiến độ: <strong>{r.CompletedSessions}/{r.TotalSessions}</strong> buổi đã học • Còn lại <strong>{r.RemainingSessions} buổi</strong> • Đã đóng: <strong>{formatVND(r.paidAmount)}</strong>
              </p>
              <p className="text-xs text-indigo-700 font-semibold">
                Yêu cầu hoàn: {formatVND(r.RequestedAmount)}
                {r.ApprovedAmount !== null && ` • Đã duyệt hoàn: ${formatVND(r.ApprovedAmount)}`}
              </p>
              <p className="text-xs text-slate-700 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">{r.Reason}</p>
            </div>
            {['PENDING', 'APPROVED'].includes(r.Status) && (
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => { setProcessModal({ item: r, decision: 'REJECTED' }); setApprovedAmount(''); setProcessNote(''); }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold"
                >
                  <XCircle className="w-4 h-4" /> Từ chối
                </button>
                <button
                  onClick={() => { setProcessModal({ item: r, decision: 'PROCESSED' }); setApprovedAmount(String(r.RequestedAmount)); setProcessNote(''); }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4" /> Xác nhận hoàn tiền
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Create Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Lập yêu cầu hoàn phí</h2>
              <button onClick={() => setCreateOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Chọn hóa đơn đã thanh toán *</label>
                <select required value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                  {paidInvoices.map((inv) => (
                    <option key={inv.InvoiceID} value={inv.InvoiceID}>
                      HĐ #{inv.InvoiceID} — {inv.Student.FullName} (Đã đóng: {formatVND(inv.paidAmount)})
                    </option>
                  ))}
                </select>
              </div>
              {preview && (
                <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs space-y-1">
                  <p>Số buổi còn lại: <strong>{preview.remainingSessions} / {preview.totalSessions}</strong> (đã học {preview.completedSessions} buổi)</p>
                  <p>Gợi ý hoàn theo tỷ lệ: <strong className="text-indigo-700">{formatVND(preview.suggestedRefundAmount)}</strong></p>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Số tiền đề xuất hoàn (VNĐ) *</label>
                <input type="number" min={0} required value={requestedAmount} onChange={(e) => setRequestedAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lý do hoàn phí *</label>
                <textarea rows={3} required value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 text-white text-sm font-semibold">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />} Tạo yêu cầu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Process Modal */}
      {processModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {processModal.decision === 'PROCESSED' ? 'Xác nhận hoàn tiền' : 'Từ chối yêu cầu hoàn phí'}
              </h2>
              <button onClick={() => setProcessModal(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleProcess} className="p-6 space-y-4">
              {processModal.decision === 'PROCESSED' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số tiền hoàn thực tế (VNĐ) *</label>
                  <input type="number" min={0} required value={approvedAmount} onChange={(e) => setApprovedAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold" />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ghi chú xử lý</label>
                <textarea rows={3} value={processNote} onChange={(e) => setProcessNote(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setProcessModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button type="submit" disabled={saving} className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold ${processModal.decision === 'PROCESSED' ? 'bg-emerald-600' : 'bg-red-600'}`}>
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />} Xác nhận
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
