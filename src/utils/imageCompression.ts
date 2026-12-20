export interface CompressedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

/**
 * Compress an uploaded image on the client using HTML5 Canvas so photos remain
 * crisp for A4 PDF reports (~1600px max edge) while keeping R2 usage tiny (~150-300 KB/photo).
 */
export async function compressImageForCamp(
  inputFile: File,
  maxDimension = 1600,
  quality = 0.82
): Promise<CompressedImageResult> {
  const originalBytes = inputFile.size;
  if (!inputFile.type.startsWith("image/")) {
    return { file: inputFile, originalBytes, compressedBytes: originalBytes, width: 0, height: 0 };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    reader.readAsDataURL(inputFile);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("ไม่สามารถประมวลผลรูปภาพได้"));
    el.src = dataUrl;
  });

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (Math.max(width, height) > maxDimension) {
    const ratio = maxDimension / Math.max(width, height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { file: inputFile, originalBytes, compressedBytes: originalBytes, width, height };
  }

  // White background for transparent PNGs converted to JPEG
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality)
  );
  if (!blob) {
    return { file: inputFile, originalBytes, compressedBytes: originalBytes, width, height };
  }

  // Keep original if it was already smaller JPEG
  if (blob.size >= originalBytes && inputFile.type === "image/jpeg") {
    return { file: inputFile, originalBytes, compressedBytes: originalBytes, width, height };
  }

  const baseName = inputFile.name.replace(/\.[^.]+$/, "");
  const outFile = new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  return { file: outFile, originalBytes, compressedBytes: outFile.size, width, height };
}
