import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { problem } from "@/lib/api/problem";
import { prisma } from "@/lib/prisma";
import { catatKejadian } from "@/lib/log-keamanan";

export async function GET() {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    catatKejadian("akses_ditolak", { rute: "/api/v1/pengguna", status: 401 });
    return problem(401, "Unauthorized", { detail: "Silakan masuk terlebih dahulu." });
  }
  if (!boleh(pengguna, "pengguna:lihat")) {
    catatKejadian("akses_ditolak", { rute: "/api/v1/pengguna", status: 403 });
    return problem(403, "Forbidden", { detail: "Peran Anda tidak memiliki izin ini." });
  }

  try {
    const data = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true },
      orderBy: { createdAt: "asc" },
    });
    return Response.json({ data });
  } catch (error) {
    console.error("GET /api/v1/pengguna gagal:", error);
    return problem(500, "Internal Server Error", {
      detail: "Gagal mengambil daftar pengguna.",
    });
  }
}
