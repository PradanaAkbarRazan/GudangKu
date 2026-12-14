import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import type { Pengguna } from "@/lib/otorisasi";

export const ambilSesi = cache(async (): Promise<Pengguna | null> => {
  const sesi = await auth.api.getSession({ headers: await headers() });
  if (!sesi) return null;

  return {
    id: sesi.user.id,
    peran: sesi.user.role === "ADMIN" ? "ADMIN" : "PENGGUNA",
  };
});

export async function sesiWajib(): Promise<Pengguna> {
  const pengguna = await ambilSesi();
  if (!pengguna) redirect("/masuk");
  return pengguna;
}
