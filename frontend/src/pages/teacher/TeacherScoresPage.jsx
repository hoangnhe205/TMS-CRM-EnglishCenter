import React, { useCallback, useEffect, useState } from 'react';
import {
  ClipboardCheck,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Save,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import {
  fetchTeacherClasses,
  fetchTeacherClassScores,
  recordTeacherScores,
} from '../../services/api';
import { formatDate } from '../../constants/roles';

export default function TeacherScoresPage() {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [classData, setClassData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [assessmentType, setAssessmentType] = useState('QUIZ');
  const [assessmentName, setAssessmentName] = useState('');
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [draftScores, setDraftScores] = useState({}); // studentId -> { ScoreValue, Comment }
  const [saving, setSaving] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    fetchTeacherClasses()
      .then((res) => {
        const list = res.data.items || [];
        setClasses(list);
        if (list.length > 0) setSelectedClassId(String(list[0].ClassID));
      })
      .catch((err) => showToast('error', err.response?.data?.message || 'Không thể tải danh sách lớp'))
      .finally(() => setLoading(false));
  }, []);

  const loadScores = useCallback(async () => {
    if (!selectedClassId) return;
    setLoading(true);
    try {
      const res = await fetchTeacherClassScores(selectedClassId);
      setClassData(res.data);
      const draft = {};
      for (const st of res.data.students) {
        draft[st.StudentID] = { ScoreValue: '', Comment: '' };
      }
      setDraftScores(draft);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải bảng điểm lớp');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadScores();
  }, [loadScores]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const items = Object.entries(draftScores)
      .filter(([, val]) => val.ScoreValue !== '')
      .map(([studentId, val]) => ({
        StudentID: Number(studentId),
        ScoreValue: Number(val.ScoreValue),
        Comment: val.Comment?.trim() || null,
      }));

    if (items.length === 0) {
      showToast('error', 'Vui lòng nhập điểm cho ít nhất 1 học viên');
      return;
    }

    setSaving(true);
    try {
      await recordTeacherScores(selectedClassId, {
        AssessmentType: assessmentType,
        AssessmentName: assessmentName.trim(),
        ExamDate: examDate,
        items,
      });
      setAssessmentName('');
      showToast('success', `Đã lưu điểm cho ${items.length} học viên!`);
      await loadScores();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Lưu điểm thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title="Nhập điểm & Đánh giá học viên"
      subtitle="UC 4.2.16 — Nhập điểm theo thang 0–10 kèm nhận xét chi tiết"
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

      {/* Class Selector Pills */}
      <div className="flex flex-wrap gap-2 mb-5">
        {classes.map((cls) => (
          <button
            key={cls.ClassID}
            onClick={() => setSelectedClassId(String(cls.ClassID))}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              selectedClassId === String(cls.ClassID)
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {cls.ClassCode} ({cls.activeStudentsCount} HV)
          </button>
        ))}
      </div>

      {loading && !classData ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-600" />
        </div>
      ) : classData ? (
        <div className="space-y-6">
          {/* Batch Score Entry Form */}
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-emerald-600" />
              Nhập đợt điểm mới — {classData.classInfo.ClassCode}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Loại bài</label>
                <select
                  value={assessmentType}
                  onChange={(e) => setAssessmentType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  <option value="QUIZ">QUIZ</option>
                  <option value="MIDTERM">MIDTERM</option>
                  <option value="FINAL">FINAL</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tên bài đánh giá *</label>
                <input
                  required
                  value={assessmentName}
                  onChange={(e) => setAssessmentName(e.target.value)}
                  placeholder="VD: Mini Test Unit 3"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ngày thi</label>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              {classData.students.map((st) => {
                const draft = draftScores[st.StudentID] || { ScoreValue: '', Comment: '' };
                return (
                  <div key={st.StudentID} className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                    <div className="sm:col-span-4">
                      <p className="text-sm font-bold text-slate-900">{st.FullName}</p>
                      <p className="text-[11px] text-slate-500">{st.Phone || '—'}</p>
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={10}
                        placeholder="Điểm 0-10"
                        value={draft.ScoreValue}
                        onChange={(e) =>
                          setDraftScores((prev) => ({
                            ...prev,
                            [st.StudentID]: { ...draft, ScoreValue: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-center"
                      />
                    </div>
                    <div className="sm:col-span-6">
                      <input
                        type="text"
                        placeholder="Nhận xét của giáo viên..."
                        value={draft.Comment}
                        onChange={(e) =>
                          setDraftScores((prev) => ({
                            ...prev,
                            [st.StudentID]: { ...draft, Comment: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Lưu bảng điểm
              </button>
            </div>
          </form>

          {/* Scores History */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Lịch sử điểm lớp {classData.classInfo.ClassCode} ({classData.scores.length})
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {classData.scores.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-400">Chưa có điểm nào được nhập.</p>
              ) : (
                classData.scores.map((sc) => (
                  <div key={sc.ScoreID} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900">{sc.Student.FullName}</span>
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                          {sc.AssessmentType}
                        </span>
                        <span className="text-xs text-slate-500">{sc.AssessmentName}</span>
                      </div>
                      {sc.Comment && <p className="text-xs text-slate-600 mt-1">{sc.Comment}</p>}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] text-slate-400">{formatDate(sc.ExamDate)}</span>
                      <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-700">
                        {sc.ScoreValue} / 10
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
