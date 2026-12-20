import { Hono } from "hono";
import { z } from "zod";
import { detectVideoPlatform, isSafeHttpUrl, normalizeEmail, type VideoLinkItem } from "../../shared/authRules";
import {
  buildTeacherVerifyCode,
  buildVerifyCode,
  computeNextStudentCertSeq,
  computeTeacherPreferredSeq,
  DEFAULT_CERT_SETTINGS,
  formatCertificateNumber,
  formatTeacherCertificateNumber,
  isCertificateEligible,
  isRecordCompletedForCert,
  isRecordSubmittedForReview,
  normalizeStartNumber,
} from "../../shared/certificate";
import { requireAuth } from "../auth";
import type {
  ActivityRecordRow,
  AppEnv,
  CertificateRow,
  MediaFileRow,
  ProjectSettingsRow,
  StudentRow,
  TeacherCertificateRow,
} from "../types";

export function resolveCertSettings(settings: ProjectSettingsRow | null) {
  return {
    title: settings?.title || "SBY Smart Camp 2026",
    subtitle: settings?.subtitle || "ปันสุข สนุกคิด พิชิตการเรียนรู้",
    event_date: settings?.event_date || "วันศุกร์ที่ 11 ธันวาคม พ.ศ. 2569",
    is_certificate_enabled: (settings?.is_certificate_enabled ?? 1) === 1,
    cert_prefix: settings?.cert_prefix || DEFAULT_CERT_SETTINGS.cert_prefix,
    cert_year: settings?.cert_year || DEFAULT_CERT_SETTINGS.cert_year,
    cert_start_number: normalizeStartNumber(settings?.cert_start_number ?? DEFAULT_CERT_SETTINGS.cert_start_number),
    cert_issue_date: settings?.cert_issue_date || DEFAULT_CERT_SETTINGS.cert_issue_date,
    cert_signer_name: settings?.cert_signer_name || DEFAULT_CERT_SETTINGS.cert_signer_name,
    cert_signer_title: settings?.cert_signer_title || DEFAULT_CERT_SETTINGS.cert_signer_title,
  };
}

