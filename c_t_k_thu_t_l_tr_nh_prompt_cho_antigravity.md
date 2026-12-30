# ĐẶC TẢ KỸ THUẬT HỆ THỐNG TMS-CRM (TRUNG TÂM TIẾNG ANH)

Tài liệu này là bản tóm tắt kỹ thuật chuẩn hóa từ báo cáo đồ án **"Xây dựng hệ thống Quản lý Đào tạo cho trung tâm giáo dục dạy tiếng Anh"**, dùng làm ngữ cảnh gốc (`context`) để Antigravity triển khai hệ thống hoàn chỉnh.

---

## 1. Kiến trúc & Công nghệ (Khớp Mục 3.2)

- **Kiến trúc:** Client–Server phân lớp (Presentation → API/Controller → Business Logic/Service → Data Access/Repository → External Integration).
- **Frontend (Web App & Mobile Responsive):** ReactJS (Vite) + TailwindCSS + Lucide Icons + Recharts (cho Dashboard).
  - Giao diện quản trị (Desktop) cho: `ADMIN`, `DIRECTOR`, `SALES`, `ACADEMIC`, `ACCOUNTANT`.
  - Giao diện Responsive (tối ưu màn hình điện thoại để demo giả lập Mobile App) cho: `TEACHER`, `STUDENT`, `PARENT`.
- **Backend (RESTful API):** PHP Laravel 11 (hoặc Node.js/Express + Prisma nếu muốn cài đặt nhanh trên máy cá nhân, vẫn giữ chuẩn REST API + JWT/Sanctum + RBAC).
- **Cơ sở dữ liệu:** MySQL 8.0 (Engine: `InnoDB`, Charset: `utf8mb4`, Collation: `utf8mb4_unicode_ci`).
- **Tích hợp giả lập (Mock Integration):**
  - Cổng thanh toán **VNPay / MoMo / VietQR**: Tạo mã QR động chứa `InvoiceID` + số tiền, có nút giả lập gửi Webhook `SUCCESS` / `FAILED` về Backend kèm xác thực chữ ký.
  - Thông báo **Zalo ZNS / SMS / Email**: Ghi log thông báo vào bảng `notifications` và hiển thị chuông thông báo trong ứng dụng.

---

## 2. Phân quyền người dùng (RBAC - Khớp Mục 2.3 & 4.3)

Hệ thống áp dụng phân quyền theo vai trò, tách biệt quản trị kỹ thuật và phê duyệt nghiệp vụ:
1. `ADMIN` (Quản trị viên hệ thống): Quản lý tài khoản, phân quyền, cấu hình tham số, xem Audit Log (không duyệt lương/hoa hồng).
2. `DIRECTOR` (Ban Giám đốc): Xem Dashboard tổng quan, duyệt/từ chối bảng lương giảng dạy và quyết toán hoa hồng tuyển sinh.
3. `SALES` (Nhân viên Tư vấn): Quản lý Lead, lịch sử tương tác, tạo đơn đăng ký khóa học, xem KPI & hoa hồng cá nhân.
4. `ACADEMIC` (Giáo vụ): Quản lý khóa học, phòng học, mở lớp, xếp lịch (kiểm tra trùng), phân bổ học viên, duyệt bảo lưu/chuyển lớp, duyệt báo bận/dạy bù của GV.
5. `TEACHER` (Giáo viên): Xem lịch dạy, điểm danh buổi học, nhập điểm & nhận xét, gửi yêu cầu báo bận/xin dạy bù.
6. `ACCOUNTANT` (Kế toán): Xác nhận thu phí & công nợ, xử lý hoàn phí, chốt kỳ & tính bảng lương giảng dạy, quyết toán hoa hồng tuyển sinh.
7. `STUDENT` (Học viên) & `PARENT` (Phụ huynh): Xem lịch học, tra cứu điểm & chuyên cần, thanh toán học phí trực tuyến, gửi đơn kiến nghị/bảo lưu. (Phụ huynh chỉ xem dữ liệu của học viên có liên kết trong `Student_Parents`).

