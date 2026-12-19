import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#332A23]/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="bg-[#FBF8F0] border border-[#D7B875] rounded-lg max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className={`w-5 h-5 shrink-0 ${danger ? 'text-[#7D1F25]' : 'text-[#A77B38]'}`} />
            <h3 id="confirm-modal-title" className="font-serif-heritage text-lg font-bold text-[#332A23]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded text-[#493326]/70 hover:text-[#332A23]"
            aria-label="Đóng hộp thoại"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#493326] leading-relaxed">{message}</p>

        <div className="flex justify-end gap-2.5 pt-2 border-t border-[#D7B875]/35">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded border border-[#D7B875] text-xs font-medium text-[#493326] hover:bg-[#F5EBD6]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded text-xs font-semibold text-[#FBF8F0] ${
              danger ? 'bg-[#7D1F25] hover:bg-[#632027]' : 'bg-[#A77B38] hover:bg-[#8E662C]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
