import QRCode from "qrcode";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

export async function generateQrDataUrl(url: string): Promise<string> {
  if (!url || !url.trim()) return "";
  try {
    return await QRCode.toDataURL(url.trim(), {
      width: 220,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    });
  } catch {
    return "";
  }
}

export async function waitForImagesAndFonts(container: HTMLElement): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const imgs = Array.from(container.querySelectorAll("img"));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
          setTimeout(done, 4000);
        })
    )
  );
  // Extra paint tick for Thai glyph shaping
  await new Promise((r) => setTimeout(r, 120));
}

export async function exportA4PagesToPdf(
  container: HTMLElement,
  filename: string,
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  await waitForImagesAndFonts(container);
  const pages = Array.from(container.querySelectorAll<HTMLElement>(".pdf-a4-page"));
  if (pages.length === 0) {
    throw new Error("ไม่พบหน้าเอกสารสำหรับสร้างไฟล์ PDF");
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pdfWidth = 210;
  const pdfHeight = 297;

  for (let i = 0; i < pages.length; i++) {
    onProgress?.(i + 1, pages.length);
    const pageEl = pages[i];
    const pageId = `sby-pdf-page-${i}`;
    pageEl.setAttribute("data-pdf-capture-id", pageId);

    // Pre-compute exact aspect-ratio pixel dimensions for every photo inside this page
    // because html2canvas 1.4.x ignores CSS object-fit and can stretch auto-sized images inside flex boxes.
    const exactImageDims = new Map<string, { w: number; h: number }>();
    pageEl.querySelectorAll<HTMLImageElement>("img.pdf-preserve-aspect").forEach((img, idx) => {
      const dimId = `sby-img-${i}-${idx}`;
      img.setAttribute("data-pdf-img-id", dimId);
      const natW = img.naturalWidth;
      const natH = img.naturalHeight;
      const frame = img.closest<HTMLElement>(".pdf-photo-frame") || img.parentElement;
      if (natW > 0 && natH > 0 && frame) {
        const cs = window.getComputedStyle(frame);
        const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
        const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
        const maxW = Math.max(10, (frame.clientWidth || 320) - padX);
        const maxH = Math.max(10, (frame.clientHeight || 160) - padY);
        const ratio = Math.min(maxW / natW, maxH / natH);
        exactImageDims.set(dimId, {
          w: Math.max(1, Math.round(natW * ratio)),
          h: Math.max(1, Math.round(natH * ratio)),
        });
      }
    });

    const canvas = await html2canvas(pageEl, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#ffffff",
      logging: false,
      width: pageEl.offsetWidth || 794,
      height: pageEl.offsetHeight || 1123,
      windowWidth: pageEl.offsetWidth || 794,
      onclone: (clonedDoc) => {
        // Strip Tailwind v4 stylesheets (which emit oklch() colors unsupported by html2canvas 1.4.x)
        // while keeping Google Fonts (Sarabun / IBM Plex Sans Thai) intact.
        clonedDoc.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
          const href = node.getAttribute("href") || "";
          if (node.tagName === "LINK" && href.includes("fonts.googleapis.com")) {
            return;
          }
          node.remove();
        });

        const safeStyle = clonedDoc.createElement("style");
        safeStyle.textContent = `
          *, *::before, *::after {
            box-sizing: border-box;
            border-color: #cbd5e1;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            font-family: 'Sarabun', 'IBM Plex Sans Thai', sans-serif !important;
          }
          .print-only-container {
            position: static !important;
            left: 0 !important;
            top: 0 !important;
            z-index: 1 !important;
            background: #ffffff !important;
          }
          .pdf-a4-page {
            background: #ffffff;
            color: #0f172a;
            font-family: 'Sarabun', 'IBM Plex Sans Thai', sans-serif !important;
          }
        `;
        clonedDoc.head.appendChild(safeStyle);

        // Hide sibling pages in the clone so html2canvas only renders the exact target A4 page cleanly
        clonedDoc.querySelectorAll<HTMLElement>(".pdf-a4-page").forEach((el) => {
          if (el.getAttribute("data-pdf-capture-id") !== pageId) {
            el.style.display = "none";
          } else {
            el.style.position = "relative";
            el.style.left = "0";
            el.style.top = "0";
            el.style.margin = "0";
          }
        });

        // Apply exact pixel width/height matching natural aspect ratio so html2canvas never distorts photos
        clonedDoc.querySelectorAll<HTMLImageElement>("img[data-pdf-img-id]").forEach((img) => {
          const dimId = img.getAttribute("data-pdf-img-id") || "";
          const dim = exactImageDims.get(dimId);
          if (dim) {
            img.style.width = `${dim.w}px`;
            img.style.height = `${dim.h}px`;
            img.style.maxWidth = "none";
            img.style.maxHeight = "none";
            img.style.objectFit = "fill";
          }
        });
      },
    });
    pageEl.removeAttribute("data-pdf-capture-id");
    pageEl.querySelectorAll<HTMLImageElement>("img[data-pdf-img-id]").forEach((img) => {
      img.removeAttribute("data-pdf-img-id");
    });

    const imgData = canvas.toDataURL("image/jpeg", 0.92);
    if (i > 0) pdf.addPage("a4", "portrait");
    pdf.addImage(imgData, "JPEG", 0, 0, pdfWidth, pdfHeight, undefined, "FAST");
  }

  const safeName = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  pdf.save(safeName);
}