export async function ensureStudentCertificate(
  db: D1Database,
  studentId: string,
  settings: ProjectSettingsRow | null
): Promise<CertificateRow> {
  const existing = await db
    .prepare("SELECT * FROM certificates WHERE student_id = ?")
    .bind(studentId)
    .first<CertificateRow>();
  if (existing) return existing;

  const cfg = resolveCertSettings(settings);
  const now = new Date().toISOString();

  for (let attempt = 0; attempt < 5; attempt++) {
    const [adminCountRow, maxTeacherRow, maxStudentRow] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS cnt FROM admins").first<{ cnt: number }>(),
      db.prepare("SELECT COALESCE(MAX(cert_seq), 0) AS max_seq FROM teacher_certificates").first<{ max_seq: number }>(),
      db.prepare("SELECT COALESCE(MAX(cert_seq), 0) AS max_seq FROM certificates").first<{ max_seq: number }>(),
    ]);
    const nextSeq = computeNextStudentCertSeq(
      adminCountRow?.cnt ?? 0,
      maxTeacherRow?.max_seq ?? 0,
      maxStudentRow?.max_seq ?? 0,
      cfg.cert_start_number
    );
    const certNumber = formatCertificateNumber(cfg.cert_prefix, nextSeq, cfg.cert_year);
    const verifyCode = buildVerifyCode(nextSeq, cfg.cert_year);

    try {
      await db
        .prepare(
          `INSERT INTO certificates (student_id, cert_seq, cert_number, verify_code, issued_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .bind(studentId, nextSeq, certNumber, verifyCode, now)
        .run();
      const created = await db
        .prepare("SELECT * FROM certificates WHERE student_id = ?")
        .bind(studentId)
        .first<CertificateRow>();
      if (created) return created;
    } catch {
      const raced = await db
        .prepare("SELECT * FROM certificates WHERE student_id = ?")
        .bind(studentId)
        .first<CertificateRow>();
      if (raced) return raced;
    }
  }
  throw new Error("ไม่สามารถออกเลขที่เกียรติบัตรได้ กรุณาลองใหม่อีกครั้ง");
}

export async function ensureTeacherCertificate(
  db: D1Database,
  email: string,
  settings: ProjectSettingsRow | null
): Promise<TeacherCertificateRow> {
  const normEmail = normalizeEmail(email);
  const existing = await db
    .prepare("SELECT * FROM teacher_certificates WHERE LOWER(email) = ?")
    .bind(normEmail)
    .first<TeacherCertificateRow>();
  if (existing) return existing;

  const cfg = resolveCertSettings(settings);
  const now = new Date().toISOString();

  // Preferred sequence matches the teacher's exact position starting from cert_start_number
  const adminsRes = await db
    .prepare("SELECT LOWER(email) AS email FROM admins ORDER BY role DESC, created_at ASC")
    .all<{ email: string }>();
  const rosterIndex = adminsRes.results.findIndex((a) => a.email === normEmail);
  const preferredSeq = rosterIndex >= 0 ? computeTeacherPreferredSeq(rosterIndex, cfg.cert_start_number) : null;

  for (let attempt = 0; attempt < 5; attempt++) {
    let nextSeq: number;
    if (attempt === 0 && preferredSeq !== null) {
      const [usedTeacher, usedStudent] = await Promise.all([
        db.prepare("SELECT 1 AS ok FROM teacher_certificates WHERE cert_seq = ?").bind(preferredSeq).first(),
        db.prepare("SELECT 1 AS ok FROM certificates WHERE cert_seq = ?").bind(preferredSeq).first(),
      ]);
      if (!usedTeacher && !usedStudent) {
        nextSeq = preferredSeq;
      } else {
        const [maxTeacherRow, maxStudentRow] = await Promise.all([
          db.prepare("SELECT COALESCE(MAX(cert_seq), 0) AS max_seq FROM teacher_certificates").first<{ max_seq: number }>(),
          db.prepare("SELECT COALESCE(MAX(cert_seq), 0) AS max_seq FROM certificates").first<{ max_seq: number }>(),
        ]);
        nextSeq = Math.max(cfg.cert_start_number - 1, maxTeacherRow?.max_seq ?? 0, maxStudentRow?.max_seq ?? 0) + 1;
      }
    } else {
      const [maxTeacherRow, maxStudentRow] = await Promise.all([
        db.prepare("SELECT COALESCE(MAX(cert_seq), 0) AS max_seq FROM teacher_certificates").first<{ max_seq: number }>(),
        db.prepare("SELECT COALESCE(MAX(cert_seq), 0) AS max_seq FROM certificates").first<{ max_seq: number }>(),
      ]);
      nextSeq = Math.max(cfg.cert_start_number - 1, maxTeacherRow?.max_seq ?? 0, maxStudentRow?.max_seq ?? 0) + 1;
    }

    const certNumber = formatTeacherCertificateNumber(cfg.cert_prefix, nextSeq, cfg.cert_year);
    const verifyCode = buildTeacherVerifyCode(nextSeq, cfg.cert_year);

    try {
      await db
        .prepare(
          `INSERT INTO teacher_certificates (email, cert_seq, cert_number, verify_code, issued_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .bind(normEmail, nextSeq, certNumber, verifyCode, now)
        .run();
      const created = await db
        .prepare("SELECT * FROM teacher_certificates WHERE LOWER(email) = ?")
        .bind(normEmail)
        .first<TeacherCertificateRow>();
      if (created) return created;
    } catch {
      const raced = await db
        .prepare("SELECT * FROM teacher_certificates WHERE LOWER(email) = ?")
        .bind(normEmail)
        .first<TeacherCertificateRow>();
      if (raced) return raced;
    }
  }
  throw new Error("ไม่สามารถออกเลขที่เกียรติบัตรครูได้ กรุณาลองใหม่อีกครั้ง");
}

