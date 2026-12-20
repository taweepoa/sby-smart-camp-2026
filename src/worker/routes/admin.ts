import { Hono } from "hono";
import { z } from "zod";
import { normalizeEmail, parseAdminEmailList, type VideoLinkItem } from "../../shared/authRules";
import {
  buildTeacherVerifyCode,
  buildVerifyCode,
  DEFAULT_CERT_SETTINGS,
  formatCertificateNumber,
  formatTeacherCertificateNumber,
  isCertificateEligible,
  normalizeStartNumber,
} from "../../shared/certificate";
import { R2_FREE_TIER_LIMIT_BYTES } from "../../shared/projectData";
import { requireAdmin, requireSuperAdmin } from "../auth";
import { ensureStudentCertificate, ensureTeacherCertificate, resolveCertSettings } from "./student";
import type {
  ActivityRecordRow,
  AppEnv,
  MediaFileRow,
  ProjectDocumentRow,
  ProjectSettingsRow,
  StudentRow,
} from "../types";

export const adminRoutes = new Hono<AppEnv>();

adminRoutes.use("*", requireAdmin);

const studentUpsertSchema = z.object({
  student_id: z.string().trim().min(1).max(40),
  prefix: z.string().trim().max(30).default(""),
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  grade: z.string().trim().min(1).max(20),
  room: z.string().trim().min(1).max(20),
  program: z.enum(["SMTE", "STEM", "GM"]),
  target_school: z.string().trim().min(1).max(200),
  activity_role: z.string().trim().max(200).default(""),
  email: z.string().trim().max(200).default(""),
});

const importSchema = z.object({
  rows: z.array(studentUpsertSchema).min(1).max(1000),
});

const reviewSchema = z.object({
  status: z.enum(["reviewed", "draft"]),
  teacherComment: z.string().max(5000).default(""),
  starRating: z.number().int().min(1).max(5).optional(),
});

const settingsSchema = z.object({
  is_submission_open: z.boolean().optional(),
  is_video_upload_enabled: z.boolean().optional(),
  google_client_id: z.string().trim().max(250).optional(),
  r2_soft_limit_bytes: z.number().int().min(100 * 1024 * 1024).max(R2_FREE_TIER_LIMIT_BYTES).optional(),
  max_photos_per_student: z.number().int().min(1).max(15).optional(),
  max_video_bytes_per_student: z.number().int().min(5 * 1024 * 1024).max(100 * 1024 * 1024).optional(),
  is_certificate_enabled: z.boolean().optional(),
  cert_prefix: z.string().trim().min(1).max(60).optional(),
  cert_year: z.string().trim().min(1).max(20).optional(),
  cert_start_number: z.number().int().min(1).max(999999).optional(),
  cert_issue_date: z.string().trim().min(1).max(150).optional(),
  cert_signer_name: z.string().trim().min(1).max(150).optional(),
  cert_signer_title: z.string().trim().min(1).max(200).optional(),
});

const documentCreateSchema = z.object({
  title: z.string().trim().min(1).max(250),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).default(""),
  file_url: z.string().trim().min(1).max(1000),
  download_name: z.string().trim().max(250).default(""),
  r2_key: z.string().trim().nullable().optional(),
  file_type: z.enum(["pdf", "docx", "image", "link", "other"]).default("link"),
  size_bytes: z.number().int().min(0).default(0),
  is_visible: z.boolean().default(true),
});

const addAdminSchema = z.object({
  email: z.string().trim().email(),
  display_name: z.string().trim().max(150).default(""),
  role: z.enum(["admin", "superadmin"]).default("admin"),
});

