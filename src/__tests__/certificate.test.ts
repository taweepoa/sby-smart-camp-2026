import { describe, expect, it } from "vitest";
import {
  buildTeacherVerifyCode,
  buildVerifyCode,
  buildVerifyUrl,
  computeNextStudentCertSeq,
  computeTeacherPreferredSeq,
  formatCertificateNumber,
  formatTeacherCertificateNumber,
  getStarLevelMeta,
  isCertificateEligible,
  isRecordCompletedForCert,
  isRecordSubmittedForReview,
} from "../shared/certificate";

describe("certificate eligibility, star levels, and numbering", () => {
  it("requires teacher approval (reviewed) AND completed evaluation for student certificate", () => {
    expect(isRecordSubmittedForReview("not_started")).toBe(false);
    expect(isRecordSubmittedForReview("draft")).toBe(false);
    expect(isRecordSubmittedForReview("submitted")).toBe(true);
    expect(isRecordSubmittedForReview("reviewed")).toBe(true);

    expect(isRecordCompletedForCert("not_started")).toBe(false);
    expect(isRecordCompletedForCert("draft")).toBe(false);
    expect(isRecordCompletedForCert("submitted")).toBe(false);
    expect(isRecordCompletedForCert("reviewed")).toBe(true);

    expect(isCertificateEligible("draft", 1)).toBe(false);
    expect(isCertificateEligible("submitted", 1)).toBe(false);
    expect(isCertificateEligible("reviewed", 0)).toBe(false);
    expect(isCertificateEligible("reviewed", 1)).toBe(true);
  });

  it("maps 1-5 star ratings to official Thai distinction levels", () => {
    expect(getStarLevelMeta(0)).toBeNull();
    expect(getStarLevelMeta(5)?.label).toBe("ระดับดีเยี่ยม");
    expect(getStarLevelMeta(4)?.label).toBe("ระดับดีมาก");
    expect(getStarLevelMeta(3)?.label).toBe("ระดับดี");
    expect(getStarLevelMeta(2)?.label).toBe("ระดับผ่านเกณฑ์");
    expect(getStarLevelMeta(1)?.label).toBe("ระดับเข้าร่วมกิจกรรม");
  });

  it("formats unified Thai certificate numbers for teachers (1..11) and students (12+)", () => {
    expect(formatTeacherCertificateNumber("วิชาการ สบ.", 1, "2570")).toBe("วิชาการ สบ. 0001/2570");
    expect(formatTeacherCertificateNumber("วิชาการ สบ.", 11, "2570")).toBe("วิชาการ สบ. 0011/2570");
    expect(buildTeacherVerifyCode(11, "2570")).toBe("SBY-2570-0011");

    expect(computeNextStudentCertSeq(11, 0, 0, 1)).toBe(12);
    expect(computeNextStudentCertSeq(11, 11, 0, 1)).toBe(12);
    expect(computeNextStudentCertSeq(11, 11, 12, 1)).toBe(13);

    expect(formatCertificateNumber("วิชาการ สบ.", 12, "2570")).toBe("วิชาการ สบ. 0012/2570");
    expect(buildVerifyCode(12, "2570")).toBe("SBY-2570-0012");
    expect(buildVerifyUrl("https://camp.sbycom.com", "SBY-2570-0012")).toBe(
      "https://camp.sbycom.com/#certificate?verify=SBY-2570-0012"
    );
  });

  it("supports custom approved starting certificate numbers (e.g. 501 or 10001)", () => {
    expect(computeTeacherPreferredSeq(0, 501)).toBe(501);
    expect(computeTeacherPreferredSeq(10, 501)).toBe(511);
    expect(computeNextStudentCertSeq(11, 0, 0, 501)).toBe(512);
    expect(computeNextStudentCertSeq(11, 511, 512, 501)).toBe(513);
    expect(formatCertificateNumber("วิชาการ สบ.", 501, "2570")).toBe("วิชาการ สบ. 0501/2570");
    expect(formatCertificateNumber("วิชาการ สบ.", 10001, "2570")).toBe("วิชาการ สบ. 10001/2570");
  });
});
