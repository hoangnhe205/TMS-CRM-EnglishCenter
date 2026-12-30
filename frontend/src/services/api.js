import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'tms_crm_token';

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    if (status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }
    return Promise.reject(error);
  }
);

// System / Health
export async function fetchSystemSummary() {
  const res = await api.get('/system/summary');
  return res.data;
}

export async function fetchHealth() {
  const res = await api.get('/health');
  return res.data;
}

// Auth
export async function loginApi({ identifier, password }) {
  const res = await api.post('/auth/login', { identifier, password });
  return res.data;
}

export async function fetchCurrentUser() {
  const res = await api.get('/auth/me');
  return res.data;
}

export async function changePasswordApi({ currentPassword, newPassword }) {
  const res = await api.post('/auth/change-password', { currentPassword, newPassword });
  return res.data;
}

// Dev-only Quick Switch Role
export async function fetchDevDemoRoles() {
  const res = await api.get('/auth/dev/roles');
  return res.data;
}

export async function switchRoleDevApi({ username, role }) {
  const res = await api.post('/auth/dev/switch-role', { username, role });
  return res.data;
}

// ADMIN — Users (UC 4.2.1)
export async function fetchAdminUsers(params = {}) {
  const res = await api.get('/admin/users', { params });
  return res.data;
}

export async function createAdminUser(payload) {
  const res = await api.post('/admin/users', payload);
  return res.data;
}

export async function updateAdminUser(id, payload) {
  const res = await api.put(`/admin/users/${id}`, payload);
  return res.data;
}

export async function updateAdminUserStatus(id, Status) {
  const res = await api.patch(`/admin/users/${id}/status`, { Status });
  return res.data;
}

// ADMIN — Settings (UC 4.2.2)
export async function fetchAdminSettings(params = {}) {
  const res = await api.get('/admin/settings', { params });
  return res.data;
}

export async function createAdminSetting(payload) {
  const res = await api.post('/admin/settings', payload);
  return res.data;
}

export async function updateAdminSetting(key, payload) {
  const res = await api.put(`/admin/settings/${encodeURIComponent(key)}`, payload);
  return res.data;
}

// ADMIN — Audit Logs (UC 4.2.4)
export async function fetchAdminAuditLogs(params = {}) {
  const res = await api.get('/admin/audit-logs', { params });
  return res.data;
}

// DIRECTOR — Dashboard (UC 4.2.3)
export async function fetchDirectorDashboard(params = {}) {
  const res = await api.get('/director/dashboard', { params });
  return res.data;
}

// SALES — CRM & Admissions (UC 4.2.6 - UC 4.2.9)
export async function checkLeadPhone(phone, excludeLeadId) {
  const params = { phone };
  if (excludeLeadId) params.excludeLeadId = excludeLeadId;
  const res = await api.get('/sales/leads/check-phone', { params });
  return res.data;
}

export async function fetchSalesLeads(params = {}) {
  const res = await api.get('/sales/leads', { params });
  return res.data;
}

export async function createSalesLead(payload) {
  const res = await api.post('/sales/leads', payload);
  return res.data;
}

export async function fetchSalesLeadDetail(id) {
  const res = await api.get(`/sales/leads/${id}`);
  return res.data;
}

export async function updateSalesLead(id, payload) {
  const res = await api.put(`/sales/leads/${id}`, payload);
  return res.data;
}

export async function updateSalesLeadStatus(id, Status) {
  const res = await api.patch(`/sales/leads/${id}/status`, { Status });
  return res.data;
}

export async function addSalesLeadInteraction(id, payload) {
  const res = await api.post(`/sales/leads/${id}/interactions`, payload);
  return res.data;
}

export async function fetchSalesCourses() {
  const res = await api.get('/sales/courses');
  return res.data;
}

export async function registerCourseFromLead(id, payload) {
  const res = await api.post(`/sales/leads/${id}/register`, payload);
  return res.data;
}

export async function fetchSalesKpi(params = {}) {
  const res = await api.get('/sales/kpi', { params });
  return res.data;
}

