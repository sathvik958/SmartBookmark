# Smart Bookmark App

A bookmark manager built with Next.js, Supabase, and Google OAuth featuring real-time sync, favorites, tags, search, and Row Level Security.

## Features

- **Google OAuth** — Sign in with Google via Supabase Auth (no email/password)
- **CRUD Bookmarks** — Add, edit, and delete bookmarks with title, URL, optional description, and tags
- **Favorites** — Star bookmarks and filter by favorites
- **Tags** — Organize bookmarks with tags; filter by one or more tags from the sidebar
- **Search** — Filter bookmarks by title or URL (Ctrl+K shortcut)
- **Real-Time Sync** — Changes propagate instantly across browser tabs using Supabase Realtime, BroadcastChannel API, and polling fallback
- **Responsive Design** — Desktop sidebar with mobile overlay; card-based grid layout
- **Favicon Display** — Automatic favicon and hostname extraction for each bookmark
- **Relative Dates** — "Saved Today", "Saved yesterday", "Saved 3 days ago"
- **Keyboard Shortcuts** — Ctrl+K to focus search, Escape to clear

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4
- **Backend / Auth:** Supabase (PostgreSQL, Auth, Realtime)
- **Session Management:** `@supabase/ssr` (cookie-based SSR sessions)
- **Deployment:** Vercel

## Project Structure

```
smart_bookmark/
├── app/
│   ├── layout.tsx                 # Root layout with metadata
│   ├── page.tsx                   # Landing page (Google sign-in)
│   ├── globals.css                # Global styles + animations
│   ├── icon.svg                   # App favicon
│   ├── auth/
│   │   └── callback/route.ts      # OAuth callback handler
│   └── dashboard/
│       └── page.tsx               # Protected dashboard page
├── components/
│   ├── SignInButton.tsx            # Google OAuth sign-in trigger
│   ├── SignOutButton.tsx           # Sign-out button
│   ├── ProfileMenu.tsx            # User profile dropdown
│   ├── SidebarToggle.tsx          # Mobile sidebar toggle
│   ├── BookmarkList.tsx           # Bookmark grid + sidebar + real-time sync
│   ├── BookmarkItem.tsx           # Bookmark card (favicon, actions, favorite)
│   ├── AddBookmarkForm.tsx        # Modal form to add a bookmark
│   └── EditBookmarkForm.tsx       # Modal form to edit a bookmark
├── lib/supabase/
│   ├── client.ts                  # Browser Supabase client
│   ├── server.ts                  # Server Supabase client
│   └── middleware.ts              # Session refresh logic
├── types/
│   └── bookmark.ts                # Bookmark TypeScript interface
├── middleware.ts                   # Next.js middleware (session refresh)
├── next.config.ts
├── package.json
├── tsconfig.json
└── PRD.md
```

## Prerequisites

- Node.js 18+
- A Supabase project
- Google OAuth credentials (Cloud Console)

## Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd smart_bookmark
npm install
```

### 2. Configure Supabase

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Run the following SQL in the Supabase SQL Editor:

```sql
CREATE TABLE bookmarks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  is_favorite BOOLEAN DEFAULT false,
  tags TEXT[],
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX idx_bookmarks_user_id ON bookmarks(user_id);

ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own bookmarks"
  ON bookmarks FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own bookmarks"
  ON bookmarks FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own bookmarks"
  ON bookmarks FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own bookmarks"
  ON bookmarks FOR DELETE USING (auth.uid() = user_id);

ALTER PUBLICATION supabase_realtime ADD TABLE bookmarks;
```

### 3. Configure Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials.
2. Create an OAuth 2.0 Client ID (Web application).
3. Add authorized redirect URI: `https://<your-supabase-project>.supabase.co/auth/v1/callback`
4. In Supabase Dashboard → Authentication → Providers → Google → Enable and paste Client ID / Secret.
5. Add `http://localhost:3000/auth/callback` to Authentication → URL Configuration → Redirect URLs.

### 4. Environment variables

Create `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
```

### 5. Run locally

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

## Deploying to Vercel

1. Push to GitHub.
2. Import the repo in [Vercel](https://vercel.com).
3. Set the two environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. Add the Vercel production URL to:
   - Supabase → Authentication → URL Configuration → Redirect URLs (`https://<your-app>.vercel.app/auth/callback`)
   - Google Cloud Console → Authorized redirect URIs (the Supabase callback URL stays the same)

## Problems Faced

### 1. Supabase SSR Cookie Handling in Server Components

**Problem:** The `@supabase/ssr` package requires a `setAll` cookie handler, but Next.js Server Components are read-only and cannot set cookies. This caused errors when creating the Supabase server client in pages like the dashboard.

**Solution:** Wrapped the `setAll` call in a `try/catch` block in `lib/supabase/server.ts`. The middleware (`middleware.ts`) handles session refresh on every request, so cookies are always kept up-to-date even though Server Components can't set them directly.

### 2. Real-Time Sync Reliability Across Tabs

**Problem:** Supabase Realtime alone was not always reliable for instant cross-tab synchronization — events could be delayed or missed depending on connection state and browser tab visibility.

**Solution:** Implemented a three-layer sync strategy in `BookmarkList.tsx`:
- **Supabase Realtime** — primary channel for INSERT/DELETE events filtered by `user_id`
- **BroadcastChannel API** — instant same-origin cross-tab messaging for actions performed locally
- **Polling (5s) + visibility change listener** — fallback to re-fetch bookmarks periodically and when a tab regains focus

### 3. Duplicate Bookmarks from Concurrent Sync Sources

**Problem:** With multiple sync mechanisms (Realtime + BroadcastChannel + local state update), the same bookmark could be added to state multiple times — once from the local insert and again from the Realtime or BroadcastChannel event.

**Solution:** Added deduplication checks before inserting into state: `if (prev.some((b) => b.id === newBookmark.id)) return prev;` in both the Realtime handler and the BroadcastChannel handler.

### 4. OAuth Callback Origin Detection Behind Proxies

**Problem:** When deployed behind a reverse proxy or on Vercel, `request.url` could contain an incorrect origin (e.g., `http://` instead of `https://`, or an internal hostname), causing the post-login redirect to fail.

**Solution:** In `app/auth/callback/route.ts`, the origin is constructed by checking `x-forwarded-host` and `x-forwarded-proto` headers first, falling back to the `host` header. This ensures the redirect works correctly in both local development and production.
