import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfileMenu from "@/components/ProfileMenu";
import BookmarkList from "@/components/BookmarkList";
import SidebarToggle from "@/components/SidebarToggle";

export default async function Dashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  return (
    <div className="flex h-screen flex-col bg-[#fafaf9]">
      <header className="shrink-0 border-b border-[#e7e5e4] bg-white/80 backdrop-blur-md z-40">
        <div className="flex h-16 items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <SidebarToggle />
            <svg className="h-8 w-8 text-[#1c1917]" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0z" />
            </svg>
            <div className="flex flex-col">
              <span className="text-lg font-semibold leading-tight text-[#1c1917]">Smart Bookmark</span>
              <span className="text-[10px] font-medium leading-tight text-[#a8a29e]">Developed by Sathvik Kerudi</span>
            </div>
          </div>
          <ProfileMenu
            name={user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? ""}
            email={user.email ?? ""}
          />
        </div>
      </header>
      <BookmarkList
        userId={user.id}
        firstName={user.user_metadata?.full_name?.split(" ")[0] ?? user.email?.split("@")[0] ?? ""}
      />
    </div>
  );
}
