# TMS-CRM English Center

Hệ thống **Quản lý Đào tạo & Tuyển sinh (TMS-CRM)** dành cho Trung tâm Tiếng Anh, triển khai theo đặc tả kỹ thuật [c_t_k_thu_t_l_tr_nh_prompt_cho_antigravity.md](./c_t_k_thu_t_l_tr_nh_prompt_cho_antigravity.md).

---

## 1. Kiến trúc & Công nghệ

- **Database:** MySQL 8.0 (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`) qua Docker Compose.
- **Backend API:** Node.js (CommonJS) + Express + Prisma ORM v6 + MySQL 8.0.
  - Kiến trúc phân lớp: `routes → controllers → services → repositories → prisma`.
  - Đầy đủ **24 bảng** (18 bảng lõi theo Mục 3 đặc tả + 6 bảng phụ trợ: `System_Settings`, `Audit_Logs`, `Student_Requests`, `Teacher_Leave_Requests`, `Refund_Requests`, `Notifications`).
- **Frontend:** React 18 (Vite) + TailwindCSS v3.4 + Lucide Icons + Recharts + React Router + Axios.

---

## 2. Cấu trúc thư mục

```text
TMS-CRM-EnglishCenter/
├── docker-compose.yml              # MySQL 8.0 container (port 3306)
├── backend/
│   ├── .env                        # Biến môi trường Backend (DB, JWT, CORS)
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma           # Schema 24 bảng (chuẩn PascalCase & ENUM)
│   │   ├── migrations/
│   │   │   └── 20261230000000_init_schema/migration.sql
│   │   └── seed.js                 # Seeder dữ liệu mẫu trung tâm tiếng Anh
│   └── src/
│       ├── config/                 # env.js, prisma.js (BigInt JSON safe)
│       ├── routes/                 # /api/v1/health, /api/v1/system/summary
│       ├── controllers/
│       ├── services/
│       ├── repositories/
│       ├── middlewares/
│       ├── scripts/checkDb.js      # CLI kiểm tra kết nối DB & đếm dữ liệu
│       ├── app.js
│       └── server.js
└── frontend/
    ├── vite.config.js              # Proxy /api -> http://localhost:4000
    └── src/
        ├── services/api.js
        ├── pages/SystemOverviewPage.jsx
        └── App.jsx
```

---

## 3. Hướng dẫn chạy Server & Kiểm tra kết nối DB

### Bước 1: Khởi động MySQL 8.0 bằng Docker

Tại thư mục gốc `D:\TMS-CRM-EnglishCenter`:

```powershell
docker compose up -d
docker compose ps
```

> **Thông số kết nối mặc định (`backend/.env`):**
> - Host: `localhost` | Port: `3306`
> - Database: `tms_crm_english`
> - Root User: `root` | Password: `rootpassword`
> - App User: `tms_user` | Password: `tms_password`

*(Nếu bạn dùng MySQL 8.0 cài sẵn trên máy, chỉ cần tạo database `tms_crm_english` chuẩn `utf8mb4_unicode_ci` và cập nhật `DATABASE_URL` trong `backend/.env`.)*

### Bước 2: Chạy Migration, Generate Prisma Client & Seed dữ liệu mẫu

```powershell
cd D:\TMS-CRM-EnglishCenter\backend
npm install
npx prisma generate
npm run db:migrate
npm run db:seed
```

*(Hoặc chạy gọn 1 lệnh khi đã `npm install`: `npm run db:setup`)*

### Bước 3: Kiểm tra kết nối Database thành công

```powershell
cd D:\TMS-CRM-EnglishCenter\backend
npm run db:check
```

Lệnh này sẽ xác nhận:
- Kết nối MySQL 8.0 thành công & độ trễ (`ms`).
- Tên database (`tms_crm_english`) & phiên bản MySQL.
- Đủ **24/24 bảng** (18 bảng lõi + 6 bảng phụ trợ).
- Bảng thống kê số lượng dữ liệu mẫu đã seed.

### Bước 4: Chạy Backend API (port 4000)

```powershell
cd D:\TMS-CRM-EnglishCenter\backend
npm run dev
```

Kiểm tra nhanh endpoint:
- Health check: `http://localhost:4000/api/v1/health`
- System summary: `http://localhost:4000/api/v1/system/summary`

### Bước 5: Chạy Frontend ReactJS (port 5173)

Mở một terminal mới:

```powershell
cd D:\TMS-CRM-EnglishCenter\frontend
npm install
npm run dev
```

Truy cập giao diện tại: **`http://localhost:5173`**

---

## 4. Danh sách 8 tài khoản Demo (mật khẩu chung: `123456`)

| Vai trò | Username | Email | Họ tên |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin` | `admin@englishcenter.vn` | Nguyễn Minh Quân |
| `DIRECTOR` | `director` | `director@englishcenter.vn` | Trần Hoàng Nam |
| `SALES` | `sales` | `sales@englishcenter.vn` | Lê Thu Hà |
| `ACADEMIC` | `academic` | `academic@englishcenter.vn` | Phạm Thị Lan Anh |
| `TEACHER` | `teacher` | `teacher@englishcenter.vn` | Võ Quốc Bảo (IELTS 8.5) |
| `ACCOUNTANT` | `accountant` | `accountant@englishcenter.vn` | Đặng Ngọc Mai |
| `STUDENT` | `student` | `student@englishcenter.vn` | Nguyễn Gia Huy |
| `PARENT` | `parent` | `parent@englishcenter.vn` | Nguyễn Văn Hùng |

*(Ngoài ra seeder còn tạo thêm `sales2`, `teacher2`, `teacher3`, `student2`..`student4`, `parent2` — tổng 15 tài khoản, 5 khóa học, 4 phòng học, 10 Lead, 15 Học viên, 4 Lớp học, 12 buổi học tuần hiện tại + 5 buổi lịch sử, và 15 hóa đơn: 8 `PAID`, 4 `PARTIAL`, 3 `UNPAID`.)*
