"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Bookmark } from "@/types/bookmark";
import BookmarkItem from "./BookmarkItem";
import AddBookmarkForm from "./AddBookmarkForm";

const CHANNEL_NAME = "bookmarks-sync";

function isToday(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

type MainFilter = "all" | "favorites" | "recent";

function SidebarContent({
  activeFilter,
  setActiveFilter,
  selectedTags,
  onToggleTag,
  bookmarkCount,
  favoriteCount,
  todayCount,
  allTags,
}: {
  activeFilter: MainFilter;
  setActiveFilter: (f: MainFilter) => void;
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  bookmarkCount: number;
  favoriteCount: number;
  todayCount: number;
  allTags: string[];
}) {
  const handleClick = (f: MainFilter) => {
    setActiveFilter(f);
  };

  const items: { key: MainFilter; label: string; count?: number; icon: React.ReactNode }[] = [
    {
      key: "all",
      label: "All Bookmarks",
      count: bookmarkCount,
      icon: (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0z" />
        </svg>
      ),
    },
    {
      key: "favorites",
      label: "Favorites",
      count: favoriteCount,
      icon: (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
        </svg>
      ),
    },
    {
      key: "recent",
      label: "Recently Added",
      count: todayCount,
      icon: (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
        </svg>
      ),
    },
  ];

  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => (
        <button
          key={item.key}
          onClick={() => handleClick(item.key)}
          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
            activeFilter === item.key
              ? "bg-[#f5f5f4] text-[#1c1917]"
              : "text-[#78716c] hover:bg-[#fafaf9] hover:text-[#1c1917]"
          }`}
        >
          <span className="flex items-center gap-2.5">
            {item.icon}
            {item.label}
          </span>
          {item.count !== undefined && (
            <span className="text-xs text-[#a8a29e]">{item.count}</span>
          )}
        </button>
      ))}

      {/* Tags section */}
      {allTags.length > 0 && (
        <>
          <hr className="my-2 border-[#e7e5e4]" />
          <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#a8a29e]">Tags</p>
          {allTags.map((tag) => {
            const isActive = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                onClick={() => onToggleTag(tag)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#f5f5f4] text-[#1c1917]"
                    : "text-[#78716c] hover:bg-[#fafaf9] hover:text-[#1c1917]"
                }`}
              >
                <span className="text-base leading-none">#</span>
                {tag}
                {isActive && (
                  <svg className="ml-auto h-4 w-4 text-[#1c1917]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                )}
              </button>
            );
          })}
        </>
      )}

    </nav>
  );
}