// ACADEMIC — TMS Management (UC 4.2.10 - UC 4.2.13)
export async function fetchAcademicCourses() {
  const res = await api.get('/academic/courses');
  return res.data;
}
export async function createAcademicCourse(payload) {
  const res = await api.post('/academic/courses', payload);
  return res.data;
}
export async function updateAcademicCourse(id, payload) {
  const res = await api.put(`/academic/courses/${id}`, payload);
  return res.data;
}
export async function fetchAcademicRooms() {
  const res = await api.get('/academic/rooms');
  return res.data;
}
export async function createAcademicRoom(payload) {
  const res = await api.post('/academic/rooms', payload);
  return res.data;
}
export async function updateAcademicRoom(id, payload) {
  const res = await api.put(`/academic/rooms/${id}`, payload);
  return res.data;
}
export async function fetchAcademicTeachers() {
  const res = await api.get('/academic/teachers');
  return res.data;
}
export async function fetchAcademicClasses(params = {}) {
  const res = await api.get('/academic/classes', { params });
  return res.data;
}
export async function createAcademicClass(payload) {
  const res = await api.post('/academic/classes', payload);
  return res.data;
}
export async function updateAcademicClass(id, payload) {
  const res = await api.put(`/academic/classes/${id}`, payload);
  return res.data;
}
export async function fetchAcademicSchedules(params = {}) {
  const res = await api.get('/academic/schedules', { params });
  return res.data;
}
export async function checkAcademicScheduleConflict(payload) {
  const res = await api.post('/academic/schedules/check-conflict', payload);
  return res.data;
}
export async function createAcademicSchedule(payload) {
  const res = await api.post('/academic/schedules', payload);
  return res.data;
}
export async function updateAcademicSchedule(id, payload) {
  const res = await api.put(`/academic/schedules/${id}`, payload);
  return res.data;
}
export async function fetchAcademicClassRoster(classId) {
  const res = await api.get(`/academic/classes/${classId}/roster`);
  return res.data;
}
export async function enrollAcademicStudent(classId, payload) {
  const res = await api.post(`/academic/classes/${classId}/enrollments`, payload);
  return res.data;
}
export async function updateAcademicEnrollmentStatus(id, Status) {
  const res = await api.patch(`/academic/enrollments/${id}/status`, { Status });
  return res.data;
}
export async function fetchAcademicRequests(params = {}) {
  const res = await api.get('/academic/requests', { params });
  return res.data;
}
export async function reviewAcademicStudentRequest(id, payload) {
  const res = await api.patch(`/academic/student-requests/${id}/review`, payload);
  return res.data;
}
export async function reviewAcademicTeacherLeaveRequest(id, payload) {
  const res = await api.patch(`/academic/teacher-leave-requests/${id}/review`, payload);
  return res.data;
}

// TEACHER — Responsive Portal (UC 4.2.14 - UC 4.2.17)
export async function fetchTeacherSchedules(params = {}) {
  const res = await api.get('/teacher/schedules', { params });
  return res.data;
}
export async function fetchTeacherAttendance(scheduleId) {
  const res = await api.get(`/teacher/schedules/${scheduleId}/attendance`);
  return res.data;
}
export async function submitTeacherAttendance(scheduleId, items) {
  const res = await api.post(`/teacher/schedules/${scheduleId}/attendance`, { items });
  return res.data;
}
export async function fetchTeacherClasses() {
  const res = await api.get('/teacher/classes');
  return res.data;
}
export async function fetchTeacherClassScores(classId) {
  const res = await api.get(`/teacher/classes/${classId}/scores`);
  return res.data;
}
export async function recordTeacherScores(classId, payload) {
  const res = await api.post(`/teacher/classes/${classId}/scores`, payload);
  return res.data;
}
export async function updateTeacherScore(scoreId, payload) {
  const res = await api.put(`/teacher/scores/${scoreId}`, payload);
  return res.data;
}
export async function fetchTeacherLeaveRequests() {
  const res = await api.get('/teacher/leave-requests');
  return res.data;
}
export async function createTeacherLeaveRequest(payload) {
  const res = await api.post('/teacher/leave-requests', payload);
  return res.data;
}

