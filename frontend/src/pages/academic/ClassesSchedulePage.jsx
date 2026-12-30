import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  CalendarPlus,
  Users,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  X,
  Loader2,
  Clock,
  Ban,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import {
  fetchAcademicClasses,
  createAcademicClass,
  fetchAcademicCourses,
  fetchAcademicRooms,
  fetchAcademicTeachers,
  fetchAcademicSchedules,
  checkAcademicScheduleConflict,
  createAcademicSchedule,
  updateAcademicSchedule,
  fetchAcademicClassRoster,
  enrollAcademicStudent,
  updateAcademicEnrollmentStatus,
} from '../../services/api';
import { formatDate, formatDateTime, formatVND } from '../../constants/roles';

function toLocalDateTimeInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export default function ClassesSchedulePage() {
  const [classes, setClasses] = useState([]);
  const [courses, setCourses] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [selectedClassFilter, setSelectedClassFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Create Class Modal
  const [classModal, setClassModal] = useState(false);
  const [classForm, setClassForm] = useState({
    CourseID: '',
    TeacherID: '',
    ClassCode: '',
    StartDate: new Date().toISOString().slice(0, 10),
    EndDate: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
    MaxStudents: '15',
    Status: 'OPEN',
  });

  // Schedule Modal + Real-time Conflict Check (UC 4.2.11)
  const [schedModal, setSchedModal] = useState(false);
  const defaultStart = new Date();
  defaultStart.setHours(18, 0, 0, 0);
  const defaultEnd = new Date(defaultStart.getTime() + 2 * 3600000);
  const [schedForm, setSchedForm] = useState({
    ClassID: '',
    RoomID: '',
    TeacherID: '',
    StartAt: toLocalDateTimeInput(defaultStart),
    EndAt: toLocalDateTimeInput(defaultEnd),
    SessionType: 'REGULAR',
  });
  const [conflictState, setConflictState] = useState({ checking: false, hasConflict: false, conflicts: [] });

  // Roster / Enrollment Modal (UC 4.2.12)
  const [rosterModalClass, setRosterModalClass] = useState(null);
  const [rosterData, setRosterData] = useState(null);
  const [rosterLoading, setRosterLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [clsRes, cRes, rRes, tRes, sRes] = await Promise.all([
        fetchAcademicClasses(),
        fetchAcademicCourses(),
        fetchAcademicRooms(),
        fetchAcademicTeachers(),
        fetchAcademicSchedules(selectedClassFilter ? { classId: selectedClassFilter } : {}),
      ]);
      setClasses(clsRes.data.items || []);
      setCourses(cRes.data.items || []);
      setRooms(rRes.data.items || []);
      setTeachers(tRes.data.items || []);
      setSchedules(sRes.data.items || []);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải dữ liệu lớp học');
    } finally {
      setLoading(false);
    }
  }, [selectedClassFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Real-time conflict check whenever Room/Teacher/Time changes inside Schedule Modal
  useEffect(() => {
    if (!schedModal || !schedForm.TeacherID || !schedForm.StartAt || !schedForm.EndAt) {
      return undefined;
    }
    const start = new Date(schedForm.StartAt);
    const end = new Date(schedForm.EndAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      setConflictState({ checking: false, hasConflict: false, conflicts: [] });
      return undefined;
    }

    setConflictState((prev) => ({ ...prev, checking: true }));
    const timer = setTimeout(async () => {
      try {
        const res = await checkAcademicScheduleConflict({
          RoomID: schedForm.RoomID ? Number(schedForm.RoomID) : null,
          TeacherID: Number(schedForm.TeacherID),
          StartAt: start.toISOString(),
          EndAt: end.toISOString(),
        });
        setConflictState({
          checking: false,
          hasConflict: res.data.hasConflict,
          conflicts: res.data.conflicts || [],
        });
      } catch {
        setConflictState({ checking: false, hasConflict: false, conflicts: [] });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [schedModal, schedForm.RoomID, schedForm.TeacherID, schedForm.StartAt, schedForm.EndAt]);

  const handleCreateClass = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await createAcademicClass({
        CourseID: Number(classForm.CourseID),
        TeacherID: classForm.TeacherID ? Number(classForm.TeacherID) : null,
        ClassCode: classForm.ClassCode.trim().toUpperCase(),
        StartDate: classForm.StartDate,
        EndDate: classForm.EndDate,
        MaxStudents: Number(classForm.MaxStudents),
        Status: classForm.Status,
      });
      setClassModal(false);
      showToast('success', `Đã mở lớp mới ${classForm.ClassCode.toUpperCase()}`);
      await loadAll();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Mở lớp học thất bại');
    } finally {
      setSaving(false);
    }
  };

  const openScheduleModal = (cls = null) => {
    setFormError(null);
    setConflictState({ checking: false, hasConflict: false, conflicts: [] });
    const targetCls = cls || classes[0];
    setSchedForm({
      ClassID: targetCls ? String(targetCls.ClassID) : '',
      RoomID: rooms[0] ? String(rooms[0].RoomID) : '',
      TeacherID: targetCls?.TeacherID
        ? String(targetCls.TeacherID)
        : teachers[0]
        ? String(teachers[0].TeacherID)
        : '',
      StartAt: toLocalDateTimeInput(defaultStart),
      EndAt: toLocalDateTimeInput(defaultEnd),
      SessionType: 'REGULAR',
    });
    setSchedModal(true);
  };

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await createAcademicSchedule({
        ClassID: Number(schedForm.ClassID),
        RoomID: schedForm.RoomID ? Number(schedForm.RoomID) : null,
        TeacherID: Number(schedForm.TeacherID),
        StartAt: new Date(schedForm.StartAt).toISOString(),
        EndAt: new Date(schedForm.EndAt).toISOString(),
        SessionType: schedForm.SessionType,
      });
      setSchedModal(false);
      showToast('success', 'Đã xếp buổi học mới thành công (không trùng lịch)');
      await loadAll();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Xếp lịch thất bại');
      if (err.response?.data?.details?.conflicts) {
        setConflictState({
          checking: false,
          hasConflict: true,
          conflicts: err.response.data.details.conflicts,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancelSchedule = async (s) => {
    if (!window.confirm(`Hủy buổi học lớp ${s.Class.ClassCode} lúc ${formatDateTime(s.StartAt)}?`)) return;
    try {
      await updateAcademicSchedule(s.ScheduleID, { Status: 'CANCELLED' });
      showToast('success', 'Đã hủy buổi học');
      await loadAll();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể hủy buổi học');
    }
  };

  const openRosterModal = async (cls) => {
    setRosterModalClass(cls);
    setRosterLoading(true);
    try {
      const res = await fetchAcademicClassRoster(cls.ClassID);
      setRosterData(res.data);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải danh sách học viên');
    } finally {
      setRosterLoading(false);
    }
  };

  const handleEnroll = async (studentId, status) => {
    if (!rosterModalClass) return;
    try {
      await enrollAcademicStudent(rosterModalClass.ClassID, { StudentID: Number(studentId), Status: status });
      showToast('success', `Đã thêm học viên vào lớp với trạng thái ${status}`);
      const res = await fetchAcademicClassRoster(rosterModalClass.ClassID);
      setRosterData(res.data);
      await loadAll();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể phân bổ học viên');
    }
  };

  const handleEnrollmentStatus = async (enrollmentId, nextStatus) => {
    try {
      await updateAcademicEnrollmentStatus(enrollmentId, nextStatus);
      showToast('success', `Đã cập nhật ghi danh sang ${nextStatus}`);
      const res = await fetchAcademicClassRoster(rosterModalClass.ClassID);
      setRosterData(res.data);
      await loadAll();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể đổi trạng thái ghi danh');
    }
  };

  return (
    <AppLayout
      title="Lớp học, Xếp lịch & Phân bổ học viên"
      subtitle="UC 4.2.11 & UC 4.2.12 — Thuật toán chặn trùng phòng/GV và kiểm tra điều kiện học phí"
      actions={
        <>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            onClick={() => openScheduleModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <CalendarPlus className="w-4 h-4" />
            Xếp lịch học
          </button>
          <button
            onClick={() => {
              setFormError(null);
              setClassForm((prev) => ({
                ...prev,
                CourseID: courses[0] ? String(courses[0].CourseID) : '',
                TeacherID: teachers[0] ? String(teachers[0].TeacherID) : '',
              }));
              setClassModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Mở lớp mới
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
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Classes Cards */}
      <section className="mb-6">
        <h2 className="text-sm font-bold text-slate-900 mb-3">Danh sách lớp học ({classes.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {classes.map((cls) => {
            const pct = Math.min(100, Math.round((cls.activeStudents / cls.MaxStudents) * 100));
            return (
              <div key={cls.ClassID} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-sky-700">{cls.ClassCode}</span>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">{cls.Course.CourseName}</h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                    {cls.Status}
                  </span>
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <p>GV: <strong>{cls.Teacher?.User?.FullName || 'Chưa phân công'}</strong></p>
                  <p>{formatDate(cls.StartDate)} → {formatDate(cls.EndDate)}</p>
                  <p>Buổi học: <strong>{cls.doneSessions}</strong> đã dạy / <strong>{cls.totalSessionsScheduled}</strong> đã xếp</p>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-medium mb-1">
                    <span className="text-slate-500">Sĩ số ACTIVE</span>
                    <span className="text-slate-900 font-bold">{cls.activeStudents} / {cls.MaxStudents}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-sky-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  {cls.pendingStudents > 0 && (
                    <p className="text-[11px] text-amber-700 mt-1">+{cls.pendingStudents} HV chờ xếp lớp (PENDING)</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => openRosterModal(cls)}
                    className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                  >
                    <Users className="w-3.5 h-3.5" /> Học viên
                  </button>
                  <button
                    onClick={() => openScheduleModal(cls)}
                    className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" /> Xếp lịch
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Schedules Table */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Thời khóa biểu ({schedules.length} buổi)</h2>
            <p className="text-xs text-slate-500">Toàn bộ các buổi học đã xếp theo khoảng [StartAt, EndAt]</p>
          </div>
          <select
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
          >
            <option value="">Tất cả lớp học</option>
            {classes.map((cls) => (
              <option key={cls.ClassID} value={cls.ClassID}>
                {cls.ClassCode}
              </option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Thời gian</th>
                <th className="px-4 py-3 font-semibold">Lớp học</th>
                <th className="px-4 py-3 font-semibold">Phòng</th>
                <th className="px-4 py-3 font-semibold">Giáo viên</th>
                <th className="px-4 py-3 font-semibold">Loại</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schedules.map((s) => (
                <tr key={s.ScheduleID} className={s.Status === 'CANCELLED' ? 'opacity-55 bg-slate-50' : 'hover:bg-slate-50'}>
                  <td className="px-4 py-3 text-xs whitespace-nowrap font-medium text-slate-800">
                    <Clock className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                    {formatDateTime(s.StartAt)} → {new Date(s.EndAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-mono font-bold text-sky-700">{s.Class.ClassCode}</p>
                    <p className="text-[11px] text-slate-500">{s.Class.Course.CourseName}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                    {s.Room?.RoomName || 'Online'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                    {s.Teacher?.User?.FullName}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${s.SessionType === 'MAKEUP' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>
                      {s.SessionType}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        s.Status === 'DONE'
                          ? 'bg-emerald-100 text-emerald-700'
                          : s.Status === 'CANCELLED'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      {s.Status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {s.Status === 'SCHEDULED' && !s.billedInPayroll && (
                      <button
                        onClick={() => handleCancelSchedule(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-red-600 text-xs hover:bg-red-50"
                      >
                        <Ban className="w-3 h-3" /> Hủy
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Open Class Modal */}
      {classModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Mở lớp học mới</h2>
              <button onClick={() => setClassModal(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateClass} className="p-6 space-y-4">
              {formError && <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mã lớp (ClassCode) *</label>
                <input required placeholder="VD: IELTS-FND-K2602" value={classForm.ClassCode} onChange={(e) => setClassForm({ ...classForm, ClassCode: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Khóa học *</label>
                <select required value={classForm.CourseID} onChange={(e) => setClassForm({ ...classForm, CourseID: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                  {courses.map((c) => (
                    <option key={c.CourseID} value={c.CourseID}>{c.CourseCode} — {c.CourseName}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Giáo viên chính</label>
                  <select value={classForm.TeacherID} onChange={(e) => setClassForm({ ...classForm, TeacherID: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                    <option value="">-- Chưa chọn --</option>
                    {teachers.map((t) => (
                      <option key={t.TeacherID} value={t.TeacherID}>{t.User.FullName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sĩ số tối đa *</label>
                  <input type="number" min={1} required value={classForm.MaxStudents} onChange={(e) => setClassForm({ ...classForm, MaxStudents: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày bắt đầu *</label>
                  <input type="date" required value={classForm.StartDate} onChange={(e) => setClassForm({ ...classForm, StartDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày kết thúc *</label>
                  <input type="date" required value={classForm.EndDate} onChange={(e) => setClassForm({ ...classForm, EndDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setClassModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold disabled:opacity-60">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />} Mở lớp
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Modal with Hard Rule #2 Real-Time Conflict Check */}
      {schedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Xếp buổi học mới</h2>
                <p className="text-xs text-slate-500">Tự động phát hiện trùng phòng & trùng giáo viên</p>
              </div>
              <button onClick={() => setSchedModal(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateSchedule} className="p-6 space-y-4">
              {formError && <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lớp học *</label>
                <select required value={schedForm.ClassID} onChange={(e) => setSchedForm({ ...schedForm, ClassID: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                  {classes.map((cls) => (
                    <option key={cls.ClassID} value={cls.ClassID}>{cls.ClassCode} — {cls.Course.CourseName}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phòng học</label>
                  <select value={schedForm.RoomID} onChange={(e) => setSchedForm({ ...schedForm, RoomID: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                    <option value="">-- Online không cố định --</option>
                    {rooms.map((r) => (
                      <option key={r.RoomID} value={r.RoomID}>{r.RoomName} ({r.Capacity} HV • {r.Status})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Giáo viên *</label>
                  <select required value={schedForm.TeacherID} onChange={(e) => setSchedForm({ ...schedForm, TeacherID: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                    {teachers.map((t) => (
                      <option key={t.TeacherID} value={t.TeacherID}>{t.User.FullName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bắt đầu (StartAt) *</label>
                  <input type="datetime-local" required value={schedForm.StartAt} onChange={(e) => setSchedForm({ ...schedForm, StartAt: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kết thúc (EndAt) *</label>
                  <input type="datetime-local" required value={schedForm.EndAt} onChange={(e) => setSchedForm({ ...schedForm, EndAt: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Loại buổi học</label>
                <select value={schedForm.SessionType} onChange={(e) => setSchedForm({ ...schedForm, SessionType: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                  <option value="REGULAR">REGULAR (Buổi chính khóa)</option>
                  <option value="MAKEUP">MAKEUP (Buổi dạy bù)</option>
                </select>
              </div>

              {/* Real-time Conflict Status Box */}
              {conflictState.checking ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                  Đang kiểm tra xung đột phòng học và lịch giáo viên...
                </div>
              ) : conflictState.hasConflict ? (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-1.5">
                  <p className="text-xs font-bold text-red-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-red-600" />
                    XUNG ĐỘT LỊCH HỌC — KHÔNG THỂ LƯU!
                  </p>
                  {conflictState.conflicts.map((c) => (
                    <p key={c.scheduleId} className="text-xs text-red-700">• {c.message}</p>
                  ))}
                </div>
              ) : (
                <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  Khung giờ hợp lệ, không trùng phòng hay giáo viên.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSchedModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button
                  type="submit"
                  disabled={saving || conflictState.checking || conflictState.hasConflict}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Lưu lịch học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Roster & Allocation Modal (UC 4.2.12) */}
      {rosterModalClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Phân bổ học viên — {rosterModalClass.ClassCode}
                </h2>
                {rosterData && (
                  <p className="text-xs text-slate-500">
                    Sĩ số ACTIVE: <strong>{rosterData.classInfo.activeStudentsCount}/{rosterData.classInfo.effectiveMaxCapacity}</strong> • Điều kiện học phí tối thiểu: <strong>{rosterData.classInfo.minTuitionRatioPercent}%</strong>
                  </p>
                )}
              </div>
              <button onClick={() => { setRosterModalClass(null); setRosterData(null); }} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 overflow-y-auto space-y-6">
              {rosterLoading || !rosterData ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-sky-600" />
                  Đang kiểm tra sĩ số & học phí...
                </div>
              ) : (
                <>
                  <div>
                    <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">
                      Học viên hiện tại ({rosterData.roster.length})
                    </h3>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {rosterData.roster.map((r) => (
                        <div key={r.EnrollmentID} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-white">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{r.FullName}</p>
                            <p className="text-xs text-slate-500">
                              Học phí: {r.tuition.paidRatio}% ({formatVND(r.tuition.paidAmount)} / {formatVND(r.tuition.totalAmount)})
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.Status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : r.Status === 'PENDING' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'
                            }`}>
                              {r.Status}
                            </span>
                            {r.Status === 'PENDING' && (
                              <button
                                onClick={() => handleEnrollmentStatus(r.EnrollmentID, 'ACTIVE')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                Kích hoạt ACTIVE
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">
                      Học viên chưa vào lớp ({rosterData.candidates.length})
                    </h3>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
                      {rosterData.candidates.map((cand) => (
                        <div key={cand.StudentID} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-white">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{cand.FullName}</p>
                            <p className={`text-xs ${cand.tuition.eligible ? 'text-emerald-700' : 'text-red-600'}`}>
                              {cand.tuition.eligible ? '✓ Đủ ĐK học phí' : '✗ Chưa đủ ĐK học phí'} ({cand.tuition.paidRatio}% — HĐ: {cand.tuition.invoiceStatus})
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => handleEnroll(cand.StudentID, 'PENDING')}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                            >
                              Thêm PENDING
                            </button>
                            <button
                              onClick={() => handleEnroll(cand.StudentID, 'ACTIVE')}
                              className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                            >
                              Xếp ACTIVE
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
