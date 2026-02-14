# Architecture & Codebase Guide

A walkthrough of the Smart Bookmark codebase for new contributors. Read this before diving into the code.

---

## Table of Contents

1. [High-Level Overview](#1-high-level-overview)
2. [How Next.js App Router Works Here](#2-how-nextjs-app-router-works-here)
3. [Server Components vs Client Components](#3-server-components-vs-client-components)
4. [Authentication Flow (Step by Step)](#4-authentication-flow-step-by-step)
5. [Supabase Client Setup (Three Variants)](#5-supabase-client-setup-three-variants)
6. [Middleware — Session Refresh](#6-middleware--session-refresh)
7. [Database Schema & Row Level Security](#7-database-schema--row-level-security)
8. [Real-Time Sync Architecture](#8-real-time-sync-architecture)
9. [Component Breakdown](#9-component-breakdown)
10. [Data Flow Diagrams](#10-data-flow-diagrams)
11. [Styling Approach](#11-styling-approach)
12. [Key Patterns & Conventions](#12-key-patterns--conventions)
13. [Common Gotchas](#13-common-gotchas)

---

## 1. High-Level Overview

```
┌────────────┐       ┌──────────────┐       ┌──────────────────┐
│  Browser   │◄─────►│  Next.js     │◄─────►│    Supabase      │
│  (React)   │       │  Server      │       │  - Auth          │
│            │       │  (Vercel)    │       │  - PostgreSQL    │
│            │◄──────────────────────────────│  - Realtime      │
└────────────┘  Realtime WebSocket  └──────────────────┘
```

- **Next.js** serves pages and handles the OAuth callback on the server.
- **Supabase** provides the database, authentication (Google OAuth), and real-time WebSocket events.
- The browser connects directly to Supabase for CRUD operations and real-time subscriptions. All data access is protected by Row Level Security — even if someone crafts a raw request, Supabase only returns rows belonging to the authenticated user.

---

## 2. How Next.js App Router Works Here

The project uses the **App Router** (`app/` directory), not the Pages Router.

```
app/
├── layout.tsx              ← Root layout (wraps every page)
├── page.tsx                ← Route: /
├── globals.css             ← Global CSS
├── auth/
│   └── callback/
│       └── route.ts        ← API Route: GET /auth/callback
└── dashboard/
    └── page.tsx            ← Route: /dashboard
```

**Key concepts:**

| File | What it is | Runs on |
|---|---|---|
| `layout.tsx` | Wraps child pages with `<html>`, `<body>`, and font config | Server |
| `page.tsx` | A page component rendered at that URL segment | Server |
| `route.ts` | An API Route handler (like Express endpoints) | Server |

- `app/page.tsx` renders at `/`
- `app/dashboard/page.tsx` renders at `/dashboard`
- `app/auth/callback/route.ts` is a **Route Handler** — it responds to `GET /auth/callback` and is not a page. It runs server-side only.

---

## 3. Server Components vs Client Components

This is the most important concept to understand in this codebase.

### Server Components (default)

Files **without** `"use client"` at the top. They run on the server during request time.

| File | Why it's a Server Component |
|---|---|
| `app/page.tsx` | Checks auth session on the server, redirects if logged in |
| `app/dashboard/page.tsx` | Reads user data from cookies, passes it as props to client components |
| `app/layout.tsx` | Static layout wrapper, no interactivity needed |

**What Server Components can do:**
- `await` async operations directly (no `useEffect` needed)
- Access cookies via `cookies()` from `next/headers`
- Call `redirect()` for server-side redirects
- Pass data as props to Client Components

**What they cannot do:**
- Use hooks (`useState`, `useEffect`, etc.)
- Attach event handlers (`onClick`, etc.)
- Access browser APIs (`window`, `document`)

### Client Components

Files that start with `"use client"`. They run in the browser.

Every file in `components/` is a Client Component because they all need interactivity:

| Component | Why it needs `"use client"` |
|---|---|
| `SignInButton.tsx` | `onClick` handler to trigger OAuth |
| `SignOutButton.tsx` | `onClick` + `useRouter` for navigation |
| `ProfileMenu.tsx` | `useState` for dropdown, `useEffect` for outside-click |
| `BookmarkList.tsx` | `useState`, `useEffect`, Supabase subscriptions, BroadcastChannel |
| `BookmarkItem.tsx` | `useState` for edit modal, click handlers |
| `AddBookmarkForm.tsx` | Form state, submission handler |
| `EditBookmarkForm.tsx` | Form state, submission handler |
| `SidebarToggle.tsx` | Dispatches a custom DOM event |

### The Server → Client Boundary

Look at `app/dashboard/page.tsx` to see how data crosses the boundary:

```tsx
// SERVER COMPONENT — runs on the server
export default async function Dashboard() {
  const supabase = await createClient();                    // server client (uses cookies)
  const { data: { user } } = await supabase.auth.getUser(); // read session from cookie

  if (!user) redirect("/");                                 // server-side redirect

  return (
    <BookmarkList
      userId={user.id}                                      // ← pass server data as props
      firstName={user.user_metadata?.full_name?.split(" ")[0] ?? ""}
    />
  );
}
```

The server reads the session, then passes `userId` and `firstName` as plain strings to the Client Component. The client never needs to call `getUser()` itself — it receives the user info from the server.

---

## 4. Authentication Flow (Step by Step)

```
 User         Browser          Next.js Server       Supabase         Google
  │              │                    │                 │                │
  │─ Click ─────►│                    │                 │                │
  │  "Sign In"   │                    │                 │                │
  │              │── signInWithOAuth ─►│                 │                │
  │              │                    │                 │                │
  │              │◄── Redirect URL ───│                 │                │
  │              │                    │                 │                │
  │              │─────────── Redirect to Google ──────────────────────►│
  │              │                    │                 │                │
  │              │◄────────── Google redirects back ────────────────────│
  │              │   to Supabase callback               │                │
  │              │                    │                 │                │
  │              │◄──── Supabase redirects ─────────────│                │
  │              │   to /auth/callback?code=xxx         │                │
  │              │                    │                 │                │
  │              │── GET /auth/callback ──────────────►│                 │
  │              │                    │── exchangeCode ─►│              │
  │              │                    │◄── Session ──────│              │
  │              │                    │  (sets cookies)  │                │
  │              │◄── Redirect /dashboard ────────────│                 │
  │              │                    │                 │                │
  │              │── GET /dashboard ──►│                 │                │
  │              │                    │── getUser() ────►│              │
  │              │                    │  (via cookies)   │                │
  │              │◄── Dashboard HTML ─│                 │                │
```

### Key files in order:

1. **`components/SignInButton.tsx`** — Calls `supabase.auth.signInWithOAuth({ provider: "google" })` with `redirectTo` pointing to `/auth/callback`. This tells Supabase where to send the user after Google authenticates them.

2. **`app/auth/callback/route.ts`** — A Route Handler that receives the `?code=` query parameter. It calls `supabase.auth.exchangeCodeForSession(code)` which sets auth cookies on the response. Then redirects to `/dashboard`.

3. **`middleware.ts`** → **`lib/supabase/middleware.ts`** — Runs on every request. Calls `supabase.auth.getUser()` which refreshes the session cookie if it's about to expire.

4. **`app/dashboard/page.tsx`** — Server Component that reads the user from the refreshed session. If no user, redirects to `/`. Otherwise renders the dashboard.

### Sign Out

`ProfileMenu.tsx` and `SignOutButton.tsx` both call:

```tsx
await supabase.auth.signOut();  // clears session cookies
router.push("/");               // client-side redirect to landing
```

---

## 5. Supabase Client Setup (Three Variants)

There are three Supabase client factories because Next.js has three execution contexts, each with different cookie access:

### `lib/supabase/client.ts` — Browser Client

```tsx
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

- Used in **Client Components** (`"use client"` files)
- Reads/writes cookies automatically via the browser
- Used for: CRUD operations, real-time subscriptions, OAuth triggers, sign out

### `lib/supabase/server.ts` — Server Client

```tsx
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(/* ... */, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Server Components can't set cookies — middleware handles it
        }
      },
    },
  });
}
```

- Used in **Server Components** and **Route Handlers**
- Reads cookies from the incoming request via `next/headers`
- The `try/catch` in `setAll` is intentional — Server Components are read-only, but Route Handlers can set cookies. The middleware handles session refresh.

### `lib/supabase/middleware.ts` — Middleware Client

```tsx
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: request.headers } });

  const supabase = createServerClient(/* ... */, {
    cookies: {
      getAll() { return request.cookies.getAll(); },
      setAll(cookiesToSet) {
        // Set on both the request (for downstream) and response (for browser)
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: request.headers } });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  await supabase.auth.getUser();  // triggers session refresh if needed
  return response;
}
```

- Runs in **Next.js Middleware** (edge runtime, before every request)
- Has read/write access to both request and response cookies
- The `getUser()` call is the important part — if the JWT is expired, Supabase refreshes it and calls `setAll` with new cookies

### Why three clients?

| Context | Can read cookies? | Can write cookies? | Which client? |
|---|---|---|---|
| Browser | Yes (automatic) | Yes (automatic) | `client.ts` |
| Server Component | Yes | No | `server.ts` |
| Route Handler | Yes | Yes | `server.ts` |
| Middleware | Yes | Yes | `middleware.ts` |

---

## 6. Middleware — Session Refresh

**`middleware.ts`** is the entry point:

```tsx
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
```

**What the matcher does:** Runs the middleware on every request **except** static assets (images, JS bundles, etc.). This is a performance optimization — there's no point refreshing auth cookies for a CSS file request.

**What `updateSession` does:** Creates a Supabase server client, calls `getUser()`, and if the session JWT is expired, Supabase automatically refreshes it and writes updated cookies to the response. This keeps the user logged in across requests without them re-authenticating.

---

## 7. Database Schema & Row Level Security

### The `bookmarks` table

```sql
CREATE TABLE bookmarks (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  url         TEXT NOT NULL,
  title       TEXT NOT NULL,
  description TEXT,
  is_favorite BOOLEAN DEFAULT false,
  tags        TEXT[],
  created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);
```

| Column | Purpose |
|---|---|
| `id` | Auto-generated UUID primary key |
| `user_id` | Links to `auth.users` — Supabase manages this table automatically |
| `url` | The bookmark URL |
| `title` | Display name |
| `description` | Optional description text |
| `is_favorite` | Star/unstar toggle |
| `tags` | PostgreSQL text array (`TEXT[]`) for tag-based filtering |
| `created_at` | Auto-set timestamp |

### Row Level Security (RLS)

RLS is PostgreSQL's built-in authorization. It means every query is filtered at the database level — even if someone bypasses the UI and calls the Supabase API directly, they can only see their own data.

```sql
-- Every SELECT is filtered: only return rows where user_id matches the JWT
CREATE POLICY "Users can view own bookmarks"
  ON bookmarks FOR SELECT USING (auth.uid() = user_id);

-- INSERT only allowed if the user_id in the new row matches the JWT
CREATE POLICY "Users can insert own bookmarks"
  ON bookmarks FOR INSERT WITH CHECK (auth.uid() = user_id);

-- UPDATE only allowed on own rows
CREATE POLICY "Users can update own bookmarks"
  ON bookmarks FOR UPDATE USING (auth.uid() = user_id);

-- DELETE only allowed on own rows
CREATE POLICY "Users can delete own bookmarks"
  ON bookmarks FOR DELETE USING (auth.uid() = user_id);
```

`auth.uid()` is a Supabase function that extracts the user ID from the JWT token sent with every request. The browser client automatically includes the JWT in headers.

### TypeScript type

```typescript
// types/bookmark.ts
export interface Bookmark {
  id: string;
  user_id: string;
  url: string;
  title: string;
  description?: string;
  is_favorite?: boolean;
  tags?: string[];
  created_at: string;
}
```

---

## 8. Real-Time Sync Architecture

The app uses three layers to ensure bookmarks stay in sync across tabs:

```
┌─────────────────────────────────────────────────────────────┐
│                    BookmarkList.tsx                          │
│                                                             │
│  Layer 1: Supabase Realtime ──────────────────────────────  │
│  ├── Subscribes to INSERT/DELETE on bookmarks table         │
│  ├── Filtered by user_id (only own events)                  │
│  └── Updates React state on event                           │
│                                                             │
│  Layer 2: BroadcastChannel API ───────────────────────────  │
│  ├── Same-origin cross-tab messaging (no server needed)     │
│  ├── On local add/delete, broadcasts to other tabs          │
│  └── Other tabs receive and update state                    │
│                                                             │
│  Layer 3: Polling + Visibility ───────────────────────────  │
│  ├── Fetches all bookmarks every 5 seconds                  │
│  └── Re-fetches when tab regains focus (visibilitychange)   │
│                                                             │
│  Deduplication ───────────────────────────────────────────  │
│  └── Before inserting: if (prev.some(b => b.id === id))     │
│      return prev  ← prevents duplicates from multiple       │
│      sync sources firing for the same event                 │
└─────────────────────────────────────────────────────────────┘
```

### Why three layers?

| Layer | Strength | Weakness |
|---|---|---|
| Supabase Realtime | Works across devices/browsers | Can miss events during reconnection |
| BroadcastChannel | Instant, zero latency | Same browser only |
| Polling | Guaranteed eventual consistency | 5-second delay |

### Supabase Realtime subscription (simplified):

```tsx
const channel = supabase
  .channel("bookmarks-realtime")
  .on("postgres_changes",
    { event: "INSERT", schema: "public", table: "bookmarks", filter: `user_id=eq.${userId}` },
    (payload) => {
      setBookmarks(prev => {
        if (prev.some(b => b.id === payload.new.id)) return prev; // dedupe
        return [payload.new as Bookmark, ...prev];
      });
    }
  )
  .on("postgres_changes",
    { event: "DELETE", schema: "public", table: "bookmarks", filter: `user_id=eq.${userId}` },
    (payload) => {
      setBookmarks(prev => prev.filter(b => b.id !== payload.old.id));
    }
  )
  .subscribe();
```

### BroadcastChannel usage:

```tsx
// On mount — listen for messages from other tabs
const bc = new BroadcastChannel("bookmarks-sync");
bc.onmessage = (event) => {
  if (event.data.type === "INSERT") { /* add to state */ }
  if (event.data.type === "DELETE") { /* remove from state */ }
};

// After a local add
bcRef.current?.postMessage({ type: "INSERT", bookmark });

// After a local delete
bcRef.current?.postMessage({ type: "DELETE", bookmarkId });
```

### Cleanup on unmount:

```tsx
return () => {
  bc.close();
  supabase.removeChannel(channel);
  clearInterval(pollInterval);
  document.removeEventListener("visibilitychange", handleVisibility);
};
```

---

## 9. Component Breakdown

### Component tree

```
app/layout.tsx (Server)
└── app/page.tsx (Server) ─── Landing page
│   └── SignInButton (Client)
│
└── app/dashboard/page.tsx (Server) ─── Dashboard
    ├── SidebarToggle (Client)
    ├── ProfileMenu (Client)
    └── BookmarkList (Client)
        ├── SidebarContent (local function, not exported)
        ├── AddBookmarkForm (Client) ─── modal
        └── BookmarkItem (Client) ─── one per bookmark
            └── EditBookmarkForm (Client) ─── modal
```

### Component responsibilities

**`BookmarkList.tsx`** — The main orchestrator. Manages:
- Bookmark state (`useState<Bookmark[]>`)
- All three sync layers (Realtime, BroadcastChannel, polling)
- Search query state
- Filter state (all / favorites / recent)
- Tag selection state
- Sidebar (desktop fixed + mobile overlay)
- Keyboard shortcuts (Ctrl+K for search)
- Modal toggling for AddBookmarkForm

**`BookmarkItem.tsx`** — A single bookmark card. Handles:
- Delete action (calls Supabase, then `onDelete` callback)
- Favorite toggle (optimistic update, then Supabase call, rollback on error)
- Opens EditBookmarkForm modal
- Displays favicon via Google's favicon service: `https://www.google.com/s2/favicons?domain=${hostname}&sz=64`
- Shows relative date ("Saved Today", "Saved 2 days ago")

**`AddBookmarkForm.tsx`** / **`EditBookmarkForm.tsx`** — Modal forms with:
- Title + URL (required) + Description + Tags (optional)
- Client-side validation (URL must start with `http://` or `https://`)
- Tag input with Enter/comma to add, Backspace to remove last
- Duplicate title error handling

**`ProfileMenu.tsx`** — User avatar dropdown with:
- Outside-click detection via `useRef` + `useEffect`
- Shows name + email
- Sign out action

**`SidebarToggle.tsx`** — Mobile hamburger menu. Communicates with `BookmarkList` via a custom DOM event:
```tsx
// SidebarToggle dispatches:
window.dispatchEvent(new CustomEvent("toggle-sidebar"));

// BookmarkList listens:
window.addEventListener("toggle-sidebar", () => setSidebarOpen(prev => !prev));
```
This avoids prop drilling through the server component (`dashboard/page.tsx`).

---

## 10. Data Flow Diagrams

### Adding a bookmark

```
User fills form → Submit
        │
        ▼
AddBookmarkForm: supabase.from("bookmarks").insert({...}).select().single()
        │
        ├── On success: calls onAdd(data) → BookmarkList prepends to state
        │                calls onClose()   → modal closes
        │                bc.postMessage()  → notifies other tabs
        │
        ├── Supabase Realtime fires INSERT event
        │   └── Other tabs/devices receive it → state update (with dedupe check)
        │
        └── On error: shows inline error message
```

### Deleting a bookmark

```
User clicks "Remove"
        │
        ▼
BookmarkItem: supabase.from("bookmarks").delete().eq("id", bookmark.id)
        │
        ├── On success: calls onDelete(id) → BookmarkList removes from state
        │                bc.postMessage()  → notifies other tabs
        │
        ├── Supabase Realtime fires DELETE event
        │   └── Other tabs/devices receive it → state update
        │
        └── On error: shows inline error on the card
```

### Toggling favorite (optimistic update pattern)

```
User clicks star icon
        │
        ▼
1. Immediately update local state (optimistic) → UI reflects change instantly
2. Call supabase.from("bookmarks").update({ is_favorite: !current })
        │
        ├── On success: done (state already correct)
        └── On error: revert local state (toggle back) + show error
```

---

## 11. Styling Approach

### Tailwind CSS v4

The project uses Tailwind v4 with the `@tailwindcss/postcss` plugin. Styles are applied as utility classes directly in JSX.

**Color palette:** Warm stone/gray from Tailwind's stone scale:

| Hex | Usage |
|---|---|
| `#1c1917` | Primary text, buttons (stone-950) |
| `#292524` | Button hover (stone-900) |
| `#44403c` | Secondary text (stone-700) |
| `#78716c` | Muted text (stone-500) |
| `#a8a29e` | Placeholder text, icons (stone-400) |
| `#d6d3d1` | Borders, disabled (stone-300) |
| `#e7e5e4` | Light borders (stone-200) |
| `#f5f5f4` | Backgrounds, hover (stone-100) |
| `#fafaf9` | Page background (stone-50) |

### Custom animations (globals.css)

Two CSS keyframe animations are defined:

- **`animate-modal-in`** — Scale up + fade in (used on modal dialogs)
- **`animate-fade-in`** — Simple fade in (used on backdrops and dropdowns)

### Font

Geist Sans loaded via `next/font/google` in `layout.tsx`. Applied as a CSS variable `--font-geist-sans`.

---

## 12. Key Patterns & Conventions

### Pattern: Server reads auth, client handles interaction

The dashboard page reads the user session on the server and passes simple props down:

```tsx
// Server: read once, pass down
const { data: { user } } = await supabase.auth.getUser();
<BookmarkList userId={user.id} firstName={...} />

// Client: receive as props, never call getUser()
export default function BookmarkList({ userId, firstName }) { ... }
```

### Pattern: Callbacks bubble up from children

```
BookmarkList (owns state)
  ├── onAdd     ← AddBookmarkForm calls this
  ├── onDelete  ← BookmarkItem calls this
  ├── onUpdate  ← EditBookmarkForm (via BookmarkItem) calls this
  └── onToggleFavorite ← BookmarkItem calls this
```

State is managed in one place (`BookmarkList`). Children receive callbacks to signal changes.

### Pattern: Custom events for cross-component communication

`SidebarToggle` lives in the header (rendered by the server component). `BookmarkList` manages sidebar state. They can't share React state directly because a server component sits between them.

Solution: DOM custom events.

```tsx
// SidebarToggle.tsx
window.dispatchEvent(new CustomEvent("toggle-sidebar"));

// BookmarkList.tsx
window.addEventListener("toggle-sidebar", handler);
```

### Pattern: Optimistic updates

For the favorite toggle, the UI updates immediately before the API call completes. If the API fails, the change is reverted. This makes the app feel instant.

---

## 13. Common Gotchas

### 1. Don't call `supabase.auth.getUser()` in Client Components

Use it in Server Components (via the server client). In Client Components, receive the user data as props from the parent server component.

### 2. The `try/catch` in `server.ts` is intentional

`setAll` throws in Server Components because they can't set cookies. The middleware handles session refresh, so this is safe to ignore.

### 3. Supabase Realtime requires table publication

If real-time stops working, check that the table is published:
```sql
ALTER PUBLICATION supabase_realtime ADD TABLE bookmarks;
```

### 4. RLS blocks all access by default

If you add a new table, it has **no access** until you create RLS policies. Even authenticated users will get empty results.

### 5. The `anon` key is safe to expose

`NEXT_PUBLIC_SUPABASE_ANON_KEY` is meant to be public. It only grants access that RLS policies allow. The `service_role` key (which bypasses RLS) must never be exposed.

### 6. BroadcastChannel is same-origin only

It only syncs tabs on the same domain. For cross-device sync, the app relies on Supabase Realtime and the 5-second polling.

### 7. Environment variables must be prefixed

Next.js only exposes env vars starting with `NEXT_PUBLIC_` to the browser. Without this prefix, the variable is server-only and will be `undefined` in Client Components.
