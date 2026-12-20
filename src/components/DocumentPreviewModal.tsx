import { X, Download, ExternalLink } from "lucide-react";
import type { ProjectDocument } from "../types/app";

interface DocumentPreviewModalProps {
  doc: ProjectDocument | null;
  onClose: () => void;
}

export function DocumentPreviewModal({ doc, onClose }: DocumentPreviewModalProps) {
  if (!doc) return null;

  const isPdf = doc.file_type === "pdf" || doc.file_url.toLowerCase().endsWith(".pdf");
  const isImage = doc.file_type === "image" || /\.(png|jpe?g|webp|gif)$/i.test(doc.file_url);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-3 sm:p-6 backdrop-blur-sm no-print">
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{doc.title}</p>
            <p className="truncate text-xs text-slate-500">{doc.category}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={doc.file_url}
              download={doc.download_name || undefined}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 transition"
            >
              <Download className="h-3.5 w-3.5" />
              ดาวน์โหลด
            </a>
            <a
              href={doc.file_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              title="เปิดในแท็บใหม่"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
              aria-label="ปิด"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 flex items-center justify-center p-2 sm:p-4">
          {isPdf ? (
            <iframe
              src={doc.file_url}
              title={doc.title}
              className="h-full w-full rounded-lg border border-slate-300 bg-white"
            />
          ) : isImage ? (
            <img
              src={doc.file_url}
              alt={doc.title}
              className="max-h-full max-w-full rounded-lg object-contain shadow-md"
            />
          ) : (
            <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow">
              <p className="font-semibold text-slate-900 mb-2">ไฟล์นี้ไม่สามารถแสดงตัวอย่างในเบราว์เซอร์ได้โดยตรง</p>
              <p className="text-sm text-slate-500 mb-5">{doc.description}</p>
              <a
                href={doc.file_url}
                download={doc.download_name || undefined}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Download className="h-4 w-4" />
                ดาวน์โหลดไฟล์ต้นฉบับ
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
