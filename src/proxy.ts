import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase session cookie on each request.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  // Remember where a visitor first came from (bio link, challenge, crew) for signup attribution.
  const q = request.nextUrl.searchParams;
  const src = q.get("src") ?? q.get("utm_source");
  const ref = q.get("ref");
  if ((src || ref) && !request.cookies.get("ss_src")) {
    response.cookies.set("ss_src", JSON.stringify({ src: src?.slice(0, 40) ?? null, ref: ref?.slice(0, 40) ?? null }), { maxAge: 60 * 60 * 24 * 30, path: "/", sameSite: "lax" });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/graphics|api/card|api/cron|.*\\.(?:png|jpg|svg|webp)$).*)"],
};
