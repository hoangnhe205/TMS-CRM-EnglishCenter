-- ============================================================================
-- TMS-CRM English Center — Initial MySQL 8.0 Schema (24 Tables)
-- 18 Core Tables (Spec Section 3) + 6 Auxiliary Tables
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- ----------------------------------------------------------------------------
-- NHOM 1 & 2: TAI KHOAN, NHAN SU & CRM
-- ----------------------------------------------------------------------------

-- 1. Users
CREATE TABLE `Users` (
  `UserID` BIGINT NOT NULL AUTO_INCREMENT,
  `Username` VARCHAR(100) NOT NULL,
  `PasswordHash` VARCHAR(255) NOT NULL,
  `FullName` VARCHAR(150) NOT NULL,
  `Email` VARCHAR(150) NOT NULL,
  `Phone` VARCHAR(20) NULL,
  `Role` ENUM('ADMIN', 'DIRECTOR', 'SALES', 'ACADEMIC', 'TEACHER', 'ACCOUNTANT', 'STUDENT', 'PARENT') NOT NULL,
  `Status` ENUM('ACTIVE', 'LOCKED') NOT NULL DEFAULT 'ACTIVE',
  `CreatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`UserID`),
  UNIQUE INDEX `uq_users_username` (`Username`),
  UNIQUE INDEX `uq_users_email` (`Email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Teachers
CREATE TABLE `Teachers` (
  `TeacherID` BIGINT NOT NULL AUTO_INCREMENT,
  `UserID` BIGINT NOT NULL,
  `Specialization` VARCHAR(255) NOT NULL,
  `HourlyRate` DECIMAL(15, 2) NOT NULL,
  `EmploymentStatus` ENUM('ACTIVE', 'ON_LEAVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  `JoinedAt` DATE NOT NULL,
  PRIMARY KEY (`TeacherID`),
  UNIQUE INDEX `uq_teachers_user_id` (`UserID`),
  CONSTRAINT `fk_teachers_user` FOREIGN KEY (`UserID`) REFERENCES `Users`(`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_teachers_hourly_rate` CHECK (`HourlyRate` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Leads (created before Students due to FK Students.LeadID -> Leads.LeadID)
CREATE TABLE `Leads` (
  `LeadID` BIGINT NOT NULL AUTO_INCREMENT,
  `FullName` VARCHAR(150) NOT NULL,
  `Phone` VARCHAR(20) NOT NULL,
  `Email` VARCHAR(150) NULL,
  `Source` ENUM('FACEBOOK', 'ZALO', 'WEBSITE', 'WALK_IN', 'REFERRAL', 'OTHER') NOT NULL,
  `Status` ENUM('NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST') NOT NULL DEFAULT 'NEW',
  `SalesID` BIGINT NULL,
  `CreatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`LeadID`),
  INDEX `idx_leads_phone` (`Phone`),
  INDEX `idx_leads_sales` (`SalesID`),
  INDEX `idx_leads_status` (`Status`),
  CONSTRAINT `fk_leads_sales` FOREIGN KEY (`SalesID`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Interactions
CREATE TABLE `Interactions` (
  `InteractionID` BIGINT NOT NULL AUTO_INCREMENT,
  `LeadID` BIGINT NOT NULL,
  `SalesID` BIGINT NOT NULL,
  `InteractionType` ENUM('CALL', 'MESSAGE', 'MEETING', 'EMAIL') NOT NULL,
  `InteractionAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `Content` TEXT NOT NULL,
  `NextFollowUpAt` DATETIME(3) NULL,
  PRIMARY KEY (`InteractionID`),
  INDEX `idx_interactions_lead` (`LeadID`),
  INDEX `idx_interactions_sales` (`SalesID`),
  CONSTRAINT `fk_interactions_lead` FOREIGN KEY (`LeadID`) REFERENCES `Leads`(`LeadID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_interactions_sales` FOREIGN KEY (`SalesID`) REFERENCES `Users`(`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Students
CREATE TABLE `Students` (
  `StudentID` BIGINT NOT NULL AUTO_INCREMENT,
  `UserID` BIGINT NULL,
  `LeadID` BIGINT NULL,
  `FullName` VARCHAR(150) NOT NULL,
  `DateOfBirth` DATE NULL,
  `Phone` VARCHAR(20) NULL,
  `GuardianPhone` VARCHAR(20) NULL,
  `Status` ENUM('ACTIVE', 'PAUSED', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  PRIMARY KEY (`StudentID`),
  UNIQUE INDEX `uq_students_user_id` (`UserID`),
  UNIQUE INDEX `uq_students_lead_id` (`LeadID`),
  CONSTRAINT `fk_students_user` FOREIGN KEY (`UserID`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_students_lead` FOREIGN KEY (`LeadID`) REFERENCES `Leads`(`LeadID`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Student_Parents (created after Students due to FK)
CREATE TABLE `Student_Parents` (
  `StudentParentID` BIGINT NOT NULL AUTO_INCREMENT,
  `StudentID` BIGINT NOT NULL,
  `ParentUserID` BIGINT NOT NULL,
  `Relationship` ENUM('FATHER', 'MOTHER', 'GUARDIAN') NOT NULL,
  `IsPrimary` TINYINT(1) NOT NULL DEFAULT 0,
  `CreatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`StudentParentID`),
  UNIQUE INDEX `uq_student_parents_pair` (`StudentID`, `ParentUserID`),
  INDEX `idx_student_parents_parent_user` (`ParentUserID`),
  CONSTRAINT `fk_student_parents_student` FOREIGN KEY (`StudentID`) REFERENCES `Students`(`StudentID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_student_parents_parent_user` FOREIGN KEY (`ParentUserID`) REFERENCES `Users`(`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_student_parents_is_primary` CHECK (`IsPrimary` IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- NHOM 3: QUAN LY DAO TAO (7 bang)
-- ----------------------------------------------------------------------------

-- 7. Courses
CREATE TABLE `Courses` (
  `CourseID` BIGINT NOT NULL AUTO_INCREMENT,
  `CourseCode` VARCHAR(50) NOT NULL,
  `CourseName` VARCHAR(200) NOT NULL,
  `Description` TEXT NULL,
  `TuitionFee` DECIMAL(15, 2) NOT NULL,
  `TotalSessions` INT NOT NULL,
  `DurationHours` DECIMAL(6, 2) NOT NULL,
  `RateFactor` DECIMAL(5, 2) NOT NULL DEFAULT 1.00,
  `Status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  PRIMARY KEY (`CourseID`),
  UNIQUE INDEX `uq_courses_code` (`CourseCode`),
  CONSTRAINT `chk_courses_tuition_fee` CHECK (`TuitionFee` >= 0),
  CONSTRAINT `chk_courses_total_sessions` CHECK (`TotalSessions` > 0),
  CONSTRAINT `chk_courses_duration_hours` CHECK (`DurationHours` > 0),
  CONSTRAINT `chk_courses_rate_factor` CHECK (`RateFactor` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Rooms
CREATE TABLE `Rooms` (
  `RoomID` BIGINT NOT NULL AUTO_INCREMENT,
  `RoomName` VARCHAR(100) NOT NULL,
  `Location` VARCHAR(150) NOT NULL,
  `RoomType` ENUM('PHYSICAL', 'ONLINE') NOT NULL,
  `Capacity` INT NOT NULL,
  `Status` ENUM('AVAILABLE', 'MAINTENANCE') NOT NULL DEFAULT 'AVAILABLE',
  PRIMARY KEY (`RoomID`),
  UNIQUE INDEX `uq_rooms_location_name` (`Location`, `RoomName`),
  CONSTRAINT `chk_rooms_capacity` CHECK (`Capacity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Classes
CREATE TABLE `Classes` (
  `ClassID` BIGINT NOT NULL AUTO_INCREMENT,
  `CourseID` BIGINT NOT NULL,
  `TeacherID` BIGINT NULL,
  `ClassCode` VARCHAR(50) NOT NULL,
  `StartDate` DATE NOT NULL,
  `EndDate` DATE NOT NULL,
  `MaxStudents` INT NOT NULL,
  `Status` ENUM('PLANNED', 'OPEN', 'FINISHED', 'CANCELLED') NOT NULL DEFAULT 'PLANNED',
  PRIMARY KEY (`ClassID`),
  UNIQUE INDEX `uq_classes_code` (`ClassCode`),
  INDEX `idx_classes_course` (`CourseID`),
  INDEX `idx_classes_teacher` (`TeacherID`),
  CONSTRAINT `fk_classes_course` FOREIGN KEY (`CourseID`) REFERENCES `Courses`(`CourseID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_classes_teacher` FOREIGN KEY (`TeacherID`) REFERENCES `Teachers`(`TeacherID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_classes_dates` CHECK (`EndDate` >= `StartDate`),
  CONSTRAINT `chk_classes_max_students` CHECK (`MaxStudents` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Schedules
CREATE TABLE `Schedules` (
  `ScheduleID` BIGINT NOT NULL AUTO_INCREMENT,
  `ClassID` BIGINT NOT NULL,
  `RoomID` BIGINT NULL,
  `TeacherID` BIGINT NOT NULL,
  `StartAt` DATETIME(3) NOT NULL,
  `EndAt` DATETIME(3) NOT NULL,
  `SessionType` ENUM('REGULAR', 'MAKEUP') NOT NULL DEFAULT 'REGULAR',
  `Status` ENUM('SCHEDULED', 'DONE', 'CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
  PRIMARY KEY (`ScheduleID`),
  INDEX `idx_schedules_class` (`ClassID`),
  INDEX `idx_schedules_room_time` (`RoomID`, `StartAt`, `EndAt`),
  INDEX `idx_schedules_teacher_time` (`TeacherID`, `StartAt`, `EndAt`),
  CONSTRAINT `fk_schedules_class` FOREIGN KEY (`ClassID`) REFERENCES `Classes`(`ClassID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_schedules_room` FOREIGN KEY (`RoomID`) REFERENCES `Rooms`(`RoomID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_schedules_teacher` FOREIGN KEY (`TeacherID`) REFERENCES `Teachers`(`TeacherID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_schedules_time` CHECK (`EndAt` > `StartAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Enrollments
CREATE TABLE `Enrollments` (
  `EnrollmentID` BIGINT NOT NULL AUTO_INCREMENT,
  `StudentID` BIGINT NOT NULL,
  `ClassID` BIGINT NOT NULL,
  `EnrolledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `Status` ENUM('PENDING', 'ACTIVE', 'PAUSED', 'TRANSFERRED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  `LeftAt` DATETIME(3) NULL,
  PRIMARY KEY (`EnrollmentID`),
  INDEX `idx_enrollments_student` (`StudentID`),
  INDEX `idx_enrollments_class` (`ClassID`),
  CONSTRAINT `fk_enrollments_student` FOREIGN KEY (`StudentID`) REFERENCES `Students`(`StudentID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_enrollments_class` FOREIGN KEY (`ClassID`) REFERENCES `Classes`(`ClassID`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Attendance
CREATE TABLE `Attendance` (
  `AttendanceID` BIGINT NOT NULL AUTO_INCREMENT,
  `ScheduleID` BIGINT NOT NULL,
  `StudentID` BIGINT NOT NULL,
  `Status` ENUM('PRESENT', 'EXCUSED', 'ABSENT', 'LATE') NOT NULL,
  `Note` VARCHAR(255) NULL,
  `MarkedBy` BIGINT NOT NULL,
  `MarkedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`AttendanceID`),
  UNIQUE INDEX `uq_attendance_schedule_student` (`ScheduleID`, `StudentID`),
  INDEX `idx_attendance_student` (`StudentID`),
  CONSTRAINT `fk_attendance_schedule` FOREIGN KEY (`ScheduleID`) REFERENCES `Schedules`(`ScheduleID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_attendance_student` FOREIGN KEY (`StudentID`) REFERENCES `Students`(`StudentID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_attendance_marked_by` FOREIGN KEY (`MarkedBy`) REFERENCES `Users`(`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Scores
CREATE TABLE `Scores` (
  `ScoreID` BIGINT NOT NULL AUTO_INCREMENT,
  `ClassID` BIGINT NOT NULL,
  `StudentID` BIGINT NOT NULL,
  `AssessmentType` ENUM('QUIZ', 'MIDTERM', 'FINAL', 'OTHER') NOT NULL,
  `AssessmentName` VARCHAR(150) NOT NULL,
  `ScoreValue` DECIMAL(4, 2) NOT NULL,
  `ExamDate` DATE NOT NULL,
  `Comment` TEXT NULL,
  `GradedBy` BIGINT NOT NULL,
  `GradedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`ScoreID`),
  INDEX `idx_scores_class` (`ClassID`),
  INDEX `idx_scores_student` (`StudentID`),
  CONSTRAINT `fk_scores_class` FOREIGN KEY (`ClassID`) REFERENCES `Classes`(`ClassID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_scores_student` FOREIGN KEY (`StudentID`) REFERENCES `Students`(`StudentID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_scores_graded_by` FOREIGN KEY (`GradedBy`) REFERENCES `Teachers`(`TeacherID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_scores_value` CHECK (`ScoreValue` >= 0 AND `ScoreValue` <= 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- NHOM 4: TAI CHINH, LUONG & HOA HONG (5 bang)
-- ----------------------------------------------------------------------------

-- 14. Invoices
CREATE TABLE `Invoices` (
  `InvoiceID` BIGINT NOT NULL AUTO_INCREMENT,
  `StudentID` BIGINT NOT NULL,
  `CourseID` BIGINT NOT NULL,
  `EnrollmentID` BIGINT NULL,
  `GrossAmount` DECIMAL(15, 2) NOT NULL,
  `DiscountAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `PromoCode` VARCHAR(50) NULL,
  `TotalAmount` DECIMAL(15, 2) NOT NULL,
  `DueDate` DATE NOT NULL,
  `Status` ENUM('UNPAID', 'PARTIAL', 'PAID', 'REFUNDED', 'CANCELLED') NOT NULL DEFAULT 'UNPAID',
  `IssuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `SalesID` BIGINT NULL,
  PRIMARY KEY (`InvoiceID`),
  INDEX `idx_invoices_student` (`StudentID`),
  INDEX `idx_invoices_status` (`Status`),
  INDEX `idx_invoices_sales` (`SalesID`),
  CONSTRAINT `fk_invoices_student` FOREIGN KEY (`StudentID`) REFERENCES `Students`(`StudentID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_invoices_course` FOREIGN KEY (`CourseID`) REFERENCES `Courses`(`CourseID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_invoices_enrollment` FOREIGN KEY (`EnrollmentID`) REFERENCES `Enrollments`(`EnrollmentID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_invoices_sales` FOREIGN KEY (`SalesID`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_invoices_gross` CHECK (`GrossAmount` >= 0),
  CONSTRAINT `chk_invoices_discount` CHECK (`DiscountAmount` >= 0 AND `DiscountAmount` <= `GrossAmount`),
  CONSTRAINT `chk_invoices_total` CHECK (`TotalAmount` >= 0 AND `TotalAmount` = (`GrossAmount` - `DiscountAmount`))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Commissions (created before Payments due to FK Payments.CommissionID -> Commissions.CommissionID)
CREATE TABLE `Commissions` (
  `CommissionID` BIGINT NOT NULL AUTO_INCREMENT,
  `SalesID` BIGINT NOT NULL,
  `PeriodMonth` CHAR(7) NOT NULL,
  `QualifiedRevenue` DECIMAL(15, 2) NOT NULL,
  `CommissionRate` DECIMAL(5, 2) NOT NULL,
  `BaseCommission` DECIMAL(15, 2) NOT NULL,
  `AdjustmentAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `AdjustmentReason` VARCHAR(500) NULL,
  `TotalAmount` DECIMAL(15, 2) NOT NULL,
  `Status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'PAID') NOT NULL DEFAULT 'DRAFT',
  `ApprovedBy` BIGINT NULL,
  `ApprovedAt` DATETIME(3) NULL,
  `PaidAt` DATETIME(3) NULL,
  PRIMARY KEY (`CommissionID`),
  UNIQUE INDEX `uq_commissions_sales_period` (`SalesID`, `PeriodMonth`),
  CONSTRAINT `fk_commissions_sales` FOREIGN KEY (`SalesID`) REFERENCES `Users`(`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_commissions_approved_by` FOREIGN KEY (`ApprovedBy`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_commissions_revenue` CHECK (`QualifiedRevenue` >= 0),
  CONSTRAINT `chk_commissions_rate` CHECK (`CommissionRate` >= 0 AND `CommissionRate` <= 100),
  CONSTRAINT `chk_commissions_base` CHECK (`BaseCommission` >= 0),
  CONSTRAINT `chk_commissions_total` CHECK (`TotalAmount` >= 0),
  CONSTRAINT `chk_commissions_adj_reason` CHECK (`AdjustmentAmount` = 0 OR (`AdjustmentReason` IS NOT NULL AND CHAR_LENGTH(TRIM(`AdjustmentReason`)) > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Payments
CREATE TABLE `Payments` (
  `PaymentID` BIGINT NOT NULL AUTO_INCREMENT,
  `InvoiceID` BIGINT NOT NULL,
  `CommissionID` BIGINT NULL,
  `Amount` DECIMAL(15, 2) NOT NULL,
  `Method` ENUM('CASH', 'BANK_TRANSFER', 'VIETQR', 'VNPAY', 'MOMO') NOT NULL,
  `TransactionCode` VARCHAR(100) NULL,
  `Status` ENUM('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  `ConfirmedBy` BIGINT NULL,
  `PaidAt` DATETIME(3) NULL,
  `CreatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`PaymentID`),
  UNIQUE INDEX `uq_payments_transaction_code` (`TransactionCode`),
  INDEX `idx_payments_invoice` (`InvoiceID`),
  INDEX `idx_payments_commission` (`CommissionID`),
  INDEX `idx_payments_status` (`Status`),
  CONSTRAINT `fk_payments_invoice` FOREIGN KEY (`InvoiceID`) REFERENCES `Invoices`(`InvoiceID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_payments_commission` FOREIGN KEY (`CommissionID`) REFERENCES `Commissions`(`CommissionID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_payments_confirmed_by` FOREIGN KEY (`ConfirmedBy`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_payments_amount` CHECK (`Amount` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Payroll
CREATE TABLE `Payroll` (
  `PayrollID` BIGINT NOT NULL AUTO_INCREMENT,
  `TeacherID` BIGINT NOT NULL,
  `PeriodMonth` CHAR(7) NOT NULL,
  `TotalHours` DECIMAL(8, 2) NOT NULL,
  `BaseAmount` DECIMAL(15, 2) NOT NULL,
  `AdjustmentAmount` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `AdjustmentReason` VARCHAR(500) NULL,
  `TotalAmount` DECIMAL(15, 2) NOT NULL,
  `Status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'PAID') NOT NULL DEFAULT 'DRAFT',
  `ApprovedBy` BIGINT NULL,
  `ApprovedAt` DATETIME(3) NULL,
  `PaidAt` DATETIME(3) NULL,
  PRIMARY KEY (`PayrollID`),
  UNIQUE INDEX `uq_payroll_teacher_period` (`TeacherID`, `PeriodMonth`),
  CONSTRAINT `fk_payroll_teacher` FOREIGN KEY (`TeacherID`) REFERENCES `Teachers`(`TeacherID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_payroll_approved_by` FOREIGN KEY (`ApprovedBy`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_payroll_hours` CHECK (`TotalHours` >= 0),
  CONSTRAINT `chk_payroll_base` CHECK (`BaseAmount` >= 0),
  CONSTRAINT `chk_payroll_total` CHECK (`TotalAmount` >= 0),
  CONSTRAINT `chk_payroll_adj_reason` CHECK (`AdjustmentAmount` = 0 OR (`AdjustmentReason` IS NOT NULL AND CHAR_LENGTH(TRIM(`AdjustmentReason`)) > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Payroll_Details
CREATE TABLE `Payroll_Details` (
  `PayrollDetailID` BIGINT NOT NULL AUTO_INCREMENT,
  `PayrollID` BIGINT NOT NULL,
  `ScheduleID` BIGINT NOT NULL,
  `TeachingHours` DECIMAL(6, 2) NOT NULL,
  `AppliedHourlyRate` DECIMAL(15, 2) NOT NULL,
  `Amount` DECIMAL(15, 2) NOT NULL,
  `Note` VARCHAR(255) NULL,
  PRIMARY KEY (`PayrollDetailID`),
  UNIQUE INDEX `uq_payroll_details_schedule` (`ScheduleID`),
  INDEX `idx_payroll_details_payroll` (`PayrollID`),
  CONSTRAINT `fk_payroll_details_payroll` FOREIGN KEY (`PayrollID`) REFERENCES `Payroll`(`PayrollID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_payroll_details_schedule` FOREIGN KEY (`ScheduleID`) REFERENCES `Schedules`(`ScheduleID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_payroll_details_hours` CHECK (`TeachingHours` > 0),
  CONSTRAINT `chk_payroll_details_rate` CHECK (`AppliedHourlyRate` >= 0),
  CONSTRAINT `chk_payroll_details_amount` CHECK (`Amount` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- NHOM 5: 6 BANG PHU TRO (Auxiliary Tables)
-- ----------------------------------------------------------------------------

-- 19. System_Settings
CREATE TABLE `System_Settings` (
  `SettingID` BIGINT NOT NULL AUTO_INCREMENT,
  `SettingKey` VARCHAR(100) NOT NULL,
  `SettingValue` TEXT NOT NULL,
  `DataType` ENUM('STRING', 'NUMBER', 'BOOLEAN', 'JSON') NOT NULL DEFAULT 'STRING',
  `Category` VARCHAR(50) NOT NULL,
  `Description` VARCHAR(255) NULL,
  `UpdatedBy` BIGINT NULL,
  `UpdatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`SettingID`),
  UNIQUE INDEX `uq_system_settings_key` (`SettingKey`),
  CONSTRAINT `fk_system_settings_updated_by` FOREIGN KEY (`UpdatedBy`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. Audit_Logs
CREATE TABLE `Audit_Logs` (
  `AuditLogID` BIGINT NOT NULL AUTO_INCREMENT,
  `UserID` BIGINT NULL,
  `Action` VARCHAR(100) NOT NULL,
  `EntityName` VARCHAR(100) NOT NULL,
  `EntityID` BIGINT NULL,
  `OldValues` JSON NULL,
  `NewValues` JSON NULL,
  `IpAddress` VARCHAR(45) NULL,
  `UserAgent` VARCHAR(255) NULL,
  `CreatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`AuditLogID`),
  INDEX `idx_audit_logs_entity` (`EntityName`, `EntityID`),
  INDEX `idx_audit_logs_user` (`UserID`),
  INDEX `idx_audit_logs_created_at` (`CreatedAt`),
  CONSTRAINT `fk_audit_logs_user` FOREIGN KEY (`UserID`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. Student_Requests
CREATE TABLE `Student_Requests` (
  `RequestID` BIGINT NOT NULL AUTO_INCREMENT,
  `StudentID` BIGINT NOT NULL,
  `SubmittedBy` BIGINT NOT NULL,
  `EnrollmentID` BIGINT NULL,
  `RequestType` ENUM('PAUSE', 'TRANSFER', 'COMPLAINT', 'OTHER') NOT NULL,
  `TargetClassID` BIGINT NULL,
  `Reason` TEXT NOT NULL,
  `EffectiveDate` DATE NULL,
  `Status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  `ReviewedBy` BIGINT NULL,
  `ReviewNote` TEXT NULL,
  `ReviewedAt` DATETIME(3) NULL,
  `CreatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`RequestID`),
  INDEX `idx_student_requests_student` (`StudentID`),
  INDEX `idx_student_requests_status` (`Status`),
  CONSTRAINT `fk_student_requests_student` FOREIGN KEY (`StudentID`) REFERENCES `Students`(`StudentID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_student_requests_submitted_by` FOREIGN KEY (`SubmittedBy`) REFERENCES `Users`(`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_student_requests_enrollment` FOREIGN KEY (`EnrollmentID`) REFERENCES `Enrollments`(`EnrollmentID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_student_requests_target_class` FOREIGN KEY (`TargetClassID`) REFERENCES `Classes`(`ClassID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_student_requests_reviewed_by` FOREIGN KEY (`ReviewedBy`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. Teacher_Leave_Requests
CREATE TABLE `Teacher_Leave_Requests` (
  `LeaveRequestID` BIGINT NOT NULL AUTO_INCREMENT,
  `TeacherID` BIGINT NOT NULL,
  `ScheduleID` BIGINT NOT NULL,
  `RequestType` ENUM('LEAVE', 'MAKEUP', 'SUBSTITUTE') NOT NULL,
  `ProposedStartAt` DATETIME(3) NULL,
  `ProposedEndAt` DATETIME(3) NULL,
  `SubstituteTeacherID` BIGINT NULL,
  `Reason` TEXT NOT NULL,
  `Status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  `ReviewedBy` BIGINT NULL,
  `ReviewNote` TEXT NULL,
  `ReviewedAt` DATETIME(3) NULL,
  `CreatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`LeaveRequestID`),
  INDEX `idx_teacher_leave_teacher` (`TeacherID`),
  INDEX `idx_teacher_leave_schedule` (`ScheduleID`),
  INDEX `idx_teacher_leave_status` (`Status`),
  CONSTRAINT `fk_teacher_leave_teacher` FOREIGN KEY (`TeacherID`) REFERENCES `Teachers`(`TeacherID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_teacher_leave_schedule` FOREIGN KEY (`ScheduleID`) REFERENCES `Schedules`(`ScheduleID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_teacher_leave_substitute` FOREIGN KEY (`SubstituteTeacherID`) REFERENCES `Teachers`(`TeacherID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_teacher_leave_reviewed_by` FOREIGN KEY (`ReviewedBy`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_teacher_leave_proposed_time` CHECK (`ProposedEndAt` IS NULL OR `ProposedStartAt` IS NULL OR `ProposedEndAt` > `ProposedStartAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. Refund_Requests
CREATE TABLE `Refund_Requests` (
  `RefundRequestID` BIGINT NOT NULL AUTO_INCREMENT,
  `InvoiceID` BIGINT NOT NULL,
  `StudentID` BIGINT NOT NULL,
  `EnrollmentID` BIGINT NULL,
  `TotalSessions` INT NOT NULL,
  `CompletedSessions` INT NOT NULL,
  `RemainingSessions` INT NOT NULL,
  `RequestedAmount` DECIMAL(15, 2) NOT NULL,
  `ApprovedAmount` DECIMAL(15, 2) NULL,
  `Reason` TEXT NOT NULL,
  `Status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'PROCESSED') NOT NULL DEFAULT 'PENDING',
  `RequestedBy` BIGINT NOT NULL,
  `ProcessedBy` BIGINT NULL,
  `ProcessNote` TEXT NULL,
  `ProcessedAt` DATETIME(3) NULL,
  `CreatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`RefundRequestID`),
  INDEX `idx_refund_requests_invoice` (`InvoiceID`),
  INDEX `idx_refund_requests_student` (`StudentID`),
  INDEX `idx_refund_requests_status` (`Status`),
  CONSTRAINT `fk_refund_requests_invoice` FOREIGN KEY (`InvoiceID`) REFERENCES `Invoices`(`InvoiceID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_refund_requests_student` FOREIGN KEY (`StudentID`) REFERENCES `Students`(`StudentID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_refund_requests_enrollment` FOREIGN KEY (`EnrollmentID`) REFERENCES `Enrollments`(`EnrollmentID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_refund_requests_requested_by` FOREIGN KEY (`RequestedBy`) REFERENCES `Users`(`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_refund_requests_processed_by` FOREIGN KEY (`ProcessedBy`) REFERENCES `Users`(`UserID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_refund_sessions` CHECK (`TotalSessions` >= 0 AND `CompletedSessions` >= 0 AND `RemainingSessions` >= 0),
  CONSTRAINT `chk_refund_amounts` CHECK (`RequestedAmount` >= 0 AND (`ApprovedAmount` IS NULL OR `ApprovedAmount` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. Notifications
CREATE TABLE `Notifications` (
  `NotificationID` BIGINT NOT NULL AUTO_INCREMENT,
  `UserID` BIGINT NOT NULL,
  `Channel` ENUM('IN_APP', 'EMAIL', 'SMS', 'ZALO_ZNS') NOT NULL DEFAULT 'IN_APP',
  `Title` VARCHAR(200) NOT NULL,
  `Message` TEXT NOT NULL,
  `RelatedEntity` VARCHAR(100) NULL,
  `RelatedID` BIGINT NULL,
  `Status` ENUM('PENDING', 'SENT', 'FAILED', 'READ') NOT NULL DEFAULT 'SENT',
  `IsRead` TINYINT(1) NOT NULL DEFAULT 0,
  `SentAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `ReadAt` DATETIME(3) NULL,
  PRIMARY KEY (`NotificationID`),
  INDEX `idx_notifications_user_read` (`UserID`, `IsRead`),
  INDEX `idx_notifications_channel` (`Channel`),
  CONSTRAINT `fk_notifications_user` FOREIGN KEY (`UserID`) REFERENCES `Users`(`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_notifications_is_read` CHECK (`IsRead` IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
