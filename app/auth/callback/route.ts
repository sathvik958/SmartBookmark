import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    await supabase.auth.exchangeCodeForSession(code);
  }

  // Use x-forwarded-host (set by proxies like ngrok/Vercel) or fall back to host header
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  const origin = forwardedHost
    ? `${proto}://${forwardedHost}`
    : `${proto}://${host}`;

  return NextResponse.redirect(`${origin}/dashboard`);
}
