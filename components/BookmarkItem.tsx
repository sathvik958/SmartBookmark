"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Bookmark } from "@/types/bookmark";
import EditBookmarkForm from "./EditBookmarkForm";

function getFaviconUrl(url: string) {
  try {
    const hostname = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${hostname}&sz=64`;
  } catch {
    return null;
  }
}

function getHostname(url: string) {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return url;
  }
}

function getRelativeDate(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfDate.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Saved Today";
  if (diffDays === 1) return "Saved yesterday";
  return `Saved ${diffDays} days ago`;
}

export default function BookmarkItem({
  bookmark,
  onDelete,
  onUpdate,
  onToggleFavorite,
}: {
  bookmark: Bookmark;
  onDelete: (id: string) => void;
  onUpdate: (updated: Bookmark) => void;
  onToggleFavorite: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    setError("");
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("bookmarks").delete().eq("id", bookmark.id);
    if (deleteError) {
      setError("Failed to delete bookmark. Please try again.");
      return;
    }
    onDelete(bookmark.id);
  };

  const handleFavorite = async () => {
    setError("");
    onToggleFavorite(bookmark.id);
    const supabase = createClient();
    const { error: favError } = await supabase
      .from("bookmarks")
      .update({ is_favorite: !bookmark.is_favorite })
      .eq("id", bookmark.id);
    if (favError) {
      onToggleFavorite(bookmark.id);
      setError("Failed to update favorite. Please try again.");
    }
  };

  const favicon = getFaviconUrl(bookmark.url);
  const hostname = getHostname(bookmark.url);

  return (
    <>
      <div className="flex flex-col justify-between rounded-xl bg-white border border-[#e7e5e4] hover:border-[#d6d3d1] hover:shadow-sm transition-all p-4 min-h-[200px]">
        {/* Top section */}
        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-2xl font-semibold text-[#1c1917] leading-snug line-clamp-2 capitalize">
              {bookmark.title}
            </h3>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#f5f5f4]">
              {favicon ? (
                <img src={favicon} alt="" className="h-8 w-8 rounded" />
              ) : (
                <svg className="h-6 w-6 text-[#a8a29e]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244" />
                </svg>
              )}
            </div>
          </div>

          {/* Hostname */}
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#a8a29e]">
            <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0 1 21 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0 1 12 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 0 1 3 12c0-1.605.42-3.113 1.157-4.418" />
            </svg>
            <span className="truncate">{hostname}</span>
          </div>

          {/* Description */}
          {bookmark.description && (
            <p className="mt-1 text-sm text-[#78716c] line-clamp-2">{bookmark.description}</p>
          )}

          {/* Tags */}
          {bookmark.tags && bookmark.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {bookmark.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-block rounded bg-[#f5f5f4] px-2 py-0.5 text-xs font-medium text-[#44403c]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Relative date */}
          <p className="mt-2 text-xs text-[#a8a29e]">{getRelativeDate(bookmark.created_at)}</p>
        </div>

        {/* Error message */}
        {error && (
          <p className="mt-2 rounded-md bg-[#fef2f2] px-2 py-1.5 text-xs text-[#ef4444]">{error}</p>
        )}

        {/* Bottom section: actions */}
        <div className="mt-3 flex items-center justify-between border-t border-[#f5f5f4] pt-3">
          <div className="flex items-center gap-1">
            <a
              href={bookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-[#44403c] hover:bg-[#f5f5f4] transition-colors"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
              </svg>
              Visit
            </a>
            <button
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-[#44403c] hover:bg-[#f5f5f4] transition-colors cursor-pointer"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
              </svg>
              Edit
            </button>
            <button
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-[#a8a29e] hover:text-[#ef4444] hover:bg-[#fef2f2] transition-colors cursor-pointer"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
              </svg>
              Remove
            </button>
          </div>
          <button
            onClick={handleFavorite}
            className="rounded-md p-1.5 transition-colors cursor-pointer hover:bg-[#fef3c7]"
            title={bookmark.is_favorite ? "Remove from favorites" : "Add to favorites"}
          >
            {bookmark.is_favorite ? (
              <svg className="h-4 w-4 text-[#f59e0b]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z" />
              </svg>
            ) : (
              <svg className="h-4 w-4 text-[#d6d3d1] hover:text-[#f59e0b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {editing && (
        <EditBookmarkForm
          bookmark={bookmark}
          onUpdate={onUpdate}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
