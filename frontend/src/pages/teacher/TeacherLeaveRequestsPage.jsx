import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarOff,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import {
  fetchTeacherLeaveRequests,
  createTeacherLeaveRequest,
} from '../../services/api';
import { formatDateTime } from '../../constants/roles';

export default function TeacherLeaveRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [upcomingSchedules, setUpcomingSchedules] = useState([]);
  const [colleagues, setColleagues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [scheduleId, setScheduleId] = useState('');
  const [requestType, setRequestType] = useState('MAKEUP');
  const [proposedStart, setProposedStart] = useState('');
  const [proposedEnd, setProposedEnd] = useState('');
  const [substituteId, setSubstituteId] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchTeacherLeaveRequests();
      setRequests(res.data.requests || []);
      const upcoming = res.data.upcomingSchedules || [];
      setUpcomingSchedules(upcoming);
      setColleagues(res.data.colleagueTeachers || []);
      if (upcoming.length > 0 && !scheduleId) {
        setScheduleId(String(upcoming[0].ScheduleID));
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  }, [scheduleId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ScheduleID: Number(scheduleId),
        RequestType: requestType,
        Reason: reason.trim(),
      };
      if (requestType === 'MAKEUP') {
        payload.ProposedStartAt = proposedStart ? new Date(proposedStart).toISOString() : null;
        payload.ProposedEndAt = proposedEnd ? new Date(proposedEnd).toISOString() : null;
      }
      if (requestType === 'SUBSTITUTE') {
        payload.SubstituteTeacherID = substituteId ? Number(substituteId) : null;
      }
      await createTeacherLeaveRequest(payload);
      setReason('');
      setProposedStart('');
      setProposedEnd('');
      showToast('success', 'Đã gửi yêu cầu đến bộ phận Giáo vụ!');
      await loadData();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Gửi yêu cầu thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Báo bận & Xin dạy bù"
      subtitle="UC 4.2.17 — Gửi yêu cầu nghỉ buổi, dạy bù hoặc nhờ giáo viên dạy thay"
    >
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
        {/* Request Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <CalendarOff className="w-4 h-4 text-emerald-600" />
            Gửi yêu cầu mới
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Chọn buổi học *</label>
            <select
              required
              value={scheduleId}
              onChange={(e) => setScheduleId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
            >
              {upcomingSchedules.length === 0 && <option value="">Không có buổi SCHEDULED sắp tới</option>}
              {upcomingSchedules.map((s) => (
                <option key={s.ScheduleID} value={s.ScheduleID}>
                  {s.Class.ClassCode} • {formatDateTime(s.StartAt)} ({s.Room?.RoomName || 'Online'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { value: 'MAKEUP', label: 'Xin dạy bù' },
              { value: 'SUBSTITUTE', label: 'Dạy thay' },
              { value: 'LEAVE', label: 'Báo nghỉ' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRequestType(opt.value)}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  requestType === opt.value
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {requestType === 'MAKEUP' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bắt đầu dạy bù *</label>
                <input
                  type="datetime-local"
                  required
                  value={proposedStart}
                  onChange={(e) => setProposedStart(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kết thúc dạy bù *</label>
                <input
                  type="datetime-local"
                  required
                  value={proposedEnd}
                  onChange={(e) => setProposedEnd(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </div>
          )}

          {requestType === 'SUBSTITUTE' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Giáo viên dạy thay đề xuất *</label>
              <select
                required
                value={substituteId}
                onChange={(e) => setSubstituteId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              >
                <option value="">-- Chọn giáo viên --</option>
                {colleagues.map((t) => (
                  <option key={t.TeacherID} value={t.TeacherID}>
                    {t.User.FullName} ({t.Specialization})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Lý do chi tiết *</label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Trình bày lý do báo bận/đề xuất dạy bù..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !scheduleId}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Gửi yêu cầu đến Giáo vụ
          </button>
        </form>

        {/* History */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Lịch sử đơn đã gửi ({requests.length})</h2>
          {loading ? (
            <div className="py-10 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-600" /></div>
          ) : requests.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">Bạn chưa gửi yêu cầu nào.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <div key={req.LeaveRequestID} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {req.RequestType}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      req.Status === 'PENDING' ? 'bg-amber-100 text-amber-800' : req.Status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {req.Status}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900">
                    {req.Schedule.Class.ClassCode} — {formatDateTime(req.Schedule.StartAt)}
                  </p>
                  {req.ProposedStartAt && (
                    <p className="text-xs text-indigo-700">
                      Đề xuất bù: {formatDateTime(req.ProposedStartAt)}
                    </p>
                  )}
                  <p className="text-xs text-slate-600">{req.Reason}</p>
                  {req.ReviewNote && (
                    <p className="text-xs text-emerald-800 bg-emerald-50 rounded-lg px-2.5 py-1.5 border border-emerald-200">
                      Phản hồi Giáo vụ: {req.ReviewNote}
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