async function captureSingleCertElement(target: HTMLElement): Promise<HTMLCanvasElement> {
  target.setAttribute("data-cert-capture", "active");

  try {
    return await html2canvas(target, {
      scale: 2.2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#fffdf8",
      logging: false,
      width: 1123,
      height: 794,
      windowWidth: 1123,
      windowHeight: 794,
      onclone: (clonedDoc) => {
        clonedDoc.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
          const href = node.getAttribute("href") || "";
          if (node.tagName === "LINK" && href.includes("fonts.googleapis.com")) {
            return;
          }
          node.remove();
        });
        const safeStyle = clonedDoc.createElement("style");
        safeStyle.textContent = `
          *, *::before, *::after { box-sizing: border-box; }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #fffdf8 !important;
            color: #0f172a !important;
            font-family: 'Sarabun', 'IBM Plex Sans Thai', sans-serif !important;
          }
          .print-only-container {
            position: static !important;
            left: 0 !important;
            top: 0 !important;
            z-index: 1 !important;
          }
          /* Compensate for html2canvas 1.4 Thai baseline downward offset */
          .cert-number-badge-text {
            position: relative !important;
            top: -5px !important;
          }
          .cert-star-badge-text {
            position: relative !important;
            top: -4px !important;
          }
          .cert-citation-lead {
            position: relative !important;
            top: -6px !important;
          }
          .cert-recipient-name {
            position: relative !important;
            top: -10px !important;
          }
        `;
        clonedDoc.head.appendChild(safeStyle);

        clonedDoc.querySelectorAll<HTMLElement>(".pdf-cert-page").forEach((el) => {
          if (el.getAttribute("data-cert-capture") !== "active") {
            el.style.display = "none";
          } else {
            el.style.position = "relative";
            el.style.left = "0";
            el.style.top = "0";
            el.style.margin = "0";
            el.style.transform = "none";
          }
        });
      },
    });
  } finally {
    target.removeAttribute("data-cert-capture");
  }
}

async function captureCertificateCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
  await waitForImagesAndFonts(element);
  const target = element.querySelector<HTMLElement>(".pdf-cert-page") || element;
  return captureSingleCertElement(target);
}

export async function exportCertificateToPdf(container: HTMLElement, filename: string): Promise<void> {
  const canvas = await captureCertificateCanvas(container);
  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  pdf.addImage(imgData, "PNG", 0, 0, 297, 210, undefined, "FAST");
  const safeName = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  pdf.save(safeName);
}

export async function exportMultipleCertificatesToPdf(
  container: HTMLElement,
  filename: string,
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  await waitForImagesAndFonts(container);
  const pages = Array.from(container.querySelectorAll<HTMLElement>(".pdf-cert-page"));
  if (pages.length === 0) {
    throw new Error("ไม่พบเกียรติบัตรสำหรับสร้างไฟล์ PDF");
  }

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  for (let i = 0; i < pages.length; i++) {
    onProgress?.(i + 1, pages.length);
    const canvas = await captureSingleCertElement(pages[i]);
    const imgData = canvas.toDataURL("image/jpeg", 0.94);
    if (i > 0) pdf.addPage("a4", "landscape");
    pdf.addImage(imgData, "JPEG", 0, 0, 297, 210, undefined, "FAST");
  }

  const safeName = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  pdf.save(safeName);
}

export async function exportCertificateToPng(container: HTMLElement, filename: string): Promise<void> {
  const canvas = await captureCertificateCanvas(container);
  const imgData = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = imgData;
  a.download = filename.endsWith(".png") ? filename : `${filename}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function formatThaiDate(iso?: string | null): string {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("th-TH", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export function formatThaiDateTime(iso?: string | null): string {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
