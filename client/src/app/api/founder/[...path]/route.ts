import { NextRequest, NextResponse } from "next/server";
import { backendUrl } from "@/lib/backend-url";

async function proxy(
  request: NextRequest,
  { params }: RouteContext<"/api/founder/[...path]">,
) {
  const { path } = await params;
  const resendingInvite = request.method === "POST" && path.length === 5 &&
    path[0] === "workspaces" && path[2] === "team" && path[4] === "resend";
  if (
    path.some((segment, index) =>
      !/^[A-Za-z0-9_-]+$/.test(segment) &&
      // Older invitation IDs were generated from numbers that could use exponential notation.
      !(resendingInvite && index === 3 && /^INV-\d(?:\.\d+)?e\+\d+$/.test(segment)),
    ) ||
    !["auth", "workspaces"].includes(path[0])
  ) {
    return NextResponse.json(
      { error: { message: "Invalid API route." } },
      { status: 404 },
    );
  }
  const write = !["GET", "HEAD"].includes(request.method);
  if (
    write &&
    (request.headers.get("x-founder-client") !== "1" ||
      request.headers.get("sec-fetch-site") === "cross-site")
  ) {
    return NextResponse.json(
      {
        error: {
          message: "This request must come from the Founder OS client.",
        },
      },
      { status: 403 },
    );
  }
  const headers = new Headers();
  for (const name of [
    "cookie",
    "content-type",
    "user-agent",
    "x-founder-client",
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const response = await fetch(
      backendUrl(`/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`),
      {
        method: request.method,
        headers,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(25000)]),
        ...(write && request.body
          ? { body: request.body, duplex: "half" }
          : {}),
      },
    );
    const outgoing = new Headers({ "Cache-Control": "no-store" });
    for (const header of [
      "content-type",
      "content-disposition",
      "x-request-id",
      "retry-after",
    ]) {
      const value = response.headers.get(header);
      if (value) outgoing.set(header, value);
    }
    for (const cookie of response.headers.getSetCookie())
      outgoing.append("Set-Cookie", cookie);
    return new NextResponse(response.body, {
      status: response.status,
      headers: outgoing,
    });
  } catch {
    return NextResponse.json(
      { error: { message: "The Founder OS API is unavailable." } },
      { status: 502 },
    );
  }
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE };
