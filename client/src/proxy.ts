import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const addressBarDashboard =
    pathname.split("/").filter(Boolean).at(-1) === "dashboard" &&
    request.headers.get("sec-fetch-mode") === "navigate" &&
    request.headers.get("sec-fetch-site") === "none";

  if (
    pathname === "/dashboard" ||
    addressBarDashboard ||
    !request.cookies.get("founder_os_session")?.value
  ) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  const headers = new Headers(request.headers);
  headers.set("x-founder-workspace-path", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    "/dashboard",
    "/:orgSlug/:role(owner|admin|finance|employee|custom|hr)/:path*",
  ],
};
