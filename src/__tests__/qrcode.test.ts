import { describe, expect, it } from "vitest";
import { generateQrDataUrl } from "../utils/pdfGenerator";

describe("QR code generator for PDF video links", () => {
  it("generates a PNG data URL for valid video URLs", async () => {
    const dataUrl = await generateQrDataUrl("https://drive.google.com/file/d/demo123/view");
    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);
  });

  it("returns empty string for blank URL", async () => {
    expect(await generateQrDataUrl("")).toBe("");
  });
});