function parseVideoLinks(jsonStr: string | undefined): VideoLinkItem[] {
  if (!jsonStr) return [];
  try {
    const arr = JSON.parse(jsonStr);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

adminRoutes.get("/students", async (c) => {
  const search = (c.req.query("search") || "").trim().toLowerCase();
  const program = (c.req.query("program") || "").trim();
  const grade = (c.req.query("grade") || "").trim();
  const room = (c.req.query("room") || "").trim();
  const targetSchool = (c.req.query("targetSchool") || "").trim();
  const status = (c.req.query("status") || "").trim();

  const clauses: string[] = [];
  const params: unknown[] = [];

  if (program && program !== "all") { clauses.push("s.program = ?"); params.push(program); }
  if (grade && grade !== "all") { clauses.push("s.grade = ?"); params.push(grade); }
  if (room && room !== "all") { clauses.push("s.room = ?"); params.push(room); }
  if (targetSchool && targetSchool !== "all") { clauses.push("s.target_school = ?"); params.push(targetSchool); }
  if (status && status !== "all") { clauses.push("s.submission_status = ?"); params.push(status); }
  if (search) {
    clauses.push(
      "(LOWER(s.student_id) LIKE ? OR LOWER(s.first_name) LIKE ? OR LOWER(s.last_name) LIKE ? OR LOWER(s.email) LIKE ? OR LOWER(COALESCE(s.bound_email,'')) LIKE ?)"
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const sql = `
    SELECT
      s.*,
      r.submitted_at,
      r.updated_at AS record_updated_at,
      r.teacher_comment,
      r.reviewed_by,
      COALESCE(r.star_rating, 0) AS star_rating,
      cert.cert_number,
      cert.verify_code,
      (SELECT COUNT(*) FROM media_files m WHERE m.student_id = s.student_id AND m.media_type = 'photo') AS photo_count,
      (SELECT COUNT(*) FROM media_files m WHERE m.student_id = s.student_id AND m.media_type = 'video') AS video_file_count,
      COALESCE(r.video_links_json, '[]') AS video_links_json
    FROM students s
    LEFT JOIN activity_records r ON r.student_id = s.student_id
    LEFT JOIN certificates cert ON cert.student_id = s.student_id
    ${whereSql}
    ORDER BY s.grade ASC, s.room ASC, s.student_id ASC
  `;
  const { results } = await c.env.DB.prepare(sql).bind(...params).all<
    StudentRow & {
      submitted_at: string | null;
      record_updated_at: string | null;
      teacher_comment: string | null;
      reviewed_by: string | null;
      star_rating: number;
      cert_number: string | null;
      verify_code: string | null;
      photo_count: number;
      video_file_count: number;
      video_links_json: string;
    }
  >();

  return c.json({
    students: results.map((row) => ({
      ...row,
      video_link_count: parseVideoLinks(row.video_links_json).length,
    })),
  });
});

adminRoutes.get("/evaluations", async (c) => {
  const search = (c.req.query("search") || "").trim().toLowerCase();
  const program = (c.req.query("program") || "").trim();
  const grade = (c.req.query("grade") || "").trim();
  const room = (c.req.query("room") || "").trim();
  const targetSchool = (c.req.query("targetSchool") || "").trim();
  const evalStatus = (c.req.query("evalStatus") || "").trim(); // all | evaluated | pending

  const clauses: string[] = [];
  const params: unknown[] = [];

  if (program && program !== "all") {
    clauses.push("s.program = ?");
    params.push(program);
  }
  if (grade && grade !== "all") {
    clauses.push("s.grade = ?");
    params.push(grade);
  }
  if (room && room !== "all") {
    clauses.push("s.room = ?");
    params.push(room);
  }
  if (targetSchool && targetSchool !== "all") {
    clauses.push("s.target_school = ?");
    params.push(targetSchool);
  }
  if (evalStatus === "evaluated") {
    clauses.push("s.has_evaluated = 1");
  } else if (evalStatus === "pending") {
    clauses.push("s.has_evaluated = 0");
  }
  if (search) {
    clauses.push(
      "(LOWER(s.student_id) LIKE ? OR LOWER(s.first_name) LIKE ? OR LOWER(s.last_name) LIKE ? OR LOWER(s.email) LIKE ? OR LOWER(COALESCE(s.bound_email,'')) LIKE ?)"
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const sql = `
    SELECT
      s.student_id,
      s.prefix,
      s.first_name,
      s.last_name,
      s.grade,
      s.room,
      s.program,
      s.target_school,
      s.submission_status,
      s.has_evaluated,
      e.q01, e.q02, e.q03, e.q04, e.q05,
      e.q06, e.q07, e.q08, e.q09, e.q10,
      e.q11, e.q12, e.q13, e.q14, e.q15,
      e.avg_score,
      e.top_learning,
      e.improvement_suggestion,
      e.submitted_at AS eval_submitted_at
    FROM students s
    LEFT JOIN evaluations e ON e.student_id = s.student_id
    ${whereSql}
    ORDER BY s.grade ASC, s.room ASC, s.student_id ASC
  `;

  const [rowsRes, roomsRes] = await Promise.all([
    c.env.DB.prepare(sql).bind(...params).all(),
    c.env.DB.prepare("SELECT DISTINCT room FROM students ORDER BY room ASC").all<{ room: string }>(),
  ]);

  const rows = rowsRes.results as Array<{ has_evaluated: number }>;
  const evaluated = rows.filter((r) => r.has_evaluated === 1).length;

  return c.json({
    students: rowsRes.results,
    availableRooms: roomsRes.results.map((r) => r.room),
    counts: {
      total: rows.length,
      evaluated,
      pending: rows.length - evaluated,
    },
  });
});

adminRoutes.post("/students", async (c) => {
  const parsed = studentUpsertSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "ข้อมูลนักเรียนไม่ถูกต้อง", details: parsed.error.issues.map((i) => i.message) }, 400);
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  await c.env.DB.prepare(`
    INSERT INTO students (student_id, prefix, first_name, last_name, grade, room, program, target_school, activity_role, email, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(student_id) DO UPDATE SET
      prefix = excluded.prefix,
      first_name = excluded.first_name,
      last_name = excluded.last_name,
      grade = excluded.grade,
      room = excluded.room,
      program = excluded.program,
      target_school = excluded.target_school,
      activity_role = excluded.activity_role,
      email = excluded.email,
      updated_at = excluded.updated_at
  `)
    .bind(
      d.student_id,
      d.prefix,
      d.first_name,
      d.last_name,
      d.grade,
      d.room,
      d.program,
      d.target_school,
      d.activity_role,
      normalizeEmail(d.email),
      now,
      now
    )
    .run();

  const saved = await c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?")
    .bind(d.student_id)
    .first<StudentRow>();
  return c.json({ student: saved }, 201);
});

adminRoutes.put("/students/:id", async (c) => {
  const id = c.req.param("id");
  const parsed = studentUpsertSchema.partial().safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

  const existing = await c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?")
    .bind(id)
    .first<StudentRow>();
  if (!existing) return c.json({ error: "ไม่พบข้อมูลนักเรียน" }, 404);

  const d = parsed.data;
  const now = new Date().toISOString();
  await c.env.DB.prepare(`
    UPDATE students SET
      prefix = ?, first_name = ?, last_name = ?, grade = ?, room = ?,
      program = ?, target_school = ?, activity_role = ?, email = ?, updated_at = ?
    WHERE student_id = ?
  `)
    .bind(
      d.prefix ?? existing.prefix,
      d.first_name ?? existing.first_name,
      d.last_name ?? existing.last_name,
      d.grade ?? existing.grade,
      d.room ?? existing.room,
      d.program ?? existing.program,
      d.target_school ?? existing.target_school,
      d.activity_role ?? existing.activity_role,
      d.email !== undefined ? normalizeEmail(d.email) : existing.email,
      now,
      id
    )
    .run();

  const saved = await c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?")
    .bind(id)
    .first<StudentRow>();
  return c.json({ student: saved });
});

adminRoutes.post("/students/:id/reset-bind", async (c) => {
  const id = c.req.param("id");
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    "UPDATE students SET bound_google_sub = NULL, bound_email = NULL, updated_at = ? WHERE student_id = ?"
  )
    .bind(now, id)
    .run();
  return c.json({ reset: true });
});

adminRoutes.delete("/students/:id", async (c) => {
  const id = c.req.param("id");
  // Delete student's R2 media objects first to avoid orphan files
  const mediaRes = await c.env.DB.prepare("SELECT r2_key FROM media_files WHERE student_id = ?")
    .bind(id)
    .all<{ r2_key: string }>();
  for (const m of mediaRes.results) {
    await c.env.FILES_BUCKET.delete(m.r2_key).catch(() => {});
  }
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM media_files WHERE student_id = ?").bind(id),
    c.env.DB.prepare("DELETE FROM evaluations WHERE student_id = ?").bind(id),
    c.env.DB.prepare("DELETE FROM activity_records WHERE student_id = ?").bind(id),
    c.env.DB.prepare("DELETE FROM students WHERE student_id = ?").bind(id),
  ]);
  return c.json({ deleted: true });
});

adminRoutes.post("/students/import", async (c) => {
  const parsed = importSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "ข้อมูลนำเข้าไม่ถูกต้อง", details: parsed.error.issues.slice(0, 5).map((i) => i.message) }, 400);
  }
  const now = new Date().toISOString();
  const rows = parsed.data.rows;
  const chunkSize = 50;
  let importedCount = 0;

  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const stmts = chunk.map((d) =>
      c.env.DB.prepare(`
        INSERT INTO students (student_id, prefix, first_name, last_name, grade, room, program, target_school, activity_role, email, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(student_id) DO UPDATE SET
          prefix = excluded.prefix,
          first_name = excluded.first_name,
          last_name = excluded.last_name,
          grade = excluded.grade,
          room = excluded.room,
          program = excluded.program,
          target_school = excluded.target_school,
          activity_role = CASE WHEN excluded.activity_role != '' THEN excluded.activity_role ELSE students.activity_role END,
          email = CASE WHEN excluded.email != '' THEN excluded.email ELSE students.email END,
          updated_at = excluded.updated_at
      `).bind(
        d.student_id,
        d.prefix,
        d.first_name,
        d.last_name,
        d.grade,
        d.room,
        d.program,
        d.target_school,
        d.activity_role,
        normalizeEmail(d.email),
        now,
        now
      )
    );
    await c.env.DB.batch(stmts);
    importedCount += chunk.length;
  }

  return c.json({ importedCount });
});

