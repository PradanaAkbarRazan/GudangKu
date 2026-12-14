import Link from "next/link";
import { ambilSesi } from "@/lib/dal";
import { keluar } from "@/app/masuk/actions";

export default async function AkunControls() {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return <Link className="text-sm font-medium text-blue-700 underline" href="/masuk">Masuk</Link>;
  }

  return (
    <div className="flex items-center justify-end gap-3 text-sm">
      <span className="text-slate-600">{pengguna.peran}</span>
      {pengguna.peran === "ADMIN" && <Link className="text-blue-700 underline" href="/api/v1/pengguna">Daftar pengguna</Link>}
      <form action={keluar}>
        <button type="submit" className="font-medium text-blue-700 underline">Keluar</button>
      </form>
    </div>
  );
}
