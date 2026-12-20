import { describe, expect, it } from "vitest";
import {
  extractStudentIdFromEmail,
  getVideoEmbedUrl,
  isAllowedSchoolOrAdminEmail,
} from "../shared/authRules";
import { checkR2QuotaGuard } from "../shared/stats";

describe("auth rules & R2 quota guard", () => {
  it("allows @sby.ac.th and listed admins, rejects external emails", () => {
    const admins = ["taweep@sby.ac.th", "advisor@gmail.com"];
    expect(isAllowedSchoolOrAdminEmail("67001@sby.ac.th", "sby.ac.th", admins).allowed).toBe(true);
    expect(isAllowedSchoolOrAdminEmail("advisor@gmail.com", "sby.ac.th", admins)).toEqual({
      allowed: true,
      isSchoolEmail: false,
      isListedAdmin: true,
    });
    expect(isAllowedSchoolOrAdminEmail("stranger@gmail.com", "sby.ac.th", admins).allowed).toBe(false);
    expect(extractStudentIdFromEmail("67123@sby.ac.th")).toBe("67123");
    expect(extractStudentIdFromEmail("taweep@sby.ac.th")).toBeNull();
  });

  it("extracts embed URLs for YouTube and Google Drive", () => {
    expect(getVideoEmbedUrl("https://youtu.be/abc123")).toBe("https://www.youtube.com/embed/abc123");
    expect(getVideoEmbedUrl("https://drive.google.com/file/d/XYZ987/view?usp=sharing")).toBe(
      "https://drive.google.com/file/d/XYZ987/preview"
    );
  });

  it("enforces R2 8.5 GB soft limit and per-student video/photo caps", () => {
    const limit = 8.5 * 1024 * 1024 * 1024;
    expect(
      checkR2QuotaGuard({
        currentUsedBytes: limit - 1024,
        incomingBytes: 2048,
        softLimitBytes: limit,
        mediaType: "photo",
      }).allowed
    ).toBe(false);

    expect(
      checkR2QuotaGuard({
        currentUsedBytes: 1000,
        incomingBytes: 150_000,
        softLimitBytes: limit,
        mediaType: "photo",
        studentPhotoCount: 6,
        maxPhotosPerStudent: 6,
      }).allowed
    ).toBe(false);

    expect(
      checkR2QuotaGuard({
        currentUsedBytes: 1000,
        incomingBytes: 21 * 1024 * 1024,
        softLimitBytes: limit,
        mediaType: "video",
        studentUsedVideoBytes: 0,
        maxVideoBytesPerStudent: 20 * 1024 * 1024,
        isVideoUploadEnabled: true,
      }).allowed
    ).toBe(false);

    expect(
      checkR2QuotaGuard({
        currentUsedBytes: 1000,
        incomingBytes: 5 * 1024 * 1024,
        softLimitBytes: limit,
        mediaType: "video",
        studentUsedVideoBytes: 0,
        maxVideoBytesPerStudent: 20 * 1024 * 1024,
        isVideoUploadEnabled: false,
      }).allowed
    ).toBe(false);

    expect(
      checkR2QuotaGuard({
        currentUsedBytes: 1000,
        incomingBytes: 200_000,
        softLimitBytes: limit,
        mediaType: "photo",
        studentPhotoCount: 2,
        maxPhotosPerStudent: 6,
      }).allowed
    ).toBe(true);
  });
});
