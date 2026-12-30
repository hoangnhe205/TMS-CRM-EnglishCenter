import React, { useCallback, useEffect, useState } from 'react';
import { Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import ChildSelectorBanner from '../../components/portal/ChildSelectorBanner';
import { usePortalStudent } from '../../context/PortalStudentContext';
import { fetchPortalRequests, createPortalRequest } from '../../services/api';
import { formatDate, formatDateTime } from '../../constants/roles';

export default function PortalRequestsPage() {
  const { selectedStudentId, loadingChildren } = usePortalStudent();
  const [requests, setRequests] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [openClasses, setOpenClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [requestType, setRequestType] = useState('PAUSE');
  const [enrollmentId, setEnrollmentId] = useState('');
  const [targetClassId, setTargetClassId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    if (!selectedStudentId) return;
    setLoading(true);
    try {
      const res = await fetchPortalRequests({ studentId: selectedStudentId });
      setRequests(res.data.requests || []);
      const enrs = res.data.enrollments || [];
      setEnrollments(enrs);
      setOpenClasses(res.data.openClasses || []);
      if (enrs.length > 0) setEnrollmentId(String(enrs[0].EnrollmentID));
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createPortalRequest({
        studentId: Number(selectedStudentId),
        EnrollmentID: enrollmentId ? Number(enrollmentId) : null,
        RequestType: requestType,
        TargetClassID: requestType === 'TRANSFER' && targetClassId ? Number(targetClassId) : null,
        EffectiveDate: effectiveDate || null,
        Reason: reason.trim(),
      });
      setReason('');
      setEffectiveDate('');
      showToast('success', 'Đã gửi đơn trực tuyến đến bộ phận Giáo vụ!');
      await loadData();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Gửi đơn thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Đơn kiến nghị & Bảo lưu"
      subtitle="UC 4.2.25 — Gửi yêu cầu trực tuyến & theo dõi kết quả duyệt từ Giáo vụ"
    >
      <ChildSelectorBanner />

      {toast && (
        <div
          className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Gửi đơn mới</h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { value: 'PAUSE', label: 'Bảo lưu' },
              { value: 'TRANSFER', label: 'Chuyển lớp' },
              { value: 'COMPLAINT', label: 'Kiến nghị' },
              { value: 'OTHER', label: 'Khác' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRequestType(opt.value)}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  requestType === opt.value
                    ? 'bg-cyan-600 text-white border-cyan-600'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {enrollments.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lớp học liên quan</label>
              <select
                value={enrollmentId}
                onChange={(e) => setEnrollmentId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              >
                {enrollments.map((enr) => (
                  <option key={enr.EnrollmentID} value={enr.EnrollmentID}>
                    {enr.Class.ClassCode} — {enr.Class.Course.CourseName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {requestType === 'TRANSFER' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lớp muốn chuyển đến *</label>
              <select
                required
                value={targetClassId}
                onChange={(e) => setTargetClassId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              >
                <option value="">-- Chọn lớp đích --</option>
                {openClasses.map((cls) => (
                  <option key={cls.ClassID} value={cls.ClassID}>
                    {cls.ClassCode} — {cls.Course.CourseName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày dự kiến áp dụng</label>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Lý do chi tiết *</label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mô tả chi tiết lý do hoặc kiến nghị của bạn..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedStudentId}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-bold disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Gửi đơn đến Giáo vụ
          </button>
        </form>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Theo dõi trạng thái đơn ({requests.length})</h2>
          {loading || loadingChildren ? (
            <div className="py-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-cyan-600" /></div>
          ) : requests.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">Chưa có đơn nào được gửi.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <div key={r.RequestID} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                      {r.RequestType}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        r.Status === 'PENDING'
                          ? 'bg-amber-100 text-amber-800'
                          : r.Status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {r.Status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Gửi lúc: {formatDateTime(r.CreatedAt)} • Hiệu lực: {formatDate(r.EffectiveDate)}
                  </p>
                  <p className="text-xs text-slate-700">{r.Reason}</p>
                  {r.ReviewNote && (
                    <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                      Phản hồi Giáo vụ: {r.ReviewNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