adminRoutes.get("/records/:studentId", async (c) => {
  const studentId = c.req.param("studentId");
  const [student, record, mediaRes, evaluation] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?").bind(studentId).first<StudentRow>(),
    c.env.DB.prepare("SELECT * FROM activity_records WHERE student_id = ?").bind(studentId).first<ActivityRecordRow>(),
    c.env.DB.prepare(
      "SELECT * FROM media_files WHERE student_id = ? ORDER BY media_type ASC, sort_order ASC, created_at ASC"
    )
      .bind(studentId)
      .all<MediaFileRow>(),
    c.env.DB.prepare("SELECT * FROM evaluations WHERE student_id = ?").bind(studentId).first(),
  ]);
  if (!student) return c.json({ error: "ไม่พบข้อมูลนักเรียน" }, 404);

  return c.json({
    student,
    record: record ? { ...record, video_links: parseVideoLinks(record.video_links_json) } : null,
    media: mediaRes.results.map((m) => ({ ...m, url: `/api/media/${m.id}` })),
    evaluation,
  });
});

adminRoutes.post("/records/:studentId/review", async (c) => {
  const studentId = c.req.param("studentId");
  const session = c.get("session")!;
  const parsed = reviewSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

  const [student, rec, evaluation, settings] = await Promise.all([
    c.env.DB.prepare("SELECT student_id, has_evaluated FROM students WHERE student_id = ?")
      .bind(studentId)
      .first<{ student_id: string; has_evaluated: number }>(),
    c.env.DB.prepare("SELECT student_id FROM activity_records WHERE student_id = ?")
      .bind(studentId)
      .first<{ student_id: string }>(),
    c.env.DB.prepare("SELECT student_id FROM evaluations WHERE student_id = ?")
      .bind(studentId)
      .first<{ student_id: string }>(),
    c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>(),
  ]);

  if (!student) return c.json({ error: "ไม่พบข้อมูลนักเรียน" }, 404);
  if (!rec) return c.json({ error: "นักเรียนคนนี้ยังไม่ได้เริ่มบันทึกข้อมูล" }, 400);

  if (parsed.data.status === "draft" && !parsed.data.teacherComment.trim()) {
    return c.json({ error: "กรุณาระบุข้อเสนอแนะหรือจุดที่ต้องปรับปรุงก่อนส่งกลับให้นักเรียนแก้ไข" }, 400);
  }

  const now = new Date().toISOString();
  const nextStars = parsed.data.status === "reviewed" ? (parsed.data.starRating ?? 5) : 0;

  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE activity_records SET status = ?, star_rating = ?, teacher_comment = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE student_id = ?"
    ).bind(parsed.data.status, nextStars, parsed.data.teacherComment, session.email, now, now, studentId),
    c.env.DB.prepare("UPDATE students SET submission_status = ?, updated_at = ? WHERE student_id = ?").bind(
      parsed.data.status,
      now,
      studentId
    ),
  ]);

  const hasEvaluated = student.has_evaluated === 1 && Boolean(evaluation);
  let certificate = null;
  if (parsed.data.status === "reviewed" && hasEvaluated) {
    certificate = await ensureStudentCertificate(c.env.DB, studentId, settings);
  }

  return c.json({
    ok: true,
    status: parsed.data.status,
    starRating: nextStars,
    reviewedBy: session.email,
    reviewedAt: now,
    certificate,
    waitingEvaluation: parsed.data.status === "reviewed" && !hasEvaluated,
  });
});

