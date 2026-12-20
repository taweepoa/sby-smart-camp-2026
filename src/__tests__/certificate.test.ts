import { describe, expect, it } from "vitest";
import {
  buildTeacherVerifyCode,
  buildVerifyCode,
  buildVerifyUrl,
  computeNextStudentCertSeq,
  computeTeacherPreferredSeq,
  formatCertificateNumber,
  formatTeacherCertificateNumber,
  isCertificateEligible,
  isRecordCompletedForCert,
} from "../shared/certificate";

describe("certificate eligibility and numbering", () => {
  it("requires submitted or reviewed activity record AND completed evaluation", () => {
    expect(isRecordCompletedForCert("not_started")).toBe(false);
    expect(isRecordCompletedForCert("draft")).toBe(false);
    expect(isRecordCompletedForCert("submitted")).toBe(true);
    expect(isRecordCompletedForCert("reviewed")).toBe(true);

    expect(isCertificateEligible("draft", 1)).toBe(false);
    expect(isCertificateEligible("submitted", 0)).toBe(false);
    expect(isCertificateEligible("submitted", 1)).toBe(true);
    expect(isCertificateEligible("reviewed", 1)).toBe(true);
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
