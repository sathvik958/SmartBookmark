"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ProfileMenu({ name, email }: { name: string; email: string }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
  };

  const initial = (name || email).charAt(0).toUpperCase();
  const firstName = name ? name.split(" ")[0] : email.split("@")[0];

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-full hover:bg-[#f5f5f4] transition-colors cursor-pointer sm:rounded-lg sm:px-2.5 sm:py-1.5"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e7e5e4] text-xs font-semibold text-[#44403c]">
          {initial}
        </div>
        <span className="hidden sm:block text-sm font-medium text-[#1c1917]">{firstName}</span>
      </button>

      {open && (
        <div className="animate-fade-in absolute right-0 mt-2 w-60 rounded-lg border border-[#e7e5e4] bg-white shadow-lg z-50">
          <div className="px-3 py-2.5 border-b border-[#f5f5f4]">
            <p className="text-sm font-medium text-[#1c1917]">{name}</p>
            <p className="text-xs text-[#a8a29e] truncate mt-0.5">{email}</p>
          </div>
          <div className="p-1">
            <button
              onClick={handleSignOut}
              className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-[#44403c] hover:bg-[#f5f5f4] transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4 text-[#a8a29e]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9" />
              </svg>
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
