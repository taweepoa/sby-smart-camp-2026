import { describe, expect, it } from "vitest";
import {
  buildTeacherVerifyCode,
  buildVerifyCode,
  buildVerifyUrl,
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

  it("formats Thai certificate number and verification code deterministically", () => {
    expect(formatCertificateNumber("สญ.กพผ.", 1, "2569")).toBe("สญ.กพผ. 0001/2569");
    expect(formatCertificateNumber("สญ.กพผ.", 128, "2569")).toBe("สญ.กพผ. 0128/2569");
    expect(buildVerifyCode(7, "2569")).toBe("SBY-2569-0007");
    expect(buildVerifyUrl("https://camp.sbycom.com", "SBY-2569-0007")).toBe(
      "https://camp.sbycom.com/#certificate?verify=SBY-2569-0007"
    );
  });

  it("formats teacher organizer certificate number and verify code distinctly", () => {
    expect(formatTeacherCertificateNumber("วิชาการ สบ.", 1, "2570")).toBe("วิชาการ สบ. ค0001/2570");
    expect(buildTeacherVerifyCode(11, "2570")).toBe("SBY-T-2570-0011");
  });
});
