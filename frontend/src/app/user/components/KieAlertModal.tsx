"use client";

import React, { useEffect } from "react";
import { ShieldAlert, AlertTriangle, X, KeyRound, CheckCircle2 } from "lucide-react";

export interface KieAlertState {
  open: boolean;
  code?: string;
  title: string;
  message: string;
  credits?: number;
}

interface KieAlertModalProps {
  alert: KieAlertState | null;
  onClose: () => void;
}

export default function KieAlertModal({ alert, onClose }: KieAlertModalProps) {
  useEffect(() => {
    if (!alert?.open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [alert?.open, onClose]);

  if (!alert?.open) return null;

  const isCloneTrap = alert.code === "CLONE_DETECTED";
  const isTransientUpstream =
    alert.code === "PROVIDER_UNREACHABLE" || alert.code === "PROBE_TIMEOUT";
  const numericCredits = typeof alert.credits === "number" ? alert.credits : 79;
  const displayCredits =
    typeof alert.credits === "number"
      ? Number.isInteger(alert.credits)
        ? String(alert.credits)
        : Math.floor(alert.credits) === 79
          ? "79"
          : Number(alert.credits.toFixed(2)).toString()
      : null;

  const fillPercent = Math.max(8, Math.min(96, Math.round((numericCredits / 80) * 100)));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kie-alert-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B2D] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#1C3D3F] bg-white shadow-[0_12px_0_#0D1F21]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand Dual-Tone Top Ribbon (Solid SampulKreativ Signature) */}
        <div className="flex h-2.5 w-full">
          <div
            className={`w-3/4 ${
              isCloneTrap
                ? "bg-[#2AB0B2]"
                : isTransientUpstream
                  ? "bg-[#F6C13B]"
                  : "bg-[#D4183D]"
            }`}
          />
          <div className={`w-1/4 ${isCloneTrap ? "bg-[#F6C13B]" : "bg-[#1C3D3F]"}`} />
        </div>

        {/* Clean Solid Header */}
        <div className="flex items-center justify-between border-b border-[#E5ECEC] bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-widest ${
                isCloneTrap || isTransientUpstream
                  ? "bg-[#FEF3C7] text-[#92400E]"
                  : "bg-[#FFE4E8] text-[#9F1239]"
              }`}
            >
              {isCloneTrap ? <ShieldAlert size={13} /> : <AlertTriangle size={13} />}
              <span id="kie-alert-title">{alert.title}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup popup"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F5F5] text-[#1C3D3F] transition-colors hover:bg-[#DCE7E8] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Main Content Body */}
        <div className="space-y-5 bg-white px-6 py-6">
          {/* Special Credit Integrity Card for Anti-Clone Detection */}
          {isCloneTrap && displayCredits !== null ? (
            <div className="rounded-2xl border border-[#DCE6E7] bg-[#F4F8F8] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#6B7280]">
                    Hasil Cek Saldo KIE
                  </p>
                  <div className="mt-1 flex items-baseline gap-1.5 font-mono">
                    <span className="text-3xl font-black tracking-tight text-[#1C3D3F]">
                      {displayCredits}
                    </span>
                    <span className="text-xs font-bold text-[#6B7280]">/ 80 CR</span>
                  </div>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F6C13B] text-[#1C3D3F]">
                  <KeyRound size={22} />
                </div>
              </div>

              {/* Solid Meter Bar */}
              <div className="mt-3.5">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#DCE6E7]">
                  <div
                    className="h-full bg-[#2AB0B2] transition-all"
                    style={{ width: `${fillPercent}%` }}
                  />
                  <div className="h-full flex-1 bg-[#D4183D]" />
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] font-bold">
                  <span className="text-[#1C3D3F]">Akun sudah terpakai</span>
                  <span className="rounded bg-[#FFE4E8] px-1.5 py-0.5 text-[#9F1239]">
                    Wajib Utuh 80 CR
                  </span>
                </div>
              </div>
            </div>
          ) : isTransientUpstream ? (
            <div className="flex items-center gap-3 rounded-2xl border border-[#F2D388] bg-[#FFFBEB] p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F6C13B] text-[#1C3D3F]">
                <AlertTriangle size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#92400E]">
                  Gangguan Sementara Server KIE
                </p>
                <p className="text-xs font-semibold text-[#6B7280]">
                  Saldo 80 credit Anda tetap aman, silakan Setor ulang
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-[#F5C2C7] bg-[#FFF5F6] p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D4183D] text-white">
                <AlertTriangle size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#9F1239]">
                  Verifikasi Gerbang 1 Gagal
                </p>
                <p className="text-xs font-semibold text-[#6B7280]">
                  API Key tidak lolos pengecekan sistem
                </p>
              </div>
            </div>
          )}

          {/* Expressive Headline Message */}
          <p className="text-[17px] font-extrabold leading-snug text-[#1C3D3F]">
            {alert.message}
          </p>

          {/* Branded Actionable Checklist */}
          <div className="rounded-2xl border border-[#E2ECEC] bg-[#F8FAFA] p-4 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#2AB0B2]">
              {isTransientUpstream ? "Langkah Selanjutnya" : "Syarat Setoran Valid"}
            </p>
            <div className="space-y-1.5 text-xs font-medium text-[#375355]">
              {isCloneTrap ? (
                <>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#2AB0B2]" />
                    <span>Satu akun KIE hanya berlaku untuk <strong>1× setor API Key</strong>.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#2AB0B2]" />
                    <span>Buat akun KIE baru dengan saldo utuh <strong>80 credit</strong> sebelum menyetor lagi.</span>
                  </div>
                </>
              ) : isTransientUpstream ? (
                <>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#2AB0B2]" />
                    <span>Tunggu beberapa detik lalu klik <strong>Setor</strong> ulang dengan key yang sama.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#2AB0B2]" />
                    <span>Tidak perlu buat akun baru selama saldo masih utuh <strong>80 credit</strong>.</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#2AB0B2]" />
                    <span>API Key tepat <strong>32 karakter</strong>, aktif, dan belum pernah disetor.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#2AB0B2]" />
                    <span>Saldo wajib utuh <strong>80 credit</strong> tanpa pembatasan IP maupun model.</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Primary Solid Brand CTA */}
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-[#2AB0B2] py-3.5 text-xs font-black uppercase tracking-widest text-white transition-colors hover:bg-[#229597] active:bg-[#1C3D3F] cursor-pointer"
          >
            Oke, Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
