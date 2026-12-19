import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { problem } from "@/lib/api/problem";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    return problem(401, "Unauthorized", { detail: "Silakan masuk terlebih dahulu." });
  }
  if (!boleh(pengguna, "pengguna:lihat")) {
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
