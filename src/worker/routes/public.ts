import { Hono } from "hono";
import type { AppEnv, ProjectDocumentRow, ProjectSettingsRow } from "../types";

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