---

## 3. Cấu trúc Cơ sở dữ liệu (18 Bảng lõi - Khớp Mục 4.3.4)

Toàn bộ khóa chính dùng `BIGINT AUTO_INCREMENT`, các cột Enum dùng `UPPER_SNAKE_CASE`:

### Nhóm 1: Tài khoản & Nhân sự (3 bảng)
1. **`Users`**: `UserID (PK)`, `Username (UNIQUE)`, `PasswordHash`, `FullName`, `Email (UNIQUE)`, `Phone`, `Role` (`ADMIN|DIRECTOR|SALES|ACADEMIC|TEACHER|ACCOUNTANT|STUDENT|PARENT`), `Status` (`ACTIVE|LOCKED`), `CreatedAt`.
2. **`Teachers`**: `TeacherID (PK)`, `UserID (FK->Users, UNIQUE)`, `Specialization`, `HourlyRate (>=0)`, `EmploymentStatus` (`ACTIVE|ON_LEAVE|INACTIVE`), `JoinedAt`.
3. **`Student_Parents`**: `StudentParentID (PK)`, `StudentID (FK->Students)`, `ParentUserID (FK->Users)`, `Relationship` (`FATHER|MOTHER|GUARDIAN`), `IsPrimary (0|1)`, `CreatedAt`. *Constraint:* `UNIQUE(StudentID, ParentUserID)`.

### Nhóm 2: CRM & Tuyển sinh (3 bảng)
4. **`Leads`**: `LeadID (PK)`, `FullName`, `Phone (INDEX)`, `Email`, `Source` (`FACEBOOK|ZALO|WEBSITE|WALK_IN|REFERRAL|OTHER`), `Status` (`NEW|CONTACTED|QUALIFIED|CONVERTED|LOST`), `SalesID (FK->Users, NULL)`, `CreatedAt`.
5. **`Interactions`**: `InteractionID (PK)`, `LeadID (FK->Leads)`, `SalesID (FK->Users)`, `InteractionType` (`CALL|MESSAGE|MEETING|EMAIL`), `InteractionAt`, `Content`, `NextFollowUpAt (NULL)`.
6. **`Students`**: `StudentID (PK)`, `UserID (FK->Users, UNIQUE, NULL)`, `LeadID (FK->Leads, UNIQUE, NULL)`, `FullName`, `DateOfBirth`, `Phone`, `GuardianPhone`, `Status` (`ACTIVE|PAUSED|INACTIVE`).

### Nhóm 3: Quản lý Đào tạo (7 bảng)
7. **`Courses`**: `CourseID (PK)`, `CourseCode (UNIQUE)`, `CourseName`, `Description`, `TuitionFee (>=0)`, `TotalSessions (>0)`, `DurationHours (>0)`, `RateFactor (>0, default 1.00)`, `Status` (`ACTIVE|INACTIVE`).
8. **`Classes`**: `ClassID (PK)`, `CourseID (FK->Courses)`, `TeacherID (FK->Teachers, NULL)`, `ClassCode (UNIQUE)`, `StartDate`, `EndDate (>=StartDate)`, `MaxStudents (>0)`, `Status` (`PLANNED|OPEN|FINISHED|CANCELLED`).
9. **`Rooms`**: `RoomID (PK)`, `RoomName`, `Location`, `RoomType` (`PHYSICAL|ONLINE`), `Capacity (>0)`, `Status` (`AVAILABLE|MAINTENANCE`). *Constraint:* `UNIQUE(Location, RoomName)`.
10. **`Schedules`**: `ScheduleID (PK)`, `ClassID (FK->Classes)`, `RoomID (FK->Rooms, NULL)`, `TeacherID (FK->Teachers)`, `StartAt`, `EndAt (>StartAt)`, `SessionType` (`REGULAR|MAKEUP`), `Status` (`SCHEDULED|DONE|CANCELLED`).
11. **`Enrollments`**: `EnrollmentID (PK)`, `StudentID (FK->Students)`, `ClassID (FK->Classes)`, `EnrolledAt`, `Status` (`PENDING|ACTIVE|PAUSED|TRANSFERRED|COMPLETED|CANCELLED`), `LeftAt (NULL)`.
12. **`Attendance`**: `AttendanceID (PK)`, `ScheduleID (FK->Schedules)`, `StudentID (FK->Students)`, `Status` (`PRESENT|EXCUSED|ABSENT|LATE`), `Note`, `MarkedBy (FK->Users)`, `MarkedAt`. *Constraint:* `UNIQUE(ScheduleID, StudentID)`.
13. **`Scores`**: `ScoreID (PK)`, `ClassID (FK->Classes)`, `StudentID (FK->Students)`, `AssessmentType` (`QUIZ|MIDTERM|FINAL|OTHER`), `AssessmentName`, `ScoreValue (0..10)`, `ExamDate`, `Comment`, `GradedBy (FK->Teachers)`, `GradedAt`.

