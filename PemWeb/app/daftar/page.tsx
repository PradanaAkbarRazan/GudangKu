import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import FormDaftar from "@/components/FormDaftar";

export const metadata: Metadata = { title: "Daftar" };

export default function HalamanDaftar() {
  return (
    <div>
      <PageHeader title="Daftar" description="Buat akun GudangKu. Akun baru mendapat peran pengguna." />
      <section className="max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
        <FormDaftar />
        <p className="mt-4 text-sm">Sudah memiliki akun? <Link className="text-blue-700 underline" href="/masuk">Masuk</Link></p>
      </section>
    </div>
  );
}
