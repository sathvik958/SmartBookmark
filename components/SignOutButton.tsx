"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SignOutButton() {
  const router = useRouter();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
  };

  return (
    <button
      onClick={handleSignOut}
      className="rounded-lg border border-gray-300 bg-gray-100 px-4 py-2 text-sm text-gray-700 font-medium hover:bg-gray-200 transition-colors cursor-pointer"
    >
      Sign Out
    </button>
  );
}