// ACCOUNTANT — Finance, Payroll & Commissions (UC 4.2.18 - UC 4.2.21)
export async function fetchAccountantInvoices(params = {}) {
  const res = await api.get('/accountant/invoices', { params });
  return res.data;
}
export async function confirmInvoicePayment(invoiceId, payload) {
  const res = await api.post(`/accountant/invoices/${invoiceId}/payments`, payload);
  return res.data;
}
export async function fetchAccountantRefunds(params = {}) {
  const res = await api.get('/accountant/refunds', { params });
  return res.data;
}
export async function previewAccountantRefund(invoiceId) {
  const res = await api.get('/accountant/refunds/preview', { params: { invoiceId } });
  return res.data;
}
export async function createAccountantRefund(payload) {
  const res = await api.post('/accountant/refunds', payload);
  return res.data;
}
export async function processAccountantRefund(id, payload) {
  const res = await api.patch(`/accountant/refunds/${id}/process`, payload);
  return res.data;
}
export async function fetchAccountantPayroll(params = {}) {
  const res = await api.get('/accountant/payroll', { params });
  return res.data;
}
export async function generateAccountantPayroll(payload) {
  const res = await api.post('/accountant/payroll/generate', payload);
  return res.data;
}
export async function fetchAccountantPayslip(id) {
  const res = await api.get(`/accountant/payroll/${id}/payslip`);
  return res.data;
}
export async function adjustAccountantPayroll(id, payload) {
  const res = await api.patch(`/accountant/payroll/${id}/adjust`, payload);
  return res.data;
}
export async function submitAccountantPayroll(id) {
  const res = await api.patch(`/accountant/payroll/${id}/submit`);
  return res.data;
}
export async function markAccountantPayrollPaid(id) {
  const res = await api.patch(`/accountant/payroll/${id}/mark-paid`);
  return res.data;
}
export async function fetchAccountantCommissions(params = {}) {
  const res = await api.get('/accountant/commissions', { params });
  return res.data;
}
export async function generateAccountantCommissions(payload) {
  const res = await api.post('/accountant/commissions/generate', payload);
  return res.data;
}
export async function adjustAccountantCommission(id, payload) {
  const res = await api.patch(`/accountant/commissions/${id}/adjust`, payload);
  return res.data;
}
export async function submitAccountantCommission(id) {
  const res = await api.patch(`/accountant/commissions/${id}/submit`);
  return res.data;
}
export async function markAccountantCommissionPaid(id) {
  const res = await api.patch(`/accountant/commissions/${id}/mark-paid`);
  return res.data;
}

// DIRECTOR — Approvals & Electronic Payslip (UC 4.2.5)
export async function fetchDirectorApprovals(params = {}) {
  const res = await api.get('/director/approvals', { params });
  return res.data;
}
export async function reviewDirectorPayroll(id, payload) {
  const res = await api.patch(`/director/payrolls/${id}/review`, payload);
  return res.data;
}
export async function fetchDirectorPayslip(id) {
  const res = await api.get(`/director/payrolls/${id}/payslip`);
  return res.data;
}
export async function reviewDirectorCommission(id, payload) {
  const res = await api.patch(`/director/commissions/${id}/review`, payload);
  return res.data;
}

// NOTIFICATIONS (All authenticated users)
export async function fetchMyNotifications() {
  const res = await api.get('/notifications');
  return res.data;
}
export async function markNotificationAsRead(id) {
  const res = await api.patch(`/notifications/${id}/read`);
  return res.data;
}
export async function markAllNotificationsAsRead() {
  const res = await api.patch('/notifications/read-all');
  return res.data;
}

// STUDENT & PARENT PORTAL (UC 4.2.22 - UC 4.2.25)
export async function fetchPortalChildren() {
  const res = await api.get('/portal/children');
  return res.data;
}
export async function fetchPortalSchedules(params = {}) {
  const res = await api.get('/portal/schedules', { params });
  return res.data;
}
export async function fetchPortalAcademics(params = {}) {
  const res = await api.get('/portal/academics', { params });
  return res.data;
}
export async function fetchPortalInvoices(params = {}) {
  const res = await api.get('/portal/invoices', { params });
  return res.data;
}
export async function initiatePortalPayment(payload) {
  const res = await api.post('/portal/payments/initiate', payload);
  return res.data;
}
export async function sendPaymentWebhook(payload) {
  const res = await api.post('/payments/webhook', payload);
  return res.data;
}
export async function fetchPortalRequests(params = {}) {
  const res = await api.get('/portal/requests', { params });
  return res.data;
}
export async function createPortalRequest(payload) {
  const res = await api.post('/portal/requests', payload);
  return res.data;
}

export default api;
