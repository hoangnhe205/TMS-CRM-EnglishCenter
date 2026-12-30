export const ROLE_META = {
  ADMIN: {
    label: 'Quản trị viên',
    shortLabel: 'Admin',
    badge: 'bg-slate-900 text-white',
    soft: 'bg-slate-100 text-slate-800 border-slate-200',
    accent: 'text-slate-900',
    username: 'admin',
    home: '/admin/users',
    description: 'Quản lý tài khoản, phân quyền, cấu hình hệ thống & nhật ký Audit Log.',
    permissions: [
      'Quản lý người dùng & khóa/mở tài khoản (UC 4.2.1)',
      'Cấu hình tham số hệ thống (UC 4.2.2)',
      'Xem Audit Log tự động (UC 4.2.4)',
      'Không có quyền duyệt lương hoặc hoa hồng',
    ],
  },
  DIRECTOR: {
    label: 'Ban Giám đốc',
    shortLabel: 'Director',
    badge: 'bg-indigo-600 text-white',
    soft: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    accent: 'text-indigo-600',
    username: 'director',
    home: '/director/dashboard',
    description: 'Xem Dashboard tổng quan điều hành và phê duyệt lương/hoa hồng.',
    permissions: [
      'Dashboard doanh thu, Lead, công nợ, chuyên cần (UC 4.2.3)',
      'Phê duyệt / từ chối bảng lương giảng dạy (UC 4.2.5 - Prompt 5)',
      'Phê duyệt / từ chối hoa hồng tuyển sinh (UC 4.2.5 - Prompt 5)',
    ],
  },
  SALES: {
    label: 'Tư vấn viên',
    shortLabel: 'Sales',
    badge: 'bg-amber-500 text-white',
    soft: 'bg-amber-50 text-amber-800 border-amber-200',
    accent: 'text-amber-600',
    username: 'sales',
    home: '/sales/leads',
    description: 'Quản lý Lead, lịch sử tương tác, tạo đơn đăng ký & xem hoa hồng cá nhân.',
    permissions: [
      'Tiếp nhận & phân loại Lead (UC 4.2.6)',
      'Ghi nhận tương tác & hẹn lịch (UC 4.2.7)',
      'Tạo đơn đăng ký khóa học (UC 4.2.8)',
      'Theo dõi KPI & hoa hồng cá nhân (UC 4.2.9)',
    ],
  },
  ACADEMIC: {
    label: 'Giáo vụ',
    shortLabel: 'Academic',
    badge: 'bg-sky-600 text-white',
    soft: 'bg-sky-50 text-sky-800 border-sky-200',
    accent: 'text-sky-600',
    username: 'academic',
    home: '/academic/classes',
    description: 'Quản lý khóa học, phòng học, mở lớp, xếp lịch chống trùng & duyệt bảo lưu.',
    permissions: [
      'Quản lý khóa học & phòng học (UC 4.2.10)',
      'Mở lớp & xếp thời khóa biểu chống trùng (UC 4.2.11)',
      'Phân bổ học viên vào lớp (UC 4.2.12)',
      'Duyệt bảo lưu/chuyển lớp & báo bận GV (UC 4.2.13)',
    ],
  },
  TEACHER: {
    label: 'Giáo viên',
    shortLabel: 'Teacher',
    badge: 'bg-emerald-600 text-white',
    soft: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    accent: 'text-emerald-600',
    username: 'teacher',
    home: '/teacher/schedule',
    description: 'Xem lịch dạy, điểm danh buổi học, nhập điểm & gửi yêu cầu dạy bù.',
    permissions: [
      'Xem lịch giảng dạy (UC 4.2.14)',
      'Điểm danh buổi học (UC 4.2.15)',
      'Nhập điểm & nhận xét (UC 4.2.16)',
      'Báo bận / xin dạy bù (UC 4.2.17)',
    ],
  },
  ACCOUNTANT: {
    label: 'Kế toán',
    shortLabel: 'Accountant',
    badge: 'bg-purple-600 text-white',
    soft: 'bg-purple-50 text-purple-800 border-purple-200',
    accent: 'text-purple-600',
    username: 'accountant',
    home: '/accountant/invoices',
    description: 'Thu phí & công nợ, hoàn phí, tính lương giáo viên & hoa hồng Sales.',
    permissions: [
      'Xác nhận thu phí & công nợ (UC 4.2.18)',
      'Xử lý hoàn phí học viên (UC 4.2.19)',
      'Tính bảng lương giảng dạy (UC 4.2.20)',
      'Quyết toán hoa hồng tuyển sinh (UC 4.2.21)',
    ],
  },
  STUDENT: {
    label: 'Học viên',
    shortLabel: 'Student',
    badge: 'bg-cyan-600 text-white',
    soft: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    accent: 'text-cyan-600',
    username: 'student',
    home: '/portal/schedule',
    description: 'Xem lịch học, kết quả học tập, thanh toán học phí & gửi đơn bảo lưu.',
    permissions: [
      'Xem lịch học theo tuần (UC 4.2.22)',
      'Tra cứu điểm & chuyên cần (UC 4.2.23)',
      'Thanh toán học phí VietQR/VNPay (UC 4.2.24)',
      'Gửi đơn kiến nghị / bảo lưu (UC 4.2.25)',
    ],
  },
  PARENT: {
    label: 'Phụ huynh',
    shortLabel: 'Parent',
    badge: 'bg-rose-600 text-white',
    soft: 'bg-rose-50 text-rose-800 border-rose-200',
    accent: 'text-rose-600',
    username: 'parent',
    home: '/portal/schedule',
    description: 'Theo dõi lịch học, điểm số, chuyên cần và học phí của các con liên kết.',
    permissions: [
      'Xem lịch học của con (UC 4.2.22)',
      'Tra cứu điểm & chuyên cần (UC 4.2.23)',
      'Thanh toán học phí trực tuyến (UC 4.2.24)',
      'Gửi đơn kiến nghị / bảo lưu (UC 4.2.25)',
    ],
  },
};

export const ALL_ROLES = Object.keys(ROLE_META);

export function getHomeRouteForRole(role) {
  return ROLE_META[role]?.home || '/workspace';
}

export function formatVND(amount) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}
