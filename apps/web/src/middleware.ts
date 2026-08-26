import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // Server-to-server callbacks authenticate with their own bearer secret in
  // the Route Handler. They must bypass the browser session redirect so the
  // handler can return the correct 401/5xx response to the scheduler/provider.
  const serverCallbackPath =
    request.nextUrl.pathname === "/api/email/jobs/due" ||
    request.nextUrl.pathname === "/api/email/jobs/retention" ||
    request.nextUrl.pathname === "/api/email/ses-events";
  if (serverCallbackPath) return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Validate the cookie-backed identity with the Auth server. The SSR client
  // keeps refreshed tokens synchronized through the setAll callback above.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  // Next.js route groups are not part of the URL pathname. The matcher below
  // covers every non-public route, so enforce the session check by pathname.
  const publicPath =
    request.nextUrl.pathname === "/login" ||
    request.nextUrl.pathname === "/health" ||
    request.nextUrl.pathname.startsWith("/api/health") ||
    request.nextUrl.pathname.startsWith("/api/public/email/forms/");

  if ((authError || !user) && !publicPath) {
    const redirectResponse = NextResponse.redirect(
      new URL("/login", request.url),
    );

    response.cookies
      .getAll()
      .forEach((cookie) => redirectResponse.cookies.set(cookie));

    return redirectResponse;
  }

  return response;
}

export const config = {
  matcher: [
    // Route groups are URL-transparent; protect all non-public application paths.
    "/((?!_next/static|_next/image|health|favicon.ico|login|api/health).*)",
  ],
};