### Nhóm 4: Tài chính, Lương & Hoa hồng (5 bảng)
14. **`Invoices`**: `InvoiceID (PK)`, `StudentID (FK->Students)`, `CourseID (FK->Courses)`, `EnrollmentID (FK->Enrollments, NULL)`, `GrossAmount (>=0)`, `DiscountAmount (<=GrossAmount)`, `PromoCode`, `TotalAmount (=Gross-Discount)`, `DueDate`, `Status` (`UNPAID|PARTIAL|PAID|REFUNDED|CANCELLED`), `IssuedAt`, `SalesID (FK->Users, NULL)`.
15. **`Payments`**: `PaymentID (PK)`, `InvoiceID (FK->Invoices)`, `CommissionID (FK->Commissions, NULL)`, `Amount (>0)`, `Method` (`CASH|BANK_TRANSFER|VIETQR|VNPAY|MOMO`), `TransactionCode (UNIQUE, NULL)`, `Status` (`PENDING|SUCCESS|FAILED|CANCELLED`), `ConfirmedBy (FK->Users, NULL)`, `PaidAt`, `CreatedAt`.
16. **`Payroll`**: `PayrollID (PK)`, `TeacherID (FK->Teachers)`, `PeriodMonth (CHAR 7, YYYY-MM)`, `TotalHours`, `BaseAmount`, `AdjustmentAmount (default 0)`, `AdjustmentReason`, `TotalAmount (>=0)`, `Status` (`DRAFT|PENDING|APPROVED|REJECTED|PAID`), `ApprovedBy (FK->Users, NULL)`, `ApprovedAt`, `PaidAt`. *Constraint:* `UNIQUE(TeacherID, PeriodMonth)`.
17. **`Payroll_Details`**: `PayrollDetailID (PK)`, `PayrollID (FK->Payroll)`, `ScheduleID (FK->Schedules, UNIQUE)`, `TeachingHours (>0)`, `AppliedHourlyRate (>=0)`, `Amount`, `Note`.
18. **`Commissions`**: `CommissionID (PK)`, `SalesID (FK->Users)`, `PeriodMonth (CHAR 7, YYYY-MM)`, `QualifiedRevenue`, `CommissionRate (0..100)`, `BaseCommission`, `AdjustmentAmount (default 0)`, `AdjustmentReason`, `TotalAmount (>=0)`, `Status` (`DRAFT|PENDING|APPROVED|REJECTED|PAID`), `ApprovedBy (FK->Users, NULL)`, `ApprovedAt`, `PaidAt`. *Constraint:* `UNIQUE(SalesID, PeriodMonth)`.

*(Bảng phụ trợ bổ sung khi cần cho đủ 25 UC: `System_Settings`, `Audit_Logs`, `Student_Requests`, `Teacher_Leave_Requests`, `Refund_Requests`, `Notifications`).*

---

## 4. Các quy tắc nghiệp vụ bắt buộc (Business Rules)

1. **Chống trùng Lead:** Khi tạo Lead mới, kiểm tra `Leads.Phone`. Nếu trùng, cảnh báo ngay và hiển thị thông tin Sales đang phụ trách.
2. **Kiểm tra xung đột lịch (Hard Rule):** Khi tạo/sửa `Schedules` (trạng thái `!= CANCELLED`), bắt buộc kiểm tra giao khoảng thời gian `[StartAt, EndAt]` trên cùng `RoomID` hoặc cùng `TeacherID`. Nếu trùng → chặn lưu và báo rõ trùng lớp nào, giờ nào.
3. **Kiểm tra sĩ số & học phí khi xếp lớp:** Sĩ số học viên `ACTIVE` không vượt `Classes.MaxStudents` và `Rooms.Capacity`. Kiểm tra hóa đơn đã thanh toán đạt điều kiện trước khi chuyển `Enrollments.Status = ACTIVE`.
4. **Tính công & Snapshot đơn giá lương:** Chỉ tính lương cho buổi dạy có `Schedules.Status = DONE` và chưa tồn tại trong `Payroll_Details`. Đơn giá chốt tại thời điểm tính lương là `AppliedHourlyRate = Teachers.HourlyRate * Courses.RateFactor` (đảm bảo tăng lương sau này không làm lệch lịch sử).
5. **Chống tính trùng hoa hồng:** Khi quyết toán `Commissions`, chỉ gom các `Payments` có `Status = SUCCESS`, thuộc hóa đơn của `SalesID` và có `CommissionID IS NULL`. Trong cùng 1 Transaction, gán `Payments.CommissionID` ngay khi chốt kỳ.
6. **Không xóa cứng (Soft Delete / Status):** Không xóa cứng các bản ghi đã phát sinh hóa đơn, thanh toán, điểm danh, điểm số, bảng lương hoặc hoa hồng.
7. **Bắt buộc nhập lý do điều chỉnh:** Khi `AdjustmentAmount != 0` ở bảng `Payroll` hoặc `Commissions`, bắt buộc phải nhập `AdjustmentReason`.

---

## 5. Danh sách 25 Use Case cần triển khai (Khớp Mục 4.2)

- **Admin & Director:** (1) Quản lý người dùng & phân quyền; (2) Cấu hình tham số hệ thống; (3) Xem Dashboard báo cáo (doanh thu thực thu, tỷ lệ chuyển đổi Lead, công nợ quá hạn, sĩ số lớp); (4) Xem nhật ký hệ thống (Audit Log); (5) Duyệt/Từ chối lương & hoa hồng.
- **Sales (CRM):** (6) Tiếp nhận & phân loại Lead; (7) Ghi nhận tương tác & hẹn lịch; (8) Tạo đơn đăng ký khóa học (tự kế thừa thông tin Lead → tạo Student + Invoice); (9) Theo dõi KPI & hoa hồng cá nhân.
- **Academic (Giáo vụ):** (10) Quản lý danh mục khóa học; (11) Mở lớp & Xếp thời khóa biểu (chống trùng lịch); (12) Phân bổ học viên vào lớp; (13) Xử lý yêu cầu bảo lưu / chuyển lớp.
- **Teacher (Giáo viên):** (14) Xem lịch giảng dạy; (15) Điểm danh buổi học (tự tính tỷ lệ chuyên cần & số buổi còn lại); (16) Nhập điểm & Đánh giá học tập; (17) Đăng ký báo bận / Xin dạy bù.
- **Accountant (Kế toán):** (18) Xác nhận thu phí & Ghi nhận công nợ; (19) Xử lý hoàn phí học viên; (20) Tính bảng lương giảng dạy (truy vết đến từng buổi dạy); (21) Quyết toán hoa hồng tuyển sinh.
- **Student / Parent (Portal):** (22) Xem lịch học & Thời khóa biểu; (23) Tra cứu kết quả học tập & Điểm danh; (24) Thanh toán học phí trực tuyến (VietQR/VNPay giả lập); (25) Gửi đơn kiến nghị / Bảo lưu.