adminRoutes.get("/booklet", async (c) => {
  const program = (c.req.query("program") || "").trim();
  const grade = (c.req.query("grade") || "").trim();
  const room = (c.req.query("room") || "").trim();
  const targetSchool = (c.req.query("targetSchool") || "").trim();
  const status = (c.req.query("status") || "").trim();
  const includeEmpty = c.req.query("includeEmpty") === "true";

  const clauses: string[] = [];
  const params: unknown[] = [];

  if (program && program !== "all") { clauses.push("program = ?"); params.push(program); }
  if (grade && grade !== "all") { clauses.push("grade = ?"); params.push(grade); }
  if (room && room !== "all") { clauses.push("room = ?"); params.push(room); }
  if (targetSchool && targetSchool !== "all") { clauses.push("target_school = ?"); params.push(targetSchool); }
  if (status && status !== "all") {
    clauses.push("submission_status = ?");
    params.push(status);
  } else if (!includeEmpty) {
    clauses.push("submission_status != 'not_started'");
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const studentsRes = await c.env.DB.prepare(
    `SELECT * FROM students ${whereSql} ORDER BY grade ASC, room ASC, student_id ASC`
  )
    .bind(...params)
    .all<StudentRow>();

  const students = studentsRes.results;
  if (students.length === 0) {
    return c.json({ title: "เอกสารรวมเล่มผลการเข้าร่วมกิจกรรม", subtitle: "ไม่พบข้อมูลตามเงื่อนไขที่เลือก", entries: [] });
  }

  const ids = students.map((s) => s.student_id);
  const recordById = new Map<string, ActivityRecordRow>();
  const mediaById = new Map<string, Array<MediaFileRow & { url: string }>>();

  // Chunk IN queries for large booklets (D1 bound parameter limit safety)
  for (let i = 0; i < ids.length; i += 80) {
    const chunk = ids.slice(i, i + 80);
    const ph = chunk.map(() => "?").join(",");
    const [rRes, mRes] = await Promise.all([
      c.env.DB.prepare(`SELECT * FROM activity_records WHERE student_id IN (${ph})`).bind(...chunk).all<ActivityRecordRow>(),
      c.env.DB.prepare(
        `SELECT * FROM media_files WHERE student_id IN (${ph}) ORDER BY media_type ASC, sort_order ASC, created_at ASC`
      )
        .bind(...chunk)
        .all<MediaFileRow>(),
    ]);
    for (const r of rRes.results) recordById.set(r.student_id, r);
    for (const m of mRes.results) {
      if (!m.student_id) continue;
      const list = mediaById.get(m.student_id) || [];
      list.push({ ...m, url: `/api/media/${m.id}` });
      mediaById.set(m.student_id, list);
    }
  }

  const labelParts: string[] = [];
  if (program && program !== "all") labelParts.push(`แผน ${program}`);
  if (grade && grade !== "all") labelParts.push(grade);
  if (room && room !== "all") labelParts.push(`ห้อง ${room}`);
  if (targetSchool && targetSchool !== "all") labelParts.push(targetSchool);

  return c.json({
    title: `เอกสารรวมเล่มผลการเข้าร่วมกิจกรรม SBY Smart Camp 2026`,
    subtitle: `${labelParts.length ? labelParts.join(" | ") : "ทั้งหมดในโครงการ"} — รวม ${students.length} คน`,
    entries: students.map((student) => {
      const rec = recordById.get(student.student_id);
      return {
        student,
        record: rec ? { ...rec, video_links: parseVideoLinks(rec.video_links_json) } : null,
        media: mediaById.get(student.student_id) || [],
      };
    }),
  });
});

adminRoutes.get("/students/:studentId/certificate", async (c) => {
  const studentId = c.req.param("studentId");
  const [student, record, evaluation, settings] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?").bind(studentId).first<StudentRow>(),
    c.env.DB.prepare("SELECT star_rating, teacher_comment, reviewed_by FROM activity_records WHERE student_id = ?")
      .bind(studentId)
      .first<{ star_rating: number; teacher_comment: string; reviewed_by: string | null }>(),
    c.env.DB.prepare("SELECT student_id FROM evaluations WHERE student_id = ?")
      .bind(studentId)
      .first<{ student_id: string }>(),
    c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>(),
  ]);

  if (!student) return c.json({ error: "ไม่พบข้อมูลนักเรียน" }, 404);

  const hasEvaluated = student.has_evaluated === 1 && Boolean(evaluation);
  if (!isCertificateEligible(student.submission_status, hasEvaluated)) {
    return c.json(
      {
        error:
          "นักเรียนคนนี้ต้องได้รับการตรวจสอบอนุมัติผ่าน (ตรวจแล้ว) และทำแบบประเมินโครงการครบก่อน จึงจะออกเกียรติบัตรได้",
      },
      400
    );
  }

  const certSettings = resolveCertSettings(settings);
  const certificate = await ensureStudentCertificate(c.env.DB, studentId, settings);

  return c.json({
    eligible: true,
    hasSubmittedRecord: true,
    hasEvaluated: true,
    isApproved: true,
    starRating: record?.star_rating ?? 0,
    teacherComment: record?.teacher_comment || "",
    reviewedBy: record?.reviewed_by || null,
    certificateEnabled: certSettings.is_certificate_enabled,
    student,
    certificate,
    settings: certSettings,
  });
});