export const studentRoutes = new Hono<AppEnv>();

studentRoutes.use("*", requireAuth);

const bindSchema = z.object({
  studentId: z.string().trim().min(1).max(40),
});

const videoLinkSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(200),
  url: z.string().trim().min(1).max(1000).refine(isSafeHttpUrl, "ลิงก์วิดีโอต้องขึ้นต้นด้วย https:// หรือ http://"),
});

const recordSchema = z.object({
  targetSchool: z.string().trim().min(1).max(200),
  activityRole: z.string().trim().min(1).max(200),
  planningText: z.string().max(10000).default(""),
  preparationText: z.string().max(10000).default(""),
  executionText: z.string().max(10000).default(""),
  learningReflection: z.string().max(10000).default(""),
  obstaclesSolutions: z.string().max(10000).default(""),
  impressionText: z.string().max(10000).default(""),
  suggestionsText: z.string().max(10000).default(""),
  videoLinks: z.array(videoLinkSchema).max(10).default([]),
  status: z.enum(["draft", "submitted"]).default("draft"),
});

const evalScore = z.number().int().min(1).max(5);
const evaluationSchema = z.object({
  q01: evalScore, q02: evalScore, q03: evalScore, q04: evalScore, q05: evalScore,
  q06: evalScore, q07: evalScore, q08: evalScore, q09: evalScore, q10: evalScore,
  q11: evalScore, q12: evalScore, q13: evalScore, q14: evalScore, q15: evalScore,
  topLearning: z.string().max(5000).default(""),
  improvementSuggestion: z.string().max(5000).default(""),
});

function parseVideoLinks(jsonStr: string | undefined): VideoLinkItem[] {
  if (!jsonStr) return [];
  try {
    const arr = JSON.parse(jsonStr);
    if (!Array.isArray(arr)) return [];
    return arr.filter((x) => x && typeof x.url === "string");
  } catch {
    return [];
  }
}

