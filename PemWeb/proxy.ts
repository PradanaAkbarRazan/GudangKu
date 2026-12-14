import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export function proxy(request: NextRequest) {
  // Pemeriksaan optimistik saja; sesi tetap divalidasi pada DAL dan pintu masuk server.
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(
      new URL("/masuk", request.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/barang/:path*", "/transaksi/:path*", "/admin/:path*"],
};