adminRoutes.get("/storage", async (c) => {
  const [settings, byType] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>(),
    c.env.DB.prepare(
      "SELECT media_type, COUNT(*) AS file_count, COALESCE(SUM(size_bytes), 0) AS bytes FROM media_files GROUP BY media_type"
    ).all<{ media_type: string; file_count: number; bytes: number }>(),
  ]);

  let photoBytes = 0, videoBytes = 0, documentBytes = 0, fileCount = 0;
  for (const row of byType.results) {
    fileCount += row.file_count;
    if (row.media_type === "photo") photoBytes = row.bytes;
    else if (row.media_type === "video") videoBytes = row.bytes;
    else if (row.media_type === "document") documentBytes = row.bytes;
  }
  const totalBytes = photoBytes + videoBytes + documentBytes;
  return c.json({
    totalBytes,
    photoBytes,
    videoBytes,
    documentBytes,
    fileCount,
    softLimitBytes: settings?.r2_soft_limit_bytes ?? 8589934592,
    freeTierLimitBytes: R2_FREE_TIER_LIMIT_BYTES,
    settings,
  });
});

adminRoutes.put("/settings", async (c) => {
  const parsed = settingsSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "ค่าตั้งค่าไม่ถูกต้อง" }, 400);
  const existing = await c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>();
  if (!existing) return c.json({ error: "ไม่พบข้อมูลการตั้งค่าโครงการ" }, 404);
  const d = parsed.data;
  const now = new Date().toISOString();

  await c.env.DB.prepare(`
    UPDATE project_settings SET
      is_submission_open = ?,
      is_video_upload_enabled = ?,
      google_client_id = ?,
      r2_soft_limit_bytes = ?,
      max_photos_per_student = ?,
      max_video_bytes_per_student = ?,
      is_certificate_enabled = ?,
      cert_prefix = ?,
      cert_year = ?,
      cert_start_number = ?,
      cert_issue_date = ?,
      cert_signer_name = ?,
      cert_signer_title = ?,
      updated_at = ?
    WHERE id = 1
  `)
    .bind(
      d.is_submission_open !== undefined ? (d.is_submission_open ? 1 : 0) : existing.is_submission_open,
      d.is_video_upload_enabled !== undefined ? (d.is_video_upload_enabled ? 1 : 0) : existing.is_video_upload_enabled,
      d.google_client_id !== undefined ? d.google_client_id : existing.google_client_id,
      d.r2_soft_limit_bytes ?? existing.r2_soft_limit_bytes,
      d.max_photos_per_student ?? existing.max_photos_per_student,
      d.max_video_bytes_per_student ?? existing.max_video_bytes_per_student,
      d.is_certificate_enabled !== undefined ? (d.is_certificate_enabled ? 1 : 0) : (existing.is_certificate_enabled ?? 1),
      d.cert_prefix ?? existing.cert_prefix ?? DEFAULT_CERT_SETTINGS.cert_prefix,
      d.cert_year ?? existing.cert_year ?? DEFAULT_CERT_SETTINGS.cert_year,
      d.cert_start_number !== undefined
        ? normalizeStartNumber(d.cert_start_number)
        : normalizeStartNumber(existing.cert_start_number ?? DEFAULT_CERT_SETTINGS.cert_start_number),
      d.cert_issue_date ?? existing.cert_issue_date ?? DEFAULT_CERT_SETTINGS.cert_issue_date,
      d.cert_signer_name ?? existing.cert_signer_name ?? DEFAULT_CERT_SETTINGS.cert_signer_name,
      d.cert_signer_title ?? existing.cert_signer_title ?? DEFAULT_CERT_SETTINGS.cert_signer_title,
      now
    )
    .run();

  const updated = await c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>();
  return c.json({ settings: updated });
});

