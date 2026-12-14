"use client";

import { useActionState } from "react";
import { daftar } from "@/app/masuk/actions";
import type { StatusForm } from "@/lib/status-form";

const awal: StatusForm = {};
const kolom = "mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2";

export default function FormDaftar() {
  const [status, aksi, pending] = useActionState(daftar, awal);
  return (
    <form action={aksi} className="mt-6 space-y-5">
      <div>
        <label htmlFor="name" className="block font-medium">Nama</label>
        <input id="name" name="name" autoComplete="name" minLength={2} maxLength={80} required className={kolom} />
      </div>
      <div>
        <label htmlFor="email" className="block font-medium">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={kolom} />
      </div>
      <div>
        <label htmlFor="password" className="block font-medium">Kata Sandi</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className={kolom} />
      </div>
      <button type="submit" disabled={pending} className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "Memproses..." : "Buat akun"}
      </button>
      <p role="status" aria-live="polite" className="text-sm text-red-700">{status.pesan}</p>
    </form>
  );
}
