import { Hono } from "hono";
import {
  computeEvaluationStats,
  computeSubmissionBreakdown,
  type EvaluationRow,
  type StudentSummaryRow,
} from "../../shared/stats";
import type { AppEnv } from "../types";

export const dashboardRoutes = new Hono<AppEnv>();

dashboardRoutes.get("/summary", async (c) => {
  const program = (c.req.query("program") || "").trim();
  const grade = (c.req.query("grade") || "").trim();
  const room = (c.req.query("room") || "").trim();
  const targetSchool = (c.req.query("targetSchool") || "").trim();

  const clauses: string[] = [];
  const params: unknown[] = [];

  if (program && program !== "all") {
    clauses.push("program = ?");
    params.push(program);
  }
  if (grade && grade !== "all") {
    clauses.push("grade = ?");
    params.push(grade);
  }
  if (room && room !== "all") {
    clauses.push("room = ?");
    params.push(room);
  }
  if (targetSchool && targetSchool !== "all") {
    clauses.push("target_school = ?");
    params.push(targetSchool);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";

  const [studentsRes, evalsRes, allStudentsRoomsRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT program, grade, room, target_school, submission_status, has_evaluated FROM students ${whereSql}`
    )
      .bind(...params)
      .all<StudentSummaryRow>(),
    c.env.DB.prepare(
      `SELECT program, grade, room, target_school, q01, q02, q03, q04, q05, q06, q07, q08, q09, q10, q11, q12, q13, q14, q15, avg_score, top_learning, improvement_suggestion
       FROM evaluations ${whereSql}`
    )
      .bind(...params)
      .all<EvaluationRow & { top_learning: string; improvement_suggestion: string }>(),
    c.env.DB.prepare("SELECT DISTINCT room FROM students ORDER BY room ASC").all<{ room: string }>(),
  ]);

  const submissionBreakdown = computeSubmissionBreakdown(studentsRes.results);
  const evaluationStats = computeEvaluationStats(evalsRes.results);

  const reflections = evalsRes.results
    .filter((r) => (r.top_learning && r.top_learning.trim()) || (r.improvement_suggestion && r.improvement_suggestion.trim()))
    .slice(0, 20)
    .map((r) => ({
      program: r.program,
      grade: r.grade,
      targetSchool: r.target_school,
      topLearning: r.top_learning,
      improvementSuggestion: r.improvement_suggestion,
    }));

  // Sample photos from submitted/reviewed records for summary report PDF
  const samplePhotosRes = await c.env.DB.prepare(`
    SELECT m.id, m.caption, s.program, s.target_school
    FROM media_files m
    JOIN students s ON s.student_id = m.student_id
    WHERE m.media_type = 'photo' AND s.submission_status IN ('submitted', 'reviewed')
    ORDER BY m.created_at DESC LIMIT 8
  `).all<{ id: string; caption: string; program: string; target_school: string }>();

  const kpiTargets = {
    volunteerParticipationTarget: 100,
    volunteerParticipationActual: submissionBreakdown.overall.completionPercent,
    satisfactionTarget: 85,
    satisfactionActual: evaluationStats.overall.satisfiedPercent,
  };

  return c.json({
    filters: {
      program: program || "all",
      grade: grade || "all",
      room: room || "all",
      targetSchool: targetSchool || "all",
      availableRooms: allStudentsRoomsRes.results.map((r) => r.room),
    },
    kpiTargets,
    submissions: submissionBreakdown,
    evaluations: evaluationStats,
    evaluationCount: evalsRes.results.length,
    reflections,
    samplePhotos: samplePhotosRes.results.map((p) => ({
      id: p.id,
      url: `/api/media/${p.id}`,
      caption: p.caption,
      program: p.program,
      targetSchool: p.target_school,
    })),
  });
});
