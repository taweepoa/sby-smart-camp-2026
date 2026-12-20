import { describe, expect, it } from "vitest";
import { parseRosterRows } from "../shared/rosterImport";

describe("Excel/CSV roster import parser", () => {
  it("parses Thai headers and splits full names cleanly", () => {
    const result = parseRosterRows([
      {
        รหัสนักเรียน: "67001",
        "ชื่อ-สกุล": "นายสมชาย ใจดี",
        ระดับชั้น: "4",
        ห้อง: "1",
        แผนการเรียน: "SMTE",
        โรงเรียนเครือข่าย: "สันป่ายางหลวง",
        อีเมล: "67001@SBY.AC.TH",
      },
      {
        student_id: "67002",
        prefix: "นางสาว",
        first_name: "สมหญิง",
        last_name: "รักเรียน",
        grade: "ม.5",
        room: "2",
        program: "Gifted Math",
        target_school: "ธนรัตน์",
      },
    ]);

    expect(result.errors).toHaveLength(0);
    expect(result.validRows).toHaveLength(2);
    expect(result.validRows[0]).toMatchObject({
      student_id: "67001",
      prefix: "นาย",
      first_name: "สมชาย",
      last_name: "ใจดี",
      grade: "ม.4",
      program: "SMTE",
      target_school: "โรงเรียนเทศบาลสันป่ายางหลวง",
      email: "67001@sby.ac.th",
    });
    expect(result.validRows[1].program).toBe("GM");
    expect(result.validRows[1].target_school).toBe("โรงเรียนธนรัตน์วิทยา");
  });

  it("reports duplicate IDs and invalid program names", () => {
    const result = parseRosterRows([
      { รหัสนักเรียน: "67001", ชื่อ: "ก", แผนการเรียน: "STEM" },
      { รหัสนักเรียน: "67001", ชื่อ: "ข", แผนการเรียน: "STEM" },
      { รหัสนักเรียน: "67003", ชื่อ: "ค", แผนการเรียน: "ART" },
    ]);
    expect(result.validRows).toHaveLength(1);
    expect(result.errors).toHaveLength(2);
  });
});
