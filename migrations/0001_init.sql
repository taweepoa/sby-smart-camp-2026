-- SBY Smart Camp 2026 Information Hub - Cloudflare D1 Schema
-- Database: sby-smart-camp-2026-db

CREATE TABLE IF NOT EXISTS project_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  event_date TEXT NOT NULL,
  is_submission_open INTEGER NOT NULL DEFAULT 1,
  is_video_upload_enabled INTEGER NOT NULL DEFAULT 1,
  r2_soft_limit_bytes INTEGER NOT NULL DEFAULT 8589934592,
  max_photos_per_student INTEGER NOT NULL DEFAULT 6,
  max_video_bytes_per_student INTEGER NOT NULL DEFAULT 20971520,
  google_client_id TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admins (
  email TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('superadmin', 'admin')),
  added_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  student_id TEXT PRIMARY KEY,
  prefix TEXT NOT NULL DEFAULT '',
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  grade TEXT NOT NULL,
  room TEXT NOT NULL,
  program TEXT NOT NULL CHECK (program IN ('SMTE', 'STEM', 'GM')),
  target_school TEXT NOT NULL,
  activity_role TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  bound_google_sub TEXT,
  bound_email TEXT,
  submission_status TEXT NOT NULL DEFAULT 'not_started' CHECK (submission_status IN ('not_started', 'draft', 'submitted', 'reviewed')),
  has_evaluated INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_students_program_grade_room ON students (program, grade, room);
CREATE INDEX IF NOT EXISTS idx_students_target_school ON students (target_school);
CREATE INDEX IF NOT EXISTS idx_students_bound_email ON students (bound_email);
CREATE INDEX IF NOT EXISTS idx_students_email ON students (email);
CREATE INDEX IF NOT EXISTS idx_students_status ON students (submission_status);

CREATE TABLE IF NOT EXISTS activity_records (
  student_id TEXT PRIMARY KEY REFERENCES students(student_id) ON DELETE CASCADE,
  target_school TEXT NOT NULL,
  activity_role TEXT NOT NULL,
  planning_text TEXT NOT NULL DEFAULT '',
  preparation_text TEXT NOT NULL DEFAULT '',
  execution_text TEXT NOT NULL DEFAULT '',
  learning_reflection TEXT NOT NULL DEFAULT '',
  obstacles_solutions TEXT NOT NULL DEFAULT '',
  impression_text TEXT NOT NULL DEFAULT '',
  suggestions_text TEXT NOT NULL DEFAULT '',
  video_links_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'reviewed')),
  teacher_comment TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT,
  reviewed_at TEXT,
  submitted_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media_files (
  id TEXT PRIMARY KEY,
  student_id TEXT,
  r2_key TEXT NOT NULL UNIQUE,
  media_type TEXT NOT NULL CHECK (media_type IN ('photo', 'video', 'document')),
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  uploaded_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_student_type ON media_files (student_id, media_type, sort_order);

CREATE TABLE IF NOT EXISTS project_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL,
  download_name TEXT NOT NULL DEFAULT '',
  r2_key TEXT,
  file_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS evaluations (
  student_id TEXT PRIMARY KEY REFERENCES students(student_id) ON DELETE CASCADE,
  program TEXT NOT NULL,
  grade TEXT NOT NULL,
  room TEXT NOT NULL,
  target_school TEXT NOT NULL,
  q01 INTEGER NOT NULL CHECK (q01 BETWEEN 1 AND 5),
  q02 INTEGER NOT NULL CHECK (q02 BETWEEN 1 AND 5),
  q03 INTEGER NOT NULL CHECK (q03 BETWEEN 1 AND 5),
  q04 INTEGER NOT NULL CHECK (q04 BETWEEN 1 AND 5),
  q05 INTEGER NOT NULL CHECK (q05 BETWEEN 1 AND 5),
  q06 INTEGER NOT NULL CHECK (q06 BETWEEN 1 AND 5),
  q07 INTEGER NOT NULL CHECK (q07 BETWEEN 1 AND 5),
  q08 INTEGER NOT NULL CHECK (q08 BETWEEN 1 AND 5),
  q09 INTEGER NOT NULL CHECK (q09 BETWEEN 1 AND 5),
  q10 INTEGER NOT NULL CHECK (q10 BETWEEN 1 AND 5),
  q11 INTEGER NOT NULL CHECK (q11 BETWEEN 1 AND 5),
  q12 INTEGER NOT NULL CHECK (q12 BETWEEN 1 AND 5),
  q13 INTEGER NOT NULL CHECK (q13 BETWEEN 1 AND 5),
  q14 INTEGER NOT NULL CHECK (q14 BETWEEN 1 AND 5),
  q15 INTEGER NOT NULL CHECK (q15 BETWEEN 1 AND 5),
  avg_score REAL NOT NULL,
  top_learning TEXT NOT NULL DEFAULT '',
  improvement_suggestion TEXT NOT NULL DEFAULT '',
  submitted_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_evaluations_program_school ON evaluations (program, target_school);

-- Seed: Project settings
INSERT OR IGNORE INTO project_settings (
  id, title, subtitle, event_date, is_submission_open, is_video_upload_enabled,
  r2_soft_limit_bytes, max_photos_per_student, max_video_bytes_per_student, google_client_id, updated_at
) VALUES (
  1,
  'SBY Smart Camp 2026',
  'ปันสุข สนุกคิด พิชิตการเรียนรู้ — กิจกรรมวิชาการและจิตอาสา ม.ปลาย 3 ห้องเรียนพิเศษ',
  'วันศุกร์ที่ 11 ธันวาคม พ.ศ. 2569',
  1,
  1,
  8589934592,
  6,
  20971520,
  '',
  '2026-12-19T00:00:00.000Z'
);

-- Seed: Bootstrap Super Admin
INSERT OR IGNORE INTO admins (email, display_name, role, added_by, created_at)
VALUES ('taweep@sby.ac.th', 'นายทวีป นวคุณานนท์', 'superadmin', 'system', '2026-12-19T00:00:00.000Z');

-- Seed: 10 official static project documents from /documents/
INSERT OR IGNORE INTO project_documents (id, title, category, description, file_url, download_name, r2_key, file_type, size_bytes, sort_order, is_visible, created_at) VALUES
  ('doc-proposal-docx', 'เอกสารโครงการเสนออนุมัติ SBY Smart Camp 2026', 'เอกสารโครงการและคู่มือ', 'หลักการและเหตุผล วัตถุประสงค์ กลุ่มเป้าหมาย วิธีดำเนินงาน งบประมาณ ตัวชี้วัด และแบบฟอร์มอนุมัติโครงการ', '/documents/SBY_Smart_Camp_Proposal_2569.docx', 'SBY_Smart_Camp_Proposal_2569.docx', NULL, 'docx', 37342, 1, 1, '2026-12-19T00:00:00.000Z'),
  ('doc-guide-docx', 'คู่มือการจัดกิจกรรมภาพรวม (ฉบับปฏิบัติงาน)', 'เอกสารโครงการและคู่มือ', 'รายละเอียด 3 ฐานกิจกรรม (SMTE, STEM, GM) ตารางหมุนเวียนฐาน เกณฑ์ Smart Passport การดูแลความปลอดภัย และเช็กลิสต์วันจัดงาน', '/documents/SBY_Smart_Camp_Activity_Guide_2569.docx', 'SBY_Smart_Camp_Activity_Guide_2569.docx', NULL, 'docx', 41448, 2, 1, '2026-12-19T00:00:00.000Z'),
  ('doc-perm-all-pdf', 'หนังสือขออนุญาตจัดกิจกรรม รวม 4 โรงเรียน (PDF)', 'หนังสือขออนุเคราะห์จัดกิจกรรม', 'หนังสือขออนุญาตและขอความอนุเคราะห์สถานที่ พร้อมกำหนดการและแบบตอบรับสำหรับโรงเรียนเครือข่ายทั้ง 4 แห่ง', '/documents/permission_letter_all_4_schools.pdf', 'หนังสือขออนุญาตจัดกิจกรรม_SBY_Smart_Camp_2569_4โรงเรียน.pdf', NULL, 'pdf', 137608, 3, 1, '2026-12-19T00:00:00.000Z'),
  ('doc-perm-all-docx', 'หนังสือขออนุญาตจัดกิจกรรม รวม 4 โรงเรียน (Word)', 'หนังสือขออนุเคราะห์จัดกิจกรรม', 'ไฟล์ต้นฉบับ Word สำหรับแก้ไขข้อความหรือพิมพ์เพิ่มเติม', '/documents/permission_letter_all_4_schools.docx', 'หนังสือขออนุญาตจัดกิจกรรม_SBY_Smart_Camp_2569_4โรงเรียน.docx', NULL, 'docx', 43841, 4, 1, '2026-12-19T00:00:00.000Z'),
  ('doc-letter-spy', 'หนังสือขออนุเคราะห์ฯ โรงเรียนเทศบาลสันป่ายางหลวง', 'หนังสือขออนุเคราะห์จัดกิจกรรม', 'ฉบับลงนามแล้ว พร้อมกำหนดการและแบบตอบรับการเข้าร่วมกิจกรรม', '/documents/letter_sanpayangluang.pdf', 'ขออนุเคราะห์จัดกิจกรรม_สันป่ายางหลวง.pdf', NULL, 'pdf', 243523, 5, 1, '2026-12-19T00:00:00.000Z'),
  ('doc-letter-tnr', 'หนังสือขออนุเคราะห์ฯ โรงเรียนธนรัตน์วิทยา', 'หนังสือขออนุเคราะห์จัดกิจกรรม', 'ฉบับลงนามแล้ว พร้อมกำหนดการและแบบตอบรับการเข้าร่วมกิจกรรม', '/documents/letter_thanaratwittaya.pdf', 'ขออนุเคราะห์จัดกิจกรรม_ธนรัตน์วิทยา.pdf', NULL, 'pdf', 265129, 6, 1, '2026-12-19T00:00:00.000Z'),
  ('doc-letter-rpl', 'หนังสือขออนุเคราะห์ฯ โรงเรียนรพีเลิศวิทยา', 'หนังสือขออนุเคราะห์จัดกิจกรรม', 'ฉบับลงนามแล้ว พร้อมกำหนดการและแบบตอบรับการเข้าร่วมกิจกรรม', '/documents/letter_rapeelertwittaya.pdf', 'ขออนุเคราะห์จัดกิจกรรม_รพีเลิศวิทยา.pdf', NULL, 'pdf', 266789, 7, 1, '2026-12-19T00:00:00.000Z'),
  ('doc-letter-drp', 'หนังสือขออนุเคราะห์ฯ โรงเรียนดรุณพัฒนา', 'หนังสือขออนุเคราะห์จัดกิจกรรม', 'ฉบับลงนามแล้ว พร้อมกำหนดการและแบบตอบรับการเข้าร่วมกิจกรรม', '/documents/letter_darunpattana.pdf', 'ขออนุเคราะห์จัดกิจกรรม_ดรุณพัฒนา.pdf', NULL, 'pdf', 258414, 8, 1, '2026-12-19T00:00:00.000Z'),
  ('doc-poster', 'โปสเตอร์ประชาสัมพันธ์ SBY Smart Camp 2026', 'โปสเตอร์และกำหนดการ', 'โปสเตอร์หลักประชาสัมพันธ์ค่ายวิชาการจิตอาสาและไฮไลต์ 3 ฐานกิจกรรม', '/documents/sby_smart_camp_poster.jpg', 'โปสเตอร์_SBY_Smart_Camp_2026.jpg', NULL, 'image', 605087, 9, 1, '2026-12-19T00:00:00.000Z'),
  ('doc-schedule', 'ภาพกำหนดการจัดกิจกรรม 11 ธันวาคม 2569', 'โปสเตอร์และกำหนดการ', 'กำหนดการเวลา 09.00–16.00 น. และหมายเหตุการแต่งกายสำหรับคณะทำงาน', '/documents/sby_smart_camp_schedule.jpg', 'กำหนดการ_SBY_Smart_Camp_2569.jpg', NULL, 'image', 213765, 10, 1, '2026-12-19T00:00:00.000Z');
