import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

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
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session
  const { data: { session } } = await supabase.auth.getSession();

  // Next.js route groups are not part of the URL pathname. The matcher below
  // covers every non-public route, so enforce the session check by pathname.
  const publicPath =
    request.nextUrl.pathname === '/login' ||
    request.nextUrl.pathname === '/health' ||
    request.nextUrl.pathname.startsWith('/api/health');

  if (!session && !publicPath) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return response;
}

export const config = {
  matcher: [
    // Route groups are URL-transparent; protect all non-public application paths.
    '/((?!_next/static|_next/image|health|favicon.ico|login|api/health).*)',
  ],
};
