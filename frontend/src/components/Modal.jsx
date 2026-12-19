import React from 'react';
import { X } from 'lucide-react';

export function FormField({ label, hint, children }) {
  return (
    <label className="block text-xs font-medium text-[#aeb9b3]">
      <span>{label}</span>
      {hint && <span className="ml-1.5 font-normal text-[#8e948d]">({hint})</span>}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

export default function Modal({ title, onClose, maxWidth = 'max-w-2xl', children }) {
  return (
    <div
      className="nv-modal fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`nv-glass-modal max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-3xl text-[#e3e2da]`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#9fc7b8]/20 bg-[#18221e]/85 px-6 py-4 backdrop-blur-xl">
          <h2 className="text-lg font-medium text-[#e3e2da]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#9fc7b8]/25 bg-white/5 text-[#aeb9b3] hover:bg-white/10 hover:text-[#e3e2da]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