studentRoutes.get("/unbound-roster", async (c) => {
  const search = (c.req.query("search") || "").trim().toLowerCase();
  const program = (c.req.query("program") || "").trim();
  const grade = (c.req.query("grade") || "").trim();

  const clauses: string[] = ["(bound_google_sub IS NULL OR bound_google_sub = '')"];
  const params: unknown[] = [];

  if (program && program !== "all") {
    clauses.push("program = ?");
    params.push(program);
  }
  if (grade && grade !== "all") {
    clauses.push("grade = ?");
    params.push(grade);
  }
  if (search) {
    clauses.push("(LOWER(student_id) LIKE ? OR LOWER(first_name) LIKE ? OR LOWER(last_name) LIKE ?)");
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  const sql = `SELECT student_id, prefix, first_name, last_name, grade, room, program, target_school, activity_role
               FROM students WHERE ${clauses.join(" AND ")}
               ORDER BY grade, room, student_id LIMIT 100`;
  const { results } = await c.env.DB.prepare(sql).bind(...params).all();
  return c.json({ students: results });
});

studentRoutes.post("/bind", async (c) => {
  const session = c.get("session")!;
  if (c.get("studentId")) {
    return c.json({ error: "บัญชีนี้ผูกกับรหัสนักเรียนเรียบร้อยแล้ว หากต้องการแก้ไขกรุณาติดต่อครูผู้ดูแลระบบ" }, 409);
  }
  const parsed = bindSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "กรุณาระบุรหัสนักเรียนให้ถูกต้อง" }, 400);
  }

  const student = await c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?")
    .bind(parsed.data.studentId)
    .first<StudentRow>();
  if (!student) {
    return c.json({ error: "ไม่พบรหัสนักเรียนนี้ในทะเบียน กรุณาติดต่อครูผู้ดูแลระบบ" }, 404);
  }
  if (student.bound_google_sub && student.bound_google_sub !== session.sub) {
    return c.json({ error: "รหัสนักเรียนนี้ถูกผูกกับบัญชี Google อื่นแล้ว กรุณาติดต่อครูผู้ดูแลระบบ" }, 409);
  }

  const normEmail = normalizeEmail(session.email);
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE students
     SET bound_google_sub = ?, bound_email = ?, email = CASE WHEN email = '' THEN ? ELSE email END, updated_at = ?
     WHERE student_id = ?`
  )
    .bind(session.sub, normEmail, normEmail, now, student.student_id)
    .run();

  const updated = await c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?")
    .bind(student.student_id)
    .first<StudentRow>();
  return c.json({ student: updated });
});

studentRoutes.get("/me", async (c) => {
  const studentId = c.get("studentId");
  if (!studentId) {
    return c.json({ student: null, record: null, media: [], evaluation: null });
  }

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

  return c.json({
    student,
    record: record
      ? {
          ...record,
          video_links: parseVideoLinks(record.video_links_json),
        }
      : null,
    media: mediaRes.results.map((m) => ({
      ...m,
      url: `/api/media/${m.id}`,
    })),
    evaluation,
  });
});

studentRoutes.put("/record", async (c) => {
  const studentId = c.get("studentId");
  if (!studentId) {
    return c.json({ error: "กรุณายืนยันการผูกบัญชีกับรหัสนักเรียนก่อนบันทึกข้อมูล" }, 400);
  }

  const settings = await c.env.DB.prepare("SELECT is_submission_open FROM project_settings WHERE id = 1").first<
    Pick<ProjectSettingsRow, "is_submission_open">
  >();
  if (settings && settings.is_submission_open !== 1 && !c.get("isAdmin")) {
    return c.json({ error: "ขณะนี้ระบบปิดรับการแก้ไขและส่งบันทึกกิจกรรมแล้ว" }, 403);
  }

  const parsed = recordSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "ข้อมูลไม่ถูกต้อง", details: parsed.error.issues.map((i) => i.message) }, 400);
  }
  const d = parsed.data;
  const enrichedLinks: VideoLinkItem[] = d.videoLinks.map((v) => ({
    id: v.id,
    title: v.title,
    url: v.url,
    platform: detectVideoPlatform(v.url),
  }));

  if (d.status === "submitted") {
    if (!d.planningText.trim() || !d.preparationText.trim() || !d.executionText.trim() || !d.impressionText.trim()) {
      return c.json(
        { error: "กรุณากรอกข้อมูลการวางแผน การจัดเตรียม การเข้าร่วม และความประทับใจให้ครบก่อนกดยืนยันส่ง" },
        400
      );
    }
  }

  const existing = await c.env.DB.prepare("SELECT status, submitted_at FROM activity_records WHERE student_id = ?")
    .bind(studentId)
    .first<{ status: string; submitted_at: string | null }>();

  const now = new Date().toISOString();
  const nextStatus = existing?.status === "reviewed" && d.status === "submitted" ? "reviewed" : d.status;
  const submittedAt =
    nextStatus === "submitted" || nextStatus === "reviewed" ? existing?.submitted_at || now : existing?.submitted_at || null;

  await c.env.DB.batch([
    c.env.DB.prepare(`
      INSERT INTO activity_records (
        student_id, target_school, activity_role,
        planning_text, preparation_text, execution_text,
        learning_reflection, obstacles_solutions, impression_text, suggestions_text,
        video_links_json, status, submitted_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(student_id) DO UPDATE SET
        target_school = excluded.target_school,
        activity_role = excluded.activity_role,
        planning_text = excluded.planning_text,
        preparation_text = excluded.preparation_text,
        execution_text = excluded.execution_text,
        learning_reflection = excluded.learning_reflection,
        obstacles_solutions = excluded.obstacles_solutions,
        impression_text = excluded.impression_text,
        suggestions_text = excluded.suggestions_text,
        video_links_json = excluded.video_links_json,
        status = excluded.status,
        submitted_at = excluded.submitted_at,
        updated_at = excluded.updated_at
    `).bind(
      studentId,
      d.targetSchool,
      d.activityRole,
      d.planningText,
      d.preparationText,
      d.executionText,
      d.learningReflection,
      d.obstaclesSolutions,
      d.impressionText,
      d.suggestionsText,
      JSON.stringify(enrichedLinks),
      nextStatus,
      submittedAt,
      now
    ),
    c.env.DB.prepare(
      "UPDATE students SET target_school = ?, activity_role = ?, submission_status = ?, updated_at = ? WHERE student_id = ?"
    ).bind(d.targetSchool, d.activityRole, nextStatus, now, studentId),
  ]);

  const saved = await c.env.DB.prepare("SELECT * FROM activity_records WHERE student_id = ?")
    .bind(studentId)
    .first<ActivityRecordRow>();

  return c.json({
    record: saved ? { ...saved, video_links: parseVideoLinks(saved.video_links_json) } : null,
  });
});

studentRoutes.put("/evaluation", async (c) => {
  const studentId = c.get("studentId");
  if (!studentId) {
    return c.json({ error: "กรุณายืนยันการผูกบัญชีกับรหัสนักเรียนก่อนทำแบบประเมิน" }, 400);
  }

  const settings = await c.env.DB.prepare("SELECT is_submission_open FROM project_settings WHERE id = 1").first<
    Pick<ProjectSettingsRow, "is_submission_open">
  >();
  if (settings && settings.is_submission_open !== 1 && !c.get("isAdmin")) {
    return c.json({ error: "ขณะนี้ระบบปิดรับแบบประเมินโครงการแล้ว" }, 403);
  }

  const parsed = evaluationSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "กรุณาตอบคำถามประเมินครบทั้ง 15 ข้อ (คะแนน 1–5)" }, 400);
  }

  const student = await c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?")
    .bind(studentId)
    .first<StudentRow>();
  if (!student) return c.json({ error: "ไม่พบข้อมูลนักเรียน" }, 404);

  const d = parsed.data;
  const scores = [
    d.q01, d.q02, d.q03, d.q04, d.q05, d.q06, d.q07, d.q08,
    d.q09, d.q10, d.q11, d.q12, d.q13, d.q14, d.q15,
  ];
  const avgScore = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100;
  const now = new Date().toISOString();

  await c.env.DB.batch([
    c.env.DB.prepare(`
      INSERT INTO evaluations (
        student_id, program, grade, room, target_school,
        q01, q02, q03, q04, q05, q06, q07, q08, q09, q10, q11, q12, q13, q14, q15,
        avg_score, top_learning, improvement_suggestion, submitted_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(student_id) DO UPDATE SET
        program = excluded.program,
        grade = excluded.grade,
        room = excluded.room,
        target_school = excluded.target_school,
        q01 = excluded.q01, q02 = excluded.q02, q03 = excluded.q03, q04 = excluded.q04, q05 = excluded.q05,
        q06 = excluded.q06, q07 = excluded.q07, q08 = excluded.q08, q09 = excluded.q09, q10 = excluded.q10,
        q11 = excluded.q11, q12 = excluded.q12, q13 = excluded.q13, q14 = excluded.q14, q15 = excluded.q15,
        avg_score = excluded.avg_score,
        top_learning = excluded.top_learning,
        improvement_suggestion = excluded.improvement_suggestion,
        updated_at = excluded.updated_at
    `).bind(
      studentId,
      student.program,
      student.grade,
      student.room,
      student.target_school,
      ...scores,
      avgScore,
      d.topLearning,
      d.improvementSuggestion,
      now,
      now
    ),
    c.env.DB.prepare("UPDATE students SET has_evaluated = 1, updated_at = ? WHERE student_id = ?").bind(now, studentId),
  ]);

  const saved = await c.env.DB.prepare("SELECT * FROM evaluations WHERE student_id = ?").bind(studentId).first();

  // If teacher already approved this student's activity record, immediately issue certificate number now
  let certificate: CertificateRow | null = null;
  if (isRecordCompletedForCert(student.submission_status)) {
    const fullSettings = await c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>();
    if ((fullSettings?.is_certificate_enabled ?? 1) === 1) {
      certificate = await ensureStudentCertificate(c.env.DB, studentId, fullSettings);
    }
  }

  return c.json({ evaluation: saved, certificate });
});

studentRoutes.get("/booklet", async (c) => {
  const studentId = c.get("studentId");
  const isAdmin = c.get("isAdmin");
  if (!studentId && !isAdmin) {
    return c.json({ error: "กรุณาผูกบัญชีนักเรียนก่อนดาวน์โหลดเอกสารรวมเล่ม" }, 400);
  }
  const scope = c.req.query("scope") || "self"; // self | classroom | school

  if (scope === "self" && studentId) {
    const [student, record, mediaRes] = await Promise.all([
      c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?").bind(studentId).first<StudentRow>(),
      c.env.DB.prepare("SELECT * FROM activity_records WHERE student_id = ?").bind(studentId).first<ActivityRecordRow>(),
      c.env.DB.prepare(
        "SELECT * FROM media_files WHERE student_id = ? ORDER BY media_type ASC, sort_order ASC, created_at ASC"
      )
        .bind(studentId)
        .all<MediaFileRow>(),
    ]);
    if (!student) return c.json({ entries: [], title: "รายงานผลการเข้าร่วมกิจกรรมรายบุคคล" });
    return c.json({
      title: `รายงานผลการเข้าร่วมกิจกรรม — ${student.prefix}${student.first_name} ${student.last_name}`,
      subtitle: `${student.grade}/${student.room} (${student.program}) | ${student.target_school}`,
      entries: [
        {
          student,
          record: record ? { ...record, video_links: parseVideoLinks(record.video_links_json) } : null,
          media: mediaRes.results.map((m) => ({ ...m, url: `/api/media/${m.id}` })),
        },
      ],
    });
  }

  const me = studentId
    ? await c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?").bind(studentId).first<StudentRow>()
    : null;
  if (!me) return c.json({ error: "ไม่พบข้อมูลนักเรียน" }, 404);

  let students: StudentRow[] = [];
  let title = "";
  let subtitle = "";

  if (scope === "classroom") {
    const res = await c.env.DB.prepare(
      "SELECT * FROM students WHERE grade = ? AND room = ? AND program = ? ORDER BY student_id ASC"
    )
      .bind(me.grade, me.room, me.program)
      .all<StudentRow>();
    students = res.results;
    title = `เอกสารรวมเล่มผลการเข้าร่วมกิจกรรม ชั้น ${me.grade}/${me.room} (${me.program})`;
    subtitle = `รวมผลงานนักเรียนที่มีการบันทึกข้อมูลจำนวน ${students.filter((s) => s.submission_status !== "not_started").length} จาก ${students.length} คน`;
  } else {
    const res = await c.env.DB.prepare(
      "SELECT * FROM students WHERE target_school = ? ORDER BY grade ASC, room ASC, student_id ASC"
    )
      .bind(me.target_school)
      .all<StudentRow>();
    students = res.results;
    title = `เอกสารรวมเล่มทีมปฏิบัติงาน ${me.target_school}`;
    subtitle = `โครงการ SBY Smart Camp 2026 | รวม ${students.length} คน`;
  }

  const submittedStudents = students.filter((s) => s.submission_status !== "not_started");
  if (submittedStudents.length === 0) {
    return c.json({ title, subtitle, entries: [] });
  }

  const ids = submittedStudents.map((s) => s.student_id);
  const placeholders = ids.map(() => "?").join(",");

  const [recordsRes, mediaRes] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM activity_records WHERE student_id IN (${placeholders})`)
      .bind(...ids)
      .all<ActivityRecordRow>(),
    c.env.DB.prepare(
      `SELECT * FROM media_files WHERE student_id IN (${placeholders}) ORDER BY media_type ASC, sort_order ASC, created_at ASC`
    )
      .bind(...ids)
      .all<MediaFileRow>(),
  ]);

  const recordById = new Map(recordsRes.results.map((r) => [r.student_id, r]));
  const mediaById = new Map<string, Array<MediaFileRow & { url: string }>>();
  for (const m of mediaRes.results) {
    if (!m.student_id) continue;
    const list = mediaById.get(m.student_id) || [];
    list.push({ ...m, url: `/api/media/${m.id}` });
    mediaById.set(m.student_id, list);
  }

  return c.json({
    title,
    subtitle,
    entries: submittedStudents.map((student) => {
      const rec = recordById.get(student.student_id);
      return {
        student,
        record: rec ? { ...rec, video_links: parseVideoLinks(rec.video_links_json) } : null,
        media: mediaById.get(student.student_id) || [],
      };
    }),
  });
});