export default function BookmarkList({ userId, firstName }: { userId: string; firstName: string }) {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<MainFilter>("all");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const bcRef = useRef<BroadcastChannel | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Derived counts
  const favoriteCount = bookmarks.filter((b) => b.is_favorite).length;
  const todayCount = bookmarks.filter((b) => isToday(b.created_at)).length;
  const allTags = [...new Set(bookmarks.flatMap((b) => b.tags || []))].sort();

  // Filter bookmarks
  let filtered = bookmarks;
  if (activeFilter === "favorites") filtered = filtered.filter((b) => b.is_favorite);
  if (activeFilter === "recent") filtered = filtered.filter((b) => isToday(b.created_at));
  if (selectedTags.length > 0) {
    filtered = filtered.filter((b) => selectedTags.some((tag) => b.tags?.includes(tag)));
  }

  // Then search
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    filtered = filtered.filter(
      (b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)
    );
  }

  const fetchBookmarks = useCallback(() => {
    const supabase = createClient();
    supabase
      .from("bookmarks")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setBookmarks(data);
      });
  }, [userId]);

  useEffect(() => {
    fetchBookmarks();

    const bc = new BroadcastChannel(CHANNEL_NAME);
    bcRef.current = bc;

    bc.onmessage = (event) => {
      const { type, bookmark, bookmarkId } = event.data;
      if (type === "INSERT") {
        setBookmarks((prev) => {
          if (prev.some((b) => b.id === bookmark.id)) return prev;
          return [bookmark, ...prev];
        });
      } else if (type === "DELETE") {
        setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId));
      }
    };

    const supabase = createClient();
    const channel = supabase
      .channel("bookmarks-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "bookmarks", filter: `user_id=eq.${userId}` },
        (payload) => {
          const newBookmark = payload.new as Bookmark;
          setBookmarks((prev) => {
            if (prev.some((b) => b.id === newBookmark.id)) return prev;
            return [newBookmark, ...prev];
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "bookmarks", filter: `user_id=eq.${userId}` },
        (payload) => {
          setBookmarks((prev) => prev.filter((b) => b.id !== payload.old.id));
        }
      )
      .subscribe();

    const pollInterval = setInterval(fetchBookmarks, 5000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") fetchBookmarks();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      bc.close();
      bcRef.current = null;
      supabase.removeChannel(channel);
      clearInterval(pollInterval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [userId, fetchBookmarks]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape" && document.activeElement === searchInputRef.current) {
        setSearchQuery("");
        searchInputRef.current?.blur();
      }
    };
    const handleToggleSidebar = () => setSidebarOpen((prev) => !prev);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("toggle-sidebar", handleToggleSidebar);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("toggle-sidebar", handleToggleSidebar);
    };
  }, []);

  const handleAdd = (bookmark: Bookmark) => {
    setBookmarks((prev) => [bookmark, ...prev]);
    bcRef.current?.postMessage({ type: "INSERT", bookmark });
  };

  const handleUpdate = (updated: Bookmark) => {
    setBookmarks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const handleToggleFavorite = (id: string) => {
    setBookmarks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, is_favorite: !b.is_favorite } : b))
    );
  };

  const handleDelete = (bookmarkId: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId));
    bcRef.current?.postMessage({ type: "DELETE", bookmarkId });
  };


  const displayName = firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase();

  // Empty state messages per filter
  const getEmptyState = () => {
    if (bookmarks.length === 0) {
      return { title: "No bookmarks yet", subtitle: "Click New Bookmark to save your first link." };
    }
    if (searchQuery.trim() && filtered.length === 0) {
      return { title: "No results found", subtitle: "Try a different search term." };
    }
    if (activeFilter === "favorites") {
      return { title: "No favorites yet", subtitle: "Star bookmarks to add them here." };
    }
    if (activeFilter === "recent") {
      return { title: "No bookmarks added today", subtitle: "Bookmarks you save today will appear here." };
    }
    if (selectedTags.length > 0) {
      return { title: "No bookmarks with selected tags", subtitle: "Tag your bookmarks via the Edit button." };
    }
    return { title: "No results found", subtitle: "Try a different search term." };
  };

  const handleToggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const sidebarProps = {
    activeFilter,
    setActiveFilter,
    selectedTags,
    onToggleTag: handleToggleTag,
    bookmarkCount: bookmarks.length,
    favoriteCount,
    todayCount,
    allTags,
  };

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-[#e7e5e4] bg-white p-4 overflow-y-auto">
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 bg-white border-r border-[#e7e5e4] p-4 overflow-y-auto shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1c1917]">Menu</span>
              <button
                onClick={() => setSidebarOpen(false)}
                className="rounded-md p-1 text-[#a8a29e] hover:text-[#78716c] cursor-pointer"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <SidebarContent {...sidebarProps} />
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {/* Header row */}
        <div className="mb-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#1c1917]">
                  {displayName}&apos;s Bookmarks
                </h2>
                <p className="text-xs text-[#a8a29e]">
                  Total: {bookmarks.length}
                  <span className="mx-1.5">|</span>
                  Favorites: {favoriteCount}
                  <span className="mx-1.5">|</span>
                  Today: {todayCount}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1c1917] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#292524] transition-colors cursor-pointer"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New Bookmark</span>
            </button>
          </div>

          {/* Search bar */}
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a8a29e]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607z" />
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search bookmarks…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-[#e7e5e4] bg-white py-2 pl-9 pr-9 text-sm text-[#1c1917] placeholder-[#a8a29e] outline-none transition-colors focus:border-[#a8a29e] focus:ring-2 focus:ring-[#e7e5e4]"
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(""); searchInputRef.current?.focus(); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#a8a29e] hover:text-[#78716c] cursor-pointer"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Bookmark grid or empty state */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#d6d3d1] bg-white py-16 text-center">
            <svg className="mb-3 h-10 w-10 text-[#d6d3d1]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0z" />
            </svg>
            <p className="text-sm font-medium text-[#78716c]">{getEmptyState().title}</p>
            <p className="mt-1 text-xs text-[#a8a29e]">{getEmptyState().subtitle}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((bookmark) => (
              <BookmarkItem
                key={bookmark.id}
                bookmark={bookmark}
                onDelete={handleDelete}
                onUpdate={handleUpdate}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>
        )}

        {/* Modal */}
        {showModal && (
          <AddBookmarkForm
            userId={userId}
            onAdd={handleAdd}
            onClose={() => setShowModal(false)}
          />
        )}
      </main>
    </div>
  );
}
