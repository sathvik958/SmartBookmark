import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SignInButton from "@/components/SignInButton";

export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#f5f5f4] via-[#fafaf9] to-[#e7e5e4] px-4">
      <div className="w-full max-w-md rounded-2xl border border-white/60 bg-white/50 p-8 shadow-xl backdrop-blur-xl">
        {/* Logo + Title */}
        <div className="mb-2 flex items-center justify-center gap-3">
          <svg className="h-10 w-10 text-[#1c1917]" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0z" />
          </svg>
          <h1 className="text-3xl font-bold text-[#1c1917] tracking-tight">
            Smart Bookmark
          </h1>
        </div>

        {/* Subtitle */}
        <p className="mb-8 text-center text-sm text-[#78716c]">
          Your personal knowledge hub for the web.
        </p>

        {/* Sign in card */}
        <div className="rounded-xl border border-[#e7e5e4] bg-white/80 p-6 shadow-sm backdrop-blur-sm">
          <p className="mb-4 text-center text-base font-semibold text-[#1c1917]">
            Sign in to continue
          </p>
          <SignInButton />
        </div>

        {/* Feature badges */}
        <div className="mt-6 flex items-center justify-center gap-5">
          <div className="flex items-center gap-1.5 text-xs text-[#a8a29e]">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
            </svg>
            <span>End-to-end private</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#a8a29e]">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.25 15a4.5 4.5 0 0 0 4.5 4.5H18a3.75 3.75 0 0 0 1.332-7.257 3 3 0 0 0-3.758-3.848 5.25 5.25 0 0 0-10.233 2.33A4.502 4.502 0 0 0 2.25 15Z" />
            </svg>
            <span>Sync across devices</span>
          </div>
        </div>

        {/* Footer */}
        <p className="mt-8 text-center text-xs text-[#a8a29e]">
          Developed by Sathvik Kerudi
        </p>
      </div>
    </div>
  );
}
