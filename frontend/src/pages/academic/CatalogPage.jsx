import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  DoorOpen,
  Plus,
  Pencil,
  Loader2,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import {
  fetchAcademicCourses,
  createAcademicCourse,
  updateAcademicCourse,
  fetchAcademicRooms,
  createAcademicRoom,
  updateAcademicRoom,
} from '../../services/api';
import { formatVND } from '../../constants/roles';

const EMPTY_COURSE = {
  CourseCode: '',
  CourseName: '',
  Description: '',
  TuitionFee: '5000000',
  TotalSessions: '24',
  DurationHours: '1.5',
  RateFactor: '1.00',
  Status: 'ACTIVE',
};

const EMPTY_ROOM = {
  RoomName: '',
  Location: 'Cơ sở 1 - Quận 1',
  RoomType: 'PHYSICAL',
  Capacity: '16',
  Status: 'AVAILABLE',
};

export default function CatalogPage() {
  const [tab, setTab] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [courseModal, setCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);

  const [roomModal, setRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, rRes] = await Promise.all([fetchAcademicCourses(), fetchAcademicRooms()]);
      setCourses(cRes.data.items || []);
      setRooms(rRes.data.items || []);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải danh mục');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        CourseName: courseForm.CourseName.trim(),
        Description: courseForm.Description.trim() || null,
        TuitionFee: Number(courseForm.TuitionFee),
        TotalSessions: Number(courseForm.TotalSessions),
        DurationHours: Number(courseForm.DurationHours),
        RateFactor: Number(courseForm.RateFactor),
        Status: courseForm.Status,
      };
      if (editingCourse) {
        await updateAcademicCourse(editingCourse.CourseID, payload);
        showToast('success', `Đã cập nhật khóa học ${editingCourse.CourseCode}`);
      } else {
        await createAcademicCourse({ ...payload, CourseCode: courseForm.CourseCode.trim().toUpperCase() });
        showToast('success', 'Đã tạo khóa học mới');
      }
      setCourseModal(false);
      await loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Lưu khóa học thất bại');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        RoomName: roomForm.RoomName.trim(),
        Location: roomForm.Location.trim(),
        RoomType: roomForm.RoomType,
        Capacity: Number(roomForm.Capacity),
        Status: roomForm.Status,
      };
      if (editingRoom) {
        await updateAcademicRoom(editingRoom.RoomID, payload);
        showToast('success', `Đã cập nhật phòng ${roomForm.RoomName}`);
      } else {
        await createAcademicRoom(payload);
        showToast('success', 'Đã thêm phòng học mới');
      }
      setRoomModal(false);
      await loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Lưu phòng học thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title="Khóa học & Phòng học"
      subtitle="UC 4.2.10 — Quản lý danh mục khóa học (học phí, hệ số lương) & phòng học"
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
              setFormError(null);
              if (tab === 'courses') {
                setEditingCourse(null);
                setCourseForm(EMPTY_COURSE);
                setCourseModal(true);
              } else {
                setEditingRoom(null);
                setRoomForm(EMPTY_ROOM);
                setRoomModal(true);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            {tab === 'courses' ? 'Thêm khóa học' : 'Thêm phòng học'}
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
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 mb-5">
        <button
          onClick={() => setTab('courses')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border ${
            tab === 'courses'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Khóa học ({courses.length})
        </button>
        <button
          onClick={() => setTab('rooms')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border ${
            tab === 'rooms'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          <DoorOpen className="w-4 h-4" />
          Phòng học ({rooms.length})
        </button>
      </div>

      {tab === 'courses' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {courses.map((c) => (
            <div key={c.CourseID} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                      {c.CourseCode}
                    </span>
                    <span
                      className={`ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        c.Status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {c.Status}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setEditingCourse(c);
                      setCourseForm({
                        CourseCode: c.CourseCode,
                        CourseName: c.CourseName,
                        Description: c.Description || '',
                        TuitionFee: String(c.TuitionFee),
                        TotalSessions: String(c.TotalSessions),
                        DurationHours: String(c.DurationHours),
                        RateFactor: String(c.RateFactor),
                        Status: c.Status,
                      });
                      setFormError(null);
                      setCourseModal(true);
                    }}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h3 className="mt-2.5 text-base font-bold text-slate-900">{c.CourseName}</h3>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2">{c.Description || 'Chưa có mô tả'}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-slate-400">Học phí</p>
                  <p className="font-bold text-indigo-700">{formatVND(c.TuitionFee)}</p>
                </div>
                <div>
                  <p className="text-slate-400">Thời lượng</p>
                  <p className="font-semibold text-slate-800">{c.TotalSessions} buổi × {c.DurationHours}h</p>
                </div>
                <div>
                  <p className="text-slate-400">Hệ số lương (RateFactor)</p>
                  <p className="font-bold text-emerald-700">×{c.RateFactor}</p>
                </div>
                <div>
                  <p className="text-slate-400">Lớp đã mở</p>
                  <p className="font-semibold text-slate-800">{c._count?.Classes || 0} lớp</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {rooms.map((r) => (
            <div key={r.RoomID} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      r.RoomType === 'ONLINE' ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-sky-700'
                    }`}
                  >
                    {r.RoomType}
                  </span>
                  <button
                    onClick={() => {
                      setEditingRoom(r);
                      setRoomForm({
                        RoomName: r.RoomName,
                        Location: r.Location,
                        RoomType: r.RoomType,
                        Capacity: String(r.Capacity),
                        Status: r.Status,
                      });
                      setFormError(null);
                      setRoomModal(true);
                    }}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h3 className="mt-2.5 text-base font-bold text-slate-900">{r.RoomName}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{r.Location}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span>
                  Sức chứa: <strong className="text-slate-900">{r.Capacity} HV</strong>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    r.Status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {r.Status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Course Modal */}
      {courseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingCourse ? `Sửa khóa học ${editingCourse.CourseCode}` : 'Thêm khóa học mới'}
              </h2>
              <button onClick={() => setCourseModal(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCourse} className="p-6 space-y-4">
              {formError && <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mã khóa *</label>
                  <input required disabled={Boolean(editingCourse)} value={courseForm.CourseCode} onChange={(e) => setCourseForm({ ...courseForm, CourseCode: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm disabled:bg-slate-100" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái</label>
                  <select value={courseForm.Status} onChange={(e) => setCourseForm({ ...courseForm, Status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên khóa học *</label>
                <input required value={courseForm.CourseName} onChange={(e) => setCourseForm({ ...courseForm, CourseName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Học phí (VNĐ) *</label>
                  <input type="number" min={0} required value={courseForm.TuitionFee} onChange={(e) => setCourseForm({ ...courseForm, TuitionFee: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số buổi *</label>
                  <input type="number" min={1} required value={courseForm.TotalSessions} onChange={(e) => setCourseForm({ ...courseForm, TotalSessions: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số giờ / buổi *</label>
                  <input type="number" step="0.5" min={0.5} required value={courseForm.DurationHours} onChange={(e) => setCourseForm({ ...courseForm, DurationHours: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hệ số lương (RateFactor) *</label>
                  <input type="number" step="0.05" min={0.1} required value={courseForm.RateFactor} onChange={(e) => setCourseForm({ ...courseForm, RateFactor: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả</label>
                <textarea rows={2} value={courseForm.Description} onChange={(e) => setCourseForm({ ...courseForm, Description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCourseModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold disabled:opacity-60">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />} Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Room Modal */}
      {roomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingRoom ? `Sửa phòng ${editingRoom.RoomName}` : 'Thêm phòng học mới'}
              </h2>
              <button onClick={() => setRoomModal(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveRoom} className="p-6 space-y-4">
              {formError && <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên phòng *</label>
                <input required value={roomForm.RoomName} onChange={(e) => setRoomForm({ ...roomForm, RoomName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cơ sở / Địa điểm *</label>
                <input required value={roomForm.Location} onChange={(e) => setRoomForm({ ...roomForm, Location: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Loại</label>
                  <select value={roomForm.RoomType} onChange={(e) => setRoomForm({ ...roomForm, RoomType: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs">
                    <option value="PHYSICAL">PHYSICAL</option>
                    <option value="ONLINE">ONLINE</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sức chứa</label>
                  <input type="number" min={1} required value={roomForm.Capacity} onChange={(e) => setRoomForm({ ...roomForm, Capacity: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái</label>
                  <select value={roomForm.Status} onChange={(e) => setRoomForm({ ...roomForm, Status: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs">
                    <option value="AVAILABLE">AVAILABLE</option>
                    <option value="MAINTENANCE">MAINTENANCE</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRoomModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold disabled:opacity-60">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />} Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