studentRoutes.get("/certificate", async (c) => {
  const studentId = c.get("studentId");
  const isAdmin = c.get("isAdmin");
  const session = c.get("session");
  const settings = await c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>();
  const certSettings = resolveCertSettings(settings);

  // If signed-in user is a teacher in admins list, prepare their teacher organizer certificate
  let teacherCertificate: {
    teacher: { email: string; display_name: string; role: "superadmin" | "admin" };
    certificate: TeacherCertificateRow;
  } | null = null;

  if (isAdmin && session?.email) {
    const normEmail = normalizeEmail(session.email);
    const adminRow = await c.env.DB.prepare("SELECT email, display_name, role FROM admins WHERE LOWER(email) = ?")
      .bind(normEmail)
      .first<{ email: string; display_name: string; role: "superadmin" | "admin" }>();
    const teacher = adminRow || {
      email: normEmail,
      display_name: session.name || normEmail,
      role: c.get("isSuperAdmin") ? ("superadmin" as const) : ("admin" as const),
    };
    const tCert = await ensureTeacherCertificate(c.env.DB, teacher.email, settings);
    teacherCertificate = { teacher, certificate: tCert };
  }

  if (!studentId) {
    return c.json({
      eligible: false,
      hasSubmittedRecord: false,
      hasEvaluated: false,
      isApproved: false,
      starRating: 0,
      teacherComment: "",
      reviewedBy: null,
      certificateEnabled: certSettings.is_certificate_enabled,
      student: null,
      certificate: null,
      teacherCertificate,
      settings: certSettings,
    });
  }

  const [student, record, evaluation] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM students WHERE student_id = ?").bind(studentId).first<StudentRow>(),
    c.env.DB.prepare("SELECT status, star_rating, teacher_comment, reviewed_by FROM activity_records WHERE student_id = ?")
      .bind(studentId)
      .first<{ status: string; star_rating: number; teacher_comment: string; reviewed_by: string | null }>(),
    c.env.DB.prepare("SELECT student_id FROM evaluations WHERE student_id = ?").bind(studentId).first<{ student_id: string }>(),
  ]);

  if (!student) {
    return c.json({ error: "ไม่พบข้อมูลนักเรียน" }, 404);
  }

  const hasSubmittedRecord = isRecordSubmittedForReview(student.submission_status);
  const hasEvaluated = student.has_evaluated === 1 && Boolean(evaluation);
  const isApproved = isRecordCompletedForCert(student.submission_status);
  const eligible = isCertificateEligible(student.submission_status, hasEvaluated) && certSettings.is_certificate_enabled;

  let certificate: CertificateRow | null = null;
  if (eligible) {
    certificate = await ensureStudentCertificate(c.env.DB, studentId, settings);
  }

  return c.json({
    eligible,
    hasSubmittedRecord,
    hasEvaluated,
    isApproved,
    starRating: isApproved ? (record?.star_rating ?? 0) : 0,
    teacherComment: record?.teacher_comment || "",
    reviewedBy: record?.reviewed_by || null,
    certificateEnabled: certSettings.is_certificate_enabled,
    student,
    certificate,
    teacherCertificate,
    settings: certSettings,
  });
});
