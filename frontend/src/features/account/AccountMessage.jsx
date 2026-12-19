import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export const ACCOUNT_INPUT_CLASS =
  'min-h-11 w-full rounded-lg border border-[#52655d] bg-[#161c1a] px-3 text-sm text-[#e3e2da] placeholder-[#7f8e87] focus:border-[#9fc7b8] focus:outline-none focus:ring-2 focus:ring-[#9fc7b8]/25';

export function AccountMessage({ value }) {
  if (!value) return null;
  const success = value.type === 'success';
  const Icon = success ? CheckCircle2 : AlertCircle;
  return (
    <div
      role="status"
      className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
        success ? 'border-emerald-200 bg-[#1f352d] text-emerald-200' : 'border-rose-200 bg-[#3a2226] text-rose-200'
      }`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{value.text}</span>
    </div>
  );
}

