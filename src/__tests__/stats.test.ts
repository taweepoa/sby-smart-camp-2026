import { describe, expect, it } from "vitest";
import {
  computeEvaluationStats,
  computeMetric,
  computeSubmissionBreakdown,
  interpretMeanScore,
  type EvaluationRow,
} from "../shared/stats";

describe("stats calculations", () => {
  it("computes mean, SD, and satisfied percentage accurately", () => {
    const m = computeMetric([5, 4, 5, 3, 4]);
    expect(m.count).toBe(5);
    expect(m.mean).toBe(4.2);
    expect(m.sd).toBeCloseTo(0.84, 2);
    expect(m.satisfiedCount).toBe(4);
    expect(m.satisfiedPercent).toBe(80);
    expect(m.qualityLabel).toBe("มาก");
  });

  it("interprets Thai quality ranges properly", () => {
    expect(interpretMeanScore(4.75)).toBe("มากที่สุด");
    expect(interpretMeanScore(3.8)).toBe("มาก");
    expect(interpretMeanScore(3.0)).toBe("ปานกลาง");
    expect(interpretMeanScore(2.1)).toBe("น้อย");
    expect(interpretMeanScore(1.2)).toBe("น้อยที่สุด");
    expect(interpretMeanScore(0)).toBe("ยังไม่มีข้อมูล");
  });

  it("aggregates 15-item evaluations and 5 dimensions", () => {
    const rows: EvaluationRow[] = [
      {
        program: "SMTE",
        grade: "ม.4",
        room: "1",
        target_school: "โรงเรียนเทศบาลสันป่ายางหลวง",
        q01: 5, q02: 5, q03: 5,
        q04: 4, q05: 4, q06: 4,
        q07: 5, q08: 4, q09: 5,
        q10: 5, q11: 5, q12: 5, q13: 5,
        q14: 5, q15: 5,
      },
      {
        program: "STEM",
        grade: "ม.5",
        room: "2",
        target_school: "โรงเรียนธนรัตน์วิทยา",
        q01: 4, q02: 4, q03: 4,
        q04: 4, q05: 3, q06: 4,
        q07: 4, q08: 4, q09: 4,
        q10: 4, q11: 4, q12: 4, q13: 4,
        q14: 4, q15: 4,
      },
    ];
    const stats = computeEvaluationStats(rows);
    expect(stats.items).toHaveLength(15);
    expect(stats.dimensions).toHaveLength(5);
    expect(stats.dimensions[0].mean).toBe(4.5);
    expect(stats.overall.mean).toBeCloseTo(4.33, 2);
    // Row 1 avg = 4.73 (>=4), Row 2 avg = 3.93 (<4 because q05=3) => 50% of respondents averaged >=4
    expect(stats.overall.satisfiedPercent).toBe(50);
    expect(stats.items.find((i) => i.key === "q01")?.satisfiedPercent).toBe(100);
    expect(stats.items.find((i) => i.key === "q05")?.satisfiedPercent).toBe(50);
  });

  it("breaks down submission rates by program and network school", () => {
    const breakdown = computeSubmissionBreakdown([
      { program: "SMTE", grade: "ม.4", room: "1", target_school: "โรงเรียนเทศบาลสันป่ายางหลวง", submission_status: "reviewed", has_evaluated: 1 },
      { program: "SMTE", grade: "ม.4", room: "1", target_school: "โรงเรียนเทศบาลสันป่ายางหลวง", submission_status: "submitted", has_evaluated: 0 },
      { program: "STEM", grade: "ม.5", room: "2", target_school: "โรงเรียนธนรัตน์วิทยา", submission_status: "draft", has_evaluated: 0 },
      { program: "GM", grade: "ม.6", room: "3", target_school: "โรงเรียนรพีเลิศวิทยา", submission_status: "not_started", has_evaluated: 0 },
    ]);
    expect(breakdown.overall.total).toBe(4);
    expect(breakdown.overall.completed).toBe(2);
    expect(breakdown.overall.completionPercent).toBe(50);
    expect(breakdown.byProgram.find((p) => p.key === "SMTE")?.completionPercent).toBe(100);
  });
});