adminRoutes.post("/certificates/resequence", async (c) => {
  const [settings, adminsRes, existingTeacherCertsRes, existingStudentCertsRes] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>(),
    c.env.DB.prepare("SELECT LOWER(email) AS email FROM admins ORDER BY role DESC, created_at ASC").all<{
      email: string;
    }>(),
    c.env.DB.prepare("SELECT LOWER(email) AS email, issued_at FROM teacher_certificates").all<{
      email: string;
      issued_at: string;
    }>(),
    c.env.DB.prepare("SELECT student_id, issued_at FROM certificates ORDER BY cert_seq ASC, issued_at ASC").all<{
      student_id: string;
      issued_at: string;
    }>(),
  ]);

  const cfg = resolveCertSettings(settings);
  const start = cfg.cert_start_number;
  const now = new Date().toISOString();
  const prevTeacherIssued = new Map(existingTeacherCertsRes.results.map((r) => [r.email, r.issued_at]));

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare("DELETE FROM teacher_certificates"),
    c.env.DB.prepare("DELETE FROM certificates"),
  ];

  const admins = adminsRes.results;
  for (let i = 0; i < admins.length; i++) {
    const seq = start + i;
    const certNumber = formatTeacherCertificateNumber(cfg.cert_prefix, seq, cfg.cert_year);
    const verifyCode = buildTeacherVerifyCode(seq, cfg.cert_year);
    const issuedAt = prevTeacherIssued.get(admins[i].email) || now;
    statements.push(
      c.env.DB.prepare(
        "INSERT INTO teacher_certificates (email, cert_seq, cert_number, verify_code, issued_at) VALUES (?, ?, ?, ?, ?)"
      ).bind(admins[i].email, seq, certNumber, verifyCode, issuedAt)
    );
  }

  const studentStartSeq = start + admins.length;
  const students = existingStudentCertsRes.results;
  for (let i = 0; i < students.length; i++) {
    const seq = studentStartSeq + i;
    const certNumber = formatCertificateNumber(cfg.cert_prefix, seq, cfg.cert_year);
    const verifyCode = buildVerifyCode(seq, cfg.cert_year);
    statements.push(
      c.env.DB.prepare(
        "INSERT INTO certificates (student_id, cert_seq, cert_number, verify_code, issued_at) VALUES (?, ?, ?, ?, ?)"
      ).bind(students[i].student_id, seq, certNumber, verifyCode, students[i].issued_at || now)
    );
  }

  await c.env.DB.batch(statements);

  return c.json({
    ok: true,
    startNumber: start,
    teacherCount: admins.length,
    studentCount: students.length,
    teacherFirstNumber: admins.length ? formatCertificateNumber(cfg.cert_prefix, start, cfg.cert_year) : null,
    teacherLastNumber: admins.length
      ? formatCertificateNumber(cfg.cert_prefix, start + admins.length - 1, cfg.cert_year)
      : null,
    nextStudentNumber: formatCertificateNumber(cfg.cert_prefix, studentStartSeq, cfg.cert_year),
  });
});

