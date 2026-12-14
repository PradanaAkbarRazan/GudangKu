"use server";

import { z } from "zod";
import { isAPIError } from "better-auth/api";
import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import type { StatusForm } from "@/lib/status-form";

const skemaMasuk = z.object({
  email: z.email("Email atau kata sandi salah."),
  password: z.string().min(8).max(128),
});

const skemaDaftar = skemaMasuk.extend({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80),
});

export async function masuk(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const hasil = skemaMasuk.safeParse(Object.fromEntries(formData));
  if (!hasil.success) return { pesan: "Email atau kata sandi salah." };

  try {
    await auth.api.signInEmail({ body: hasil.data, headers: await headers() });
  } catch (error) {
    if (isAPIError(error)) return { pesan: "Email atau kata sandi salah." };
    throw error;
  }

  redirect("/barang");
}

export async function daftar(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const hasil = skemaDaftar.safeParse(Object.fromEntries(formData));
  if (!hasil.success) {
    return { pesan: hasil.error.issues[0]?.message ?? "Data pendaftaran tidak valid." };
  }

  try {
    // role tidak diambil dari formulir; Better Auth menetapkan PENGGUNA.
    await auth.api.signUpEmail({
      body: {
        name: hasil.data.name,
        email: hasil.data.email,
        password: hasil.data.password,
      },
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error)) {
      return { pesan: "Pendaftaran gagal. Gunakan email lain." };
    }
    throw error;
  }

  redirect("/barang");
}

export async function keluar() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/masuk");
}
