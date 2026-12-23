-- Migration 0006: Seed Google Drive Activity Photo Gallery link in project_documents

INSERT OR IGNORE INTO project_documents (
  id, title, category, description, file_url, download_name, r2_key, file_type, size_bytes, sort_order, is_visible, created_at
) VALUES (
  'doc-photo-gallery-drive',
  'คลังภาพถ่ายกิจกรรม SBY Smart Camp 2026 (รวม 4 โรงเรียน — Google Drive)',
  'คลังภาพถ่ายกิจกรรม',
  'โฟลเดอร์ Google Drive รวมภาพถ่ายกิจกรรมทั้ง 4 โรงเรียนเครือข่าย สำหรับให้นักเรียนดาวน์โหลดนำไปใช้ประกอบบันทึกกิจกรรมของตนเอง',
  'https://drive.google.com/drive/folders/10d5-wwLyjcSCxjDQOqq6eH-Y7bKAONCr',
  'คลังภาพกิจกรรม_SBY_Smart_Camp_2026',
  NULL,
  'link',
  0,
  0,
  1,
  '2026-12-23T08:00:00.000Z'
);
