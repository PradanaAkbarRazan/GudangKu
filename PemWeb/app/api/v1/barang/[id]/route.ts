import { Prisma } from "@/generated/prisma/client";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  bacaId,
  bacaJson,
  galatValidasi,
  problem,
} from "@/lib/api/problem";
import { skemaProdukUbah } from "@/lib/skema";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { cariProdukMilik, hapusProdukMilik, ubahProdukMilik } from "@/lib/layanan/produk";
import { catatKejadian } from "@/lib/log-keamanan";

type KonteksRoute = {
  params: Promise<{ id: string }>;
};

// GET /api/v1/barang/{id}
export async function GET(
  _request: Request,
  { params }: KonteksRoute
) {
  const id = await bacaId(params);

  if (!id) {
    return problem(400, "Bad Request", {
      detail: "ID barang tidak valid.",
    });
  }

  try {
    const produk = await prisma.produk.findFirst({
      where: { id, tersedia: true },
      omit: { pemilikId: true },
    });

    if (!produk) {
      return problem(404, "Not Found", {
        detail: "Barang tidak ditemukan.",
      });
    }

    return Response.json(produk);
  } catch (error) {
    console.error("GET /api/v1/barang/[id] gagal:", error);
    return problem(500, "Internal Server Error", {
      detail: "Gagal mengambil detail barang.",
    });
  }
}

// PATCH /api/v1/barang/{id}
export async function PATCH(
  request: Request,
  { params }: KonteksRoute
) {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    catatKejadian("akses_ditolak", { rute: "PATCH /api/v1/barang/[id]", status: 401 });
    return problem(401, "Unauthorized", { detail: "Silakan masuk terlebih dahulu." });
  }
  if (!boleh(pengguna, "produk:ubah-milik") && !boleh(pengguna, "produk:kelola-semua")) {
    catatKejadian("akses_ditolak", { rute: "PATCH /api/v1/barang/[id]", status: 403 });
    return problem(403, "Forbidden", { detail: "Peran Anda tidak memiliki izin ini." });
  }

  const id = await bacaId(params);

  if (!id) {
    return problem(400, "Bad Request", {
      detail: "ID barang tidak valid.",
    });
  }

  const body = await bacaJson(request);
  if (!body.ok) {
    catatKejadian("input_ditolak", { rute: "PATCH /api/v1/barang/[id]", alasan: "json_tidak_valid" });
    return body.res;
  }

  const hasil = skemaProdukUbah.safeParse(body.data);
  if (!hasil.success) {
    catatKejadian("input_ditolak", { rute: "PATCH /api/v1/barang/[id]", alasan: "skema_tidak_valid" });
    return galatValidasi(hasil.error);
  }

  try {
    const hasilUbah = await ubahProdukMilik(pengguna, id, hasil.data);
    if (hasilUbah.count === 0) {
      catatKejadian("akses_ditolak", {
        rute: "PATCH /api/v1/barang/[id]",
        status: 404,
        alasan: "objek_tidak_ada_atau_bukan_milik",
      });
      return problem(404, "Not Found", { detail: "Barang tidak ditemukan." });
    }
    revalidateTag("katalog-produk", "max");
    const produk = await cariProdukMilik(pengguna, id);
    return Response.json(produk);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError
    ) {
      if (error.code === "P2025") {
        return problem(404, "Not Found", {
          detail: "Barang tidak ditemukan.",
        });
      }

      if (error.code === "P2002") {
        return problem(409, "Conflict", {
          detail: "Nama barang sudah digunakan.",
        });
      }
    }

    console.error("PATCH /api/v1/barang/[id] gagal:", error);
    return problem(500, "Internal Server Error", {
      detail: "Gagal memperbarui barang.",
    });
  }
}

// DELETE /api/v1/barang/{id}
export async function DELETE(
  _request: Request,
  { params }: KonteksRoute
) {
  const pengguna = await ambilSesi();
  if (!pengguna) {
    catatKejadian("akses_ditolak", { rute: "DELETE /api/v1/barang/[id]", status: 401 });
    return problem(401, "Unauthorized", { detail: "Silakan masuk terlebih dahulu." });
  }
  if (!boleh(pengguna, "produk:hapus-milik") && !boleh(pengguna, "produk:kelola-semua")) {
    catatKejadian("akses_ditolak", { rute: "DELETE /api/v1/barang/[id]", status: 403 });
    return problem(403, "Forbidden", { detail: "Peran Anda tidak memiliki izin ini." });
  }

  const id = await bacaId(params);

  if (!id) {
    return problem(400, "Bad Request", {
      detail: "ID barang tidak valid.",
    });
  }

  try {
    const produk = await cariProdukMilik(pengguna, id);

    if (!produk) {
      return problem(404, "Not Found", {
        detail: "Barang tidak ditemukan.",
      });
    }

    const jumlahRiwayat = await prisma.riwayatStok.count({
      where: { produkId: id },
    });

    if (jumlahRiwayat > 0) {
      return problem(409, "Conflict", {
        detail: "Barang tidak dapat dihapus karena masih memiliki riwayat stok.",
      });
    }

    await hapusProdukMilik(pengguna, id);

    revalidateTag("katalog-produk", "max");

    return new Response(null, { status: 204 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError
    ) {
      if (error.code === "P2025") {
        return problem(404, "Not Found", {
          detail: "Barang tidak ditemukan.",
        });
      }

      if (error.code === "P2003" || error.code === "P2014") {
        return problem(409, "Conflict", {
          detail: "Barang masih memiliki relasi data dan tidak dapat dihapus.",
        });
      }
    }

    console.error("DELETE /api/v1/barang/[id] gagal:", error);
    return problem(500, "Internal Server Error", {
      detail: "Gagal menghapus barang.",
    });
  }
}