adminRoutes.get("/documents", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM project_documents ORDER BY sort_order ASC, created_at ASC"
  ).all<ProjectDocumentRow>();
  return c.json({ documents: results });
});

adminRoutes.post("/documents", async (c) => {
  const parsed = documentCreateSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "ข้อมูลเอกสารไม่ถูกต้อง" }, 400);
  const d = parsed.data;
  const id = `doc-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const maxOrder = await c.env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM project_documents").first<{
    m: number;
  }>();

  await c.env.DB.prepare(`
    INSERT INTO project_documents (id, title, category, description, file_url, download_name, r2_key, file_type, size_bytes, sort_order, is_visible, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
    .bind(
      id,
      d.title,
      d.category,
      d.description,
      d.file_url,
      d.download_name || d.title,
      d.r2_key || null,
      d.file_type,
      d.size_bytes,
      (maxOrder?.m ?? 0) + 1,
      d.is_visible ? 1 : 0,
      now
    )
    .run();

  const saved = await c.env.DB.prepare("SELECT * FROM project_documents WHERE id = ?")
    .bind(id)
    .first<ProjectDocumentRow>();
  return c.json({ document: saved }, 201);
});

adminRoutes.put("/documents/:id", async (c) => {
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare("SELECT * FROM project_documents WHERE id = ?")
    .bind(id)
    .first<ProjectDocumentRow>();
  if (!existing) return c.json({ error: "ไม่พบเอกสาร" }, 404);
  const body = (await c.req.json().catch(() => ({}))) as Partial<{
    title: string;
    category: string;
    description: string;
    is_visible: boolean;
  }>;

  await c.env.DB.prepare(
    "UPDATE project_documents SET title = ?, category = ?, description = ?, is_visible = ? WHERE id = ?"
  )
    .bind(
      body.title?.trim() || existing.title,
      body.category?.trim() || existing.category,
      body.description !== undefined ? body.description.trim() : existing.description,
      body.is_visible !== undefined ? (body.is_visible ? 1 : 0) : existing.is_visible,
      id
    )
    .run();

  const updated = await c.env.DB.prepare("SELECT * FROM project_documents WHERE id = ?")
    .bind(id)
    .first<ProjectDocumentRow>();
  return c.json({ document: updated });
});