---

## 6. Lộ trình 6 Prompt để đưa vào Antigravity

> **Lưu ý:** Đính kèm file `SPEC_ANTIGRAVITY.md` này vào workspace của Antigravity, sau đó chạy lần lượt từng Prompt bên dưới. Xong và test chạy ổn bước nào mới sang bước tiếp theo.

### Prompt 1: Khởi tạo dự án, Database & Dữ liệu mẫu (Seed Data)
```text
Đọc kỹ file SPEC_ANTIGRAVITY.md. Hãy khởi tạo dự án Full-stack (Backend API + Frontend ReactJS TailwindCSS + MySQL 8.0).
1. Tạo đầy đủ migrations/schema cho 18 bảng lõi và các bảng phụ trợ (System_Settings, Audit_Logs, Student_Requests, Teacher_Leave_Requests, Refund_Requests, Notifications) đúng kiểu dữ liệu, khóa ngoại và ràng buộc UNIQUE trong spec.
2. Viết Seeder tạo sẵn dữ liệu mẫu thực tế cho 1 trung tâm tiếng Anh: đủ 8 tài khoản cho 8 vai trò (mật khẩu chung: 123456), 5 khóa học (IELTS, TOEIC, Giao tiếp...), 4 phòng học, 10 Lead, 15 Học viên, 4 Lớp học, lịch học tuần hiện tại, hóa đơn (đã đóng/đóng 1 phần/chưa đóng) để demo ngay.
3. Hướng dẫn lệnh chạy server và kiểm tra kết nối DB thành công.
```

### Prompt 2: Đăng nhập, Phân quyền (RBAC) & Phân hệ Admin/Director
```text
Tiếp tục từ dự án hiện tại, hãy xây dựng:
1. Hệ thống đăng nhập JWT/Sanctum và Middleware kiểm tra phân quyền RBAC chặt chẽ theo 8 vai trò. Thêm thanh "Quick Switch Role" ở góc màn hình (chỉ bật ở môi trường dev) để tiện chuyển nhanh tài khoản khi demo.
2. Phân hệ ADMIN: Quản lý người dùng & khóa/mở tài khoản (UC 4.2.1), Cấu hình tham số hệ thống (UC 4.2.2), Xem Audit Log tự động ghi lại các thao tác thêm/sửa/xóa quan trọng (UC 4.2.4).
3. Phân hệ DIRECTOR: Màn hình Dashboard tổng quan với biểu đồ Recharts (Doanh thu thực thu theo tháng, Tỷ lệ chuyển đổi Lead, Công nợ quá hạn, Tỷ lệ chuyên cần) (UC 4.2.3).
```

### Prompt 3: Phân hệ CRM & Tuyển sinh (Sales)
```text
Xây dựng hoàn chỉnh phân hệ CRM cho vai trò SALES dựa trên SPEC_ANTIGRAVITY.md:
1. Quản lý Lead dạng bảng & Kanban theo trạng thái (NEW -> CONTACTED -> QUALIFIED -> CONVERTED -> LOST). Bắt buộc kiểm tra trùng số điện thoại theo thời gian thực khi thêm Lead (UC 4.2.6).
2. Chi tiết Lead: Ghi nhận lịch sử tương tác (gọi/nhắn tin/gặp mặt) và đặt lịch hẹn chăm sóc tiếp theo (UC 4.2.7).
3. Tạo đơn đăng ký khóa học trực tiếp từ Lead: tự kế thừa thông tin sang bảng Students, áp dụng mã giảm giá (nếu có), tự động sinh hóa đơn ở bảng Invoices và đổi trạng thái Lead thành CONVERTED (UC 4.2.8).
4. Trang Theo dõi KPI & hoa hồng cá nhân theo tháng của Sales đang đăng nhập (UC 4.2.9).
```

