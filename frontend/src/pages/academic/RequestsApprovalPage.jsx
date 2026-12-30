import React, { useCallback, useEffect, useState } from 'react';
import {
  FileCheck2,
  CalendarOff,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import {
  fetchAcademicRequests,
  reviewAcademicStudentRequest,
  reviewAcademicTeacherLeaveRequest,
} from '../../services/api';
import { formatDate, formatDateTime } from '../../constants/roles';

export default function RequestsApprovalPage() {
  const [tab, setTab] = useState('student');
  const [studentRequests, setStudentRequests] = useState([]);
  const [teacherRequests, setTeacherRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [reviewModal, setReviewModal] = useState(null); // { kind: 'student'|'teacher', item, decision }
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAcademicRequests();
      setStudentRequests(res.data.studentRequests || []);
      setTeacherRequests(res.data.teacherLeaveRequests || []);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải danh sách yêu cầu');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const openReview = (kind, item, decision) => {
    setReviewModal({ kind, item, decision });
    setReviewNote('');
    setModalError(null);
  };

  const handleConfirmReview = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    setModalError(null);
    setSubmitting(true);
    try {
      if (reviewModal.kind === 'student') {
        await reviewAcademicStudentRequest(reviewModal.item.RequestID, {
          Decision: reviewModal.decision,
          ReviewNote: reviewNote.trim() || null,
        });
      } else {
        await reviewAcademicTeacherLeaveRequest(reviewModal.item.LeaveRequestID, {
          Decision: reviewModal.decision,
          ReviewNote: reviewNote.trim() || null,
        });
      }
      showToast(
        'success',
        reviewModal.decision === 'APPROVED' ? 'Đã phê duyệt yêu cầu thành công!' : 'Đã từ chối yêu cầu.'
      );
      setReviewModal(null);
      await loadRequests();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Xử lý yêu cầu thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingStudent = studentRequests.filter((r) => r.Status === 'PENDING').length;
  const pendingTeacher = teacherRequests.filter((r) => r.Status === 'PENDING').length;

  return (
    <AppLayout
      title="Phê duyệt đơn từ & Báo bận"
      subtitle="UC 4.2.13 — Duyệt đơn bảo lưu/chuyển lớp của học viên và báo bận/dạy bù của giáo viên"
      actions={
        <button
          onClick={loadRequests}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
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
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-5">
        <button
          onClick={() => setTab('student')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border ${
            tab === 'student' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          Đơn học viên ({pendingStudent} chờ duyệt)
        </button>
        <button
          onClick={() => setTab('teacher')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border ${
            tab === 'teacher' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          <CalendarOff className="w-4 h-4" />
          Đơn giáo viên ({pendingTeacher} chờ duyệt)
        </button>
      </div>

      {tab === 'student' ? (
        <div className="space-y-3">
          {studentRequests.map((req) => (
            <div key={req.RequestID} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                    {req.RequestType}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    req.Status === 'PENDING' ? 'bg-amber-100 text-amber-800' : req.Status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {req.Status}
                  </span>
                  <span className="text-xs text-slate-400">{formatDateTime(req.CreatedAt)}</span>
                </div>
                <p className="text-sm font-bold text-slate-900">
                  Học viên: {req.Student.FullName} — Lớp: {req.Enrollment?.Class?.ClassCode || '—'}
                  {req.TargetClass && <span className="text-sky-700"> → {req.TargetClass.ClassCode}</span>}
                </p>
                <p className="text-xs text-slate-500">Người gửi: {req.Submitter.FullName} ({req.Submitter.Role}) • Hiệu lực: {formatDate(req.EffectiveDate)}</p>
                <p className="text-sm text-slate-700 bg-slate-50 rounded-xl px-3.5 py-2 border border-slate-100">{req.Reason}</p>
                {req.ReviewNote && <p className="text-xs text-indigo-700">Ghi chú duyệt: {req.ReviewNote}</p>}
              </div>
              {req.Status === 'PENDING' && (
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => openReview('student', req, 'REJECTED')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                  >
                    <XCircle className="w-4 h-4" /> Từ chối
                  </button>
                  <button
                    onClick={() => openReview('student', req, 'APPROVED')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Duyệt
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {teacherRequests.map((req) => (
            <div key={req.LeaveRequestID} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                    {req.RequestType}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    req.Status === 'PENDING' ? 'bg-amber-100 text-amber-800' : req.Status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {req.Status}
                  </span>
                  <span className="text-xs text-slate-400">{formatDateTime(req.CreatedAt)}</span>
                </div>
                <p className="text-sm font-bold text-slate-900">
                  GV: {req.Teacher.User.FullName} — Lớp: {req.Schedule.Class.ClassCode}
                </p>
                <p className="text-xs text-slate-600">
                  Buổi gốc: {formatDateTime(req.Schedule.StartAt)} ({req.Schedule.Room?.RoomName || 'Online'})
                </p>
                {req.ProposedStartAt && (
                  <p className="text-xs font-semibold text-indigo-700">
                    Đề xuất dạy bù: {formatDateTime(req.ProposedStartAt)} → {new Date(req.ProposedEndAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
                {req.SubstituteTeacher && (
                  <p className="text-xs font-semibold text-emerald-700">
                    GV dạy thay đề xuất: {req.SubstituteTeacher.User.FullName}
                  </p>
                )}
                <p className="text-sm text-slate-700 bg-slate-50 rounded-xl px-3.5 py-2 border border-slate-100">{req.Reason}</p>
                {req.ReviewNote && <p className="text-xs text-indigo-700">Ghi chú duyệt: {req.ReviewNote}</p>}
              </div>
              {req.Status === 'PENDING' && (
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => openReview('teacher', req, 'REJECTED')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                  >
                    <XCircle className="w-4 h-4" /> Từ chối
                  </button>
                  <button
                    onClick={() => openReview('teacher', req, 'APPROVED')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Duyệt
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Review Confirm Modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {reviewModal.decision === 'APPROVED' ? 'Xác nhận PHÊ DUYỆT' : 'Xác nhận TỪ CHỐI'}
              </h2>
              <button onClick={() => setReviewModal(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleConfirmReview} className="p-6 space-y-4">
              {modalError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {modalError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú của Giáo vụ (gửi kèm thông báo)
                </label>
                <textarea
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Nhập ghi chú phản hồi..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReviewModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold disabled:opacity-60 ${
                    reviewModal.decision === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Xác nhận
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