adminRoutes.delete("/documents/:id", async (c) => {
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare("SELECT * FROM project_documents WHERE id = ?")
    .bind(id)
    .first<ProjectDocumentRow>();
  if (!existing) return c.json({ error: "ไม่พบเอกสาร" }, 404);
  if (existing.r2_key) {
    await c.env.FILES_BUCKET.delete(existing.r2_key).catch(() => {});
    await c.env.DB.prepare("DELETE FROM media_files WHERE r2_key = ?").bind(existing.r2_key).run();
  }
  await c.env.DB.prepare("DELETE FROM project_documents WHERE id = ?").bind(id).run();
  return c.json({ deleted: true });
});

adminRoutes.get("/admins", async (c) => {
  const { results } = await c.env.DB.prepare(`
    SELECT a.*, tc.cert_number, tc.verify_code
    FROM admins a
    LEFT JOIN teacher_certificates tc ON LOWER(tc.email) = LOWER(a.email)
    ORDER BY a.role DESC, a.created_at ASC
  `).all();
  return c.json({
    admins: results,
    bootstrapEmails: parseAdminEmailList(c.env.BOOTSTRAP_ADMIN_EMAILS),
  });
});

adminRoutes.get("/admins/:email/certificate", async (c) => {
  const target = normalizeEmail(decodeURIComponent(c.req.param("email")));
  const [adminRow, settings] = await Promise.all([
    c.env.DB.prepare("SELECT email, display_name, role FROM admins WHERE LOWER(email) = ?")
      .bind(target)
      .first<{ email: string; display_name: string; role: "superadmin" | "admin" }>(),
    c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>(),
  ]);
  if (!adminRow) {
    return c.json({ error: "ไม่พบรายชื่อครูในระบบผู้ดูแล" }, 404);
  }
  const certSettings = resolveCertSettings(settings);
  const certificate = await ensureTeacherCertificate(c.env.DB, adminRow.email, settings);
  return c.json({
    teacher: adminRow,
    certificate,
    settings: certSettings,
  });
});

adminRoutes.get("/admins-certificates", async (c) => {
  const [adminsRes, settings] = await Promise.all([
    c.env.DB.prepare("SELECT email, display_name, role FROM admins ORDER BY role DESC, created_at ASC").all<{
      email: string;
      display_name: string;
      role: "superadmin" | "admin";
    }>(),
    c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>(),
  ]);
  const certSettings = resolveCertSettings(settings);
  const items = [];
  for (const teacher of adminsRes.results) {
    const certificate = await ensureTeacherCertificate(c.env.DB, teacher.email, settings);
    items.push({ teacher, certificate });
  }
  return c.json({ items, settings: certSettings });
});

adminRoutes.post("/admins", requireSuperAdmin, async (c) => {
  const session = c.get("session")!;
  const parsed = addAdminSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "กรุณาระบุอีเมลที่ถูกต้อง" }, 400);
  const normEmail = normalizeEmail(parsed.data.email);
  const now = new Date().toISOString();
  await c.env.DB.prepare(`
    INSERT INTO admins (email, display_name, role, added_by, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      display_name = excluded.display_name,
      role = excluded.role
  `)
    .bind(normEmail, parsed.data.display_name, parsed.data.role, session.email, now)
    .run();

  // Immediately issue certificate number for the newly added teacher
  const settings = await c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>();
  const certificate = await ensureTeacherCertificate(c.env.DB, normEmail, settings);

  return c.json({ added: true, email: normEmail, certificate });
});

adminRoutes.delete("/admins/:email", requireSuperAdmin, async (c) => {
  const target = normalizeEmail(decodeURIComponent(c.req.param("email")));
  const bootstrap = new Set(parseAdminEmailList(c.env.BOOTSTRAP_ADMIN_EMAILS));
  if (bootstrap.has(target)) {
    return c.json({ error: "ไม่สามารถลบผู้ดูแลระบบหลัก (Bootstrap Super Admin) ได้" }, 400);
  }
  await c.env.DB.prepare("DELETE FROM admins WHERE LOWER(email) = ?").bind(target).run();
  return c.json({ deleted: true });
});