### Prompt 4: Phân hệ Quản lý Đào tạo (Giáo vụ & Giáo viên)
```text
Xây dựng hoàn chỉnh phân hệ TMS dựa trên SPEC_ANTIGRAVITY.md:
1. Vai trò ACADEMIC (Giáo vụ): Quản lý khóa học & phòng học (UC 4.2.10); Mở lớp và Xếp thời khóa biểu có thuật toán kiểm tra xung đột lịch phòng học và lịch giáo viên theo khoảng [StartAt, EndAt] (UC 4.2.11); Phân bổ học viên đã đủ điều kiện học phí vào lớp, kiểm tra sĩ số tối đa (UC 4.2.12); Duyệt đơn bảo lưu/chuyển lớp của học viên và đơn báo bận/xin dạy bù của giáo viên (UC 4.2.13).
2. Vai trò TEACHER (Giáo viên - thiết kế giao diện Responsive thân thiện di động): Xem lịch giảng dạy theo tuần (UC 4.2.14); Điểm danh buổi học, tự động cập nhật trạng thái buổi học = DONE và tính tỷ lệ chuyên cần (UC 4.2.15); Nhập điểm & nhận xét theo lớp (UC 4.2.16); Gửi đơn báo bận/xin dạy bù (UC 4.2.17).
```

### Prompt 5: Phân hệ Tài chính, Lương & Hoa hồng (Kế toán & Giám đốc)
```text
Xây dựng hoàn chỉnh phân hệ Tài chính - Kế toán dựa trên SPEC_ANTIGRAVITY.md:
1. Vai trò ACCOUNTANT: Quản lý hóa đơn & Xác nhận thu phí (tiền mặt/chuyển khoản), tự động trừ công nợ và cập nhật trạng thái UNPAID -> PARTIAL -> PAID trong Transaction (UC 4.2.18); Xử lý yêu cầu hoàn phí học viên dựa trên số buổi chưa học (UC 4.2.19).
2. Tính bảng lương giảng dạy cuối kỳ: tự động gom các buổi Schedules.Status = DONE của giáo viên chưa tính lương, lưu chi tiết vào Payroll_Details với snapshot AppliedHourlyRate = HourlyRate * RateFactor, cho phép điều chỉnh có lý do bắt buộc, trình duyệt sang DIRECTOR (UC 4.2.20).
3. Quyết toán hoa hồng tuyển sinh: tự động gom Payments.Status = SUCCESS có CommissionID IS NULL theo từng Sales, gán CommissionID trong Transaction để chống tính trùng, trình duyệt sang DIRECTOR (UC 4.2.21).
4. Hoàn thiện màn hình Duyệt/Từ chối bảng lương & hoa hồng cho DIRECTOR (UC 4.2.5) và phát hành phiếu lương điện tử.
```

### Prompt 6: Cổng Học viên / Phụ huynh & Kiểm thử liên thông
```text
Xây dựng hoàn chỉnh Cổng thông tin cho STUDENT & PARENT (giao diện Responsive thân thiện di động):
1. Xem lịch học & Thời khóa biểu theo tuần (UC 4.2.22). Phụ huynh có dropdown chọn con để xem (dựa trên bảng Student_Parents).
2. Tra cứu kết quả học tập, nhận xét giáo viên và lịch sử điểm danh/tỷ lệ chuyên cần (UC 4.2.23).
3. Thanh toán học phí trực tuyến: hiển thị hóa đơn còn nợ, tạo mã VietQR/VNPay giả lập, có nút "Giả lập thanh toán thành công (Webhook)" để test luồng tự động gạch nợ và cập nhật trạng thái hóa đơn tức thì (UC 4.2.24).
4. Gửi đơn kiến nghị / bảo lưu trực tuyến kèm theo dõi trạng thái duyệt từ Giáo vụ (UC 4.2.25).
5. Rà soát toàn bộ luồng End-to-End (Lead -> Đăng ký -> Thanh toán -> Xếp lớp -> Điểm danh -> Tính lương/Hoa hồng -> Giám đốc duyệt -> Dashboard nhảy số) và sửa mọi lỗi phát sinh.
```