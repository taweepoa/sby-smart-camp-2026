import { Hono } from "hono";
import { DEFAULT_CERT_SETTINGS } from "../../shared/certificate";
import type {
  AppEnv,
  CertificateRow,
  ProjectDocumentRow,
  ProjectSettingsRow,
  StudentRow,
  TeacherCertificateRow,
} from "../types";

export const publicRoutes = new Hono<AppEnv>();

publicRoutes.get("/overview", async (c) => {
  const settings = await c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>();
  const docsRes = await c.env.DB.prepare(
    "SELECT * FROM project_documents WHERE is_visible = 1 ORDER BY sort_order ASC, created_at ASC"
  ).all<ProjectDocumentRow>();

  const statsRes = await c.env.DB.prepare(`
    SELECT
      COUNT(*) AS total_students,
      SUM(CASE WHEN submission_status IN ('submitted', 'reviewed') THEN 1 ELSE 0 END) AS completed_students,
      SUM(CASE WHEN has_evaluated = 1 THEN 1 ELSE 0 END) AS evaluated_students
    FROM students
  `).first<{ total_students: number; completed_students: number; evaluated_students: number }>();

  const evalRes = await c.env.DB.prepare(
    "SELECT COUNT(*) AS eval_count, COALESCE(AVG(avg_score), 0) AS avg_score FROM evaluations"
  ).first<{ eval_count: number; avg_score: number }>();

  return c.json({
    settings: settings
      ? {
          title: settings.title,
          subtitle: settings.subtitle,
          event_date: settings.event_date,
          is_submission_open: settings.is_submission_open === 1,
          is_video_upload_enabled: settings.is_video_upload_enabled === 1,
          max_photos_per_student: settings.max_photos_per_student,
          max_video_bytes_per_student: settings.max_video_bytes_per_student,
          r2_soft_limit_bytes: settings.r2_soft_limit_bytes,
          is_certificate_enabled: (settings.is_certificate_enabled ?? 1) === 1,
          cert_prefix: settings.cert_prefix || DEFAULT_CERT_SETTINGS.cert_prefix,
          cert_year: settings.cert_year || DEFAULT_CERT_SETTINGS.cert_year,
          cert_start_number: settings.cert_start_number ?? DEFAULT_CERT_SETTINGS.cert_start_number,
          cert_issue_date: settings.cert_issue_date || DEFAULT_CERT_SETTINGS.cert_issue_date,
          cert_signer_name: settings.cert_signer_name || DEFAULT_CERT_SETTINGS.cert_signer_name,
          cert_signer_title: settings.cert_signer_title || DEFAULT_CERT_SETTINGS.cert_signer_title,
        }
      : null,
    documents: docsRes.results,
    summary: {
      totalStudents: statsRes?.total_students ?? 0,
      completedStudents: statsRes?.completed_students ?? 0,
      evaluatedStudents: statsRes?.evaluated_students ?? 0,
      avgSatisfaction: evalRes?.eval_count ? Math.round(evalRes.avg_score * 100) / 100 : 0,
    },
  });
});

publicRoutes.get("/certificate/verify", async (c) => {
  const code = (c.req.query("code") || "").trim().toUpperCase();
  if (!code || code.length > 60) {
    return c.json({ error: "กรุณาระบุรหัสตรวจสอบเกียรติบัตรให้ถูกต้อง" }, 400);
  }

  const [studentCert, teacherCert, settings] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM certificates WHERE UPPER(verify_code) = ?")
      .bind(code)
      .first<CertificateRow>(),
    c.env.DB.prepare("SELECT * FROM teacher_certificates WHERE UPPER(verify_code) = ?")
      .bind(code)
      .first<TeacherCertificateRow>(),
    c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>(),
  ]);

  const certSettings = {
    title: settings?.title || "SBY Smart Camp 2026",
    event_date: settings?.event_date || "วันศุกร์ที่ 11 ธันวาคม พ.ศ. 2569",
    cert_issue_date: settings?.cert_issue_date || DEFAULT_CERT_SETTINGS.cert_issue_date,
    cert_signer_name: settings?.cert_signer_name || DEFAULT_CERT_SETTINGS.cert_signer_name,
    cert_signer_title: settings?.cert_signer_title || DEFAULT_CERT_SETTINGS.cert_signer_title,
  };

  if (studentCert) {
    const [student, rec] = await Promise.all([
      c.env.DB.prepare(
        "SELECT prefix, first_name, last_name, grade, room, program, target_school FROM students WHERE student_id = ?"
      )
        .bind(studentCert.student_id)
        .first<Pick<StudentRow, "prefix" | "first_name" | "last_name" | "grade" | "room" | "program" | "target_school">>(),
      c.env.DB.prepare("SELECT star_rating FROM activity_records WHERE student_id = ?")
        .bind(studentCert.student_id)
        .first<{ star_rating: number }>(),
    ]);

    if (!student) {
      return c.json({ error: "ไม่พบข้อมูลผู้ได้รับเกียรติบัตร" }, 404);
    }

    return c.json({
      valid: true,
      recipientType: "student",
      certificate: studentCert,
      starRating: rec?.star_rating ?? 0,
      student,
      teacher: null,
      settings: certSettings,
    });
  }

  if (teacherCert) {
    const adminRow = await c.env.DB.prepare("SELECT email, display_name, role FROM admins WHERE LOWER(email) = ?")
      .bind(teacherCert.email.toLowerCase())
      .first<{ email: string; display_name: string; role: "superadmin" | "admin" }>();

    if (!adminRow) {
      return c.json({ error: "ไม่พบข้อมูลครูผู้ได้รับเกียรติบัตร" }, 404);
    }

    return c.json({
      valid: true,
      recipientType: "teacher",
      certificate: teacherCert,
      student: null,
      teacher: adminRow,
      settings: certSettings,
    });
  }

  return c.json({ error: "ไม่พบข้อมูลเกียรติบัตรสำหรับรหัสตรวจสอบนี้" }, 404);
});
