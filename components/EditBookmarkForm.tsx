"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Bookmark } from "@/types/bookmark";

export default function EditBookmarkForm({
  bookmark,
  onUpdate,
  onClose,
}: {
  bookmark: Bookmark;
  onUpdate: (updated: Bookmark) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(bookmark.title);
  const [url, setUrl] = useState(bookmark.url);
  const [description, setDescription] = useState(bookmark.description ?? "");
  const [tags, setTags] = useState<string[]>(bookmark.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const addTag = () => {
    const tag = tagInput.trim().toLowerCase().replace(/^#/, "");
    if (tag && !tags.includes(tag)) {
      setTags([...tags, tag]);
    }
    setTagInput("");
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag();
    }
    if (e.key === "Backspace" && !tagInput && tags.length > 0) {
      setTags(tags.slice(0, -1));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!url.trim() || !title.trim()) {
      setError("Title and URL are required.");
      return;
    }

    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      setError("URL must start with http:// or https://");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("bookmarks")
      .update({
        title: title.trim(),
        url: url.trim(),
        description: description.trim() || null,
        tags: tags.length > 0 ? tags : null,
      })
      .eq("id", bookmark.id);
    setLoading(false);

    if (updateError) {
      if (updateError.message.includes("bookmarks_user_title_unique")) {
        setError("You already have a bookmark with this title. Please use a different title.");
      } else if (updateError.message.includes("unique")) {
        setError("A bookmark with this information already exists.");
      } else {
        setError("Failed to update bookmark. Please try again.");
      }
      return;
    }

    onUpdate({
      ...bookmark,
      title: title.trim(),
      url: url.trim(),
      description: description.trim() || undefined,
      tags: tags.length > 0 ? tags : undefined,
    });

    onClose();
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-md mx-4 rounded-xl border border-[#e7e5e4] bg-white shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#f5f5f4]">
          <h2 className="text-sm font-semibold text-[#1c1917]">Edit bookmark</h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-[#a8a29e] hover:text-[#78716c] hover:bg-[#f5f5f4] transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
          <div>
            <label htmlFor="edit-title" className="block text-xs font-medium text-[#78716c] mb-1.5">
              Title
            </label>
            <input
              id="edit-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              className="w-full rounded-lg border border-[#e7e5e4] px-3 py-2 text-sm text-[#1c1917] placeholder-[#d6d3d1] focus:border-[#a8a29e] focus:ring-1 focus:ring-[#a8a29e] focus:outline-none transition-colors"
            />
          </div>
          <div>
            <label htmlFor="edit-url" className="block text-xs font-medium text-[#78716c] mb-1.5">
              URL
            </label>
            <input
              id="edit-url"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded-lg border border-[#e7e5e4] px-3 py-2 text-sm text-[#1c1917] placeholder-[#d6d3d1] focus:border-[#a8a29e] focus:ring-1 focus:ring-[#a8a29e] focus:outline-none transition-colors"
            />
          </div>
          <div>
            <label htmlFor="edit-description" className="block text-xs font-medium text-[#78716c] mb-1.5">
              Description <span className="text-[#a8a29e]">(optional)</span>
            </label>
            <input
              id="edit-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cloud-based UI/UX design tool"
              className="w-full rounded-lg border border-[#e7e5e4] px-3 py-2 text-sm text-[#1c1917] placeholder-[#d6d3d1] focus:border-[#a8a29e] focus:ring-1 focus:ring-[#a8a29e] focus:outline-none transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#78716c] mb-1.5">
              Tags <span className="text-[#a8a29e]">(optional)</span>
            </label>
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#e7e5e4] px-3 py-2 focus-within:border-[#a8a29e] focus-within:ring-1 focus-within:ring-[#a8a29e] transition-colors">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded bg-[#f5f5f4] px-2 py-0.5 text-xs font-medium text-[#44403c]"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => setTags(tags.filter((t) => t !== tag))}
                    className="text-[#a8a29e] hover:text-[#78716c] cursor-pointer"
                  >
                    &times;
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                onBlur={addTag}
                placeholder={tags.length === 0 ? "Type and press Enter…" : ""}
                className="min-w-[80px] flex-1 text-sm text-[#1c1917] placeholder-[#d6d3d1] outline-none bg-transparent"
              />
            </div>
          </div>
          {error && (
            <p className="text-xs text-[#ef4444]">{error}</p>
          )}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#78716c] hover:bg-[#f5f5f4] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-[#1c1917] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#292524] transition-colors cursor-pointer disabled:opacity-40"
            >
              {loading ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
