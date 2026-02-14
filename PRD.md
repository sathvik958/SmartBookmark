# Smart Bookmark App — Product Requirements Document

**Purpose:** This PRD is the single source of truth for building the Smart Bookmark App. Feed this to Claude Code as the development reference.

**Assessment Constraint:** Only implement what is specified below. No extra features.

---

## 1. Project Overview

A simple bookmark manager web app where users sign in with Google, save bookmarks (URL + title), view their private bookmark list in real-time, and delete bookmarks. Deployed on Vercel with a live URL.

---

## 2. Tech Stack (Mandatory — No Substitutions)

| Layer | Technology |
|---|---|
| Framework | **Next.js 14+** (App Router only — NO Pages Router) |
| Auth | **Supabase Auth** (Google OAuth provider only — NO email/password) |
| Database | **Supabase PostgreSQL** |
| Real-time | **Supabase Realtime** (Postgres Changes) |
| Styling | **Tailwind CSS** |
| Deployment | **Vercel** |

---

## 3. Functional Requirements (Exact Mapping)

### FR-1: Google OAuth Sign Up & Login
- Users can sign up and log in **only** via Google OAuth through Supabase Auth.
- No email/password form, no magic link, no other OAuth providers.
- After login, redirect to the bookmarks dashboard.
- Provide a sign-out button on the dashboard.

**Implementation Details:**
- Use `supabase.auth.signInWithOAuth({ provider: 'google' })`.
- Configure Google OAuth in Supabase Dashboard → Authentication → Providers → Google.
- Set redirect URL to `<VERCEL_URL>/auth/callback`.
- Create an API route at `app/auth/callback/route.ts` that exchanges the auth code for a session using `supabase.auth.exchangeCodeForSession(code)`.
- Use Supabase SSR package (`@supabase/ssr`) for cookie-based session management in Next.js App Router.

### FR-2: Add a Bookmark
- A logged-in user can add a bookmark by providing:
  - **URL** (required, must be a valid URL)
  - **Title** (required, non-empty string)
- On submission, the bookmark is inserted into the `bookmarks` table with the user's `user_id`.
- Simple client-side validation: both fields required, URL format check.

### FR-3: Private Bookmarks per User
- Each user can **only** see their own bookmarks.
- User A cannot see, access, or query User B's bookmarks.
- Enforced at the database level via **Row Level Security (RLS)** policies.

**RLS Policies (critical):**
```sql
-- Enable RLS on bookmarks table
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;

-- SELECT: users can only read their own bookmarks
CREATE POLICY "Users can view own bookmarks"
  ON bookmarks FOR SELECT
  USING (auth.uid() = user_id);

-- INSERT: users can only insert bookmarks for themselves
CREATE POLICY "Users can insert own bookmarks"
  ON bookmarks FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- DELETE: users can only delete their own bookmarks
CREATE POLICY "Users can delete own bookmarks"
  ON bookmarks FOR DELETE
  USING (auth.uid() = user_id);
```

### FR-4: Real-Time Bookmark List
- The bookmark list updates in real-time **without page refresh**.
- Test scenario: open the app in two browser tabs → add a bookmark in Tab A → it should appear in Tab B instantly.
- Use Supabase Realtime (Postgres Changes) subscribed to the `bookmarks` table, filtered by `user_id`.

**Implementation Details:**
- Subscribe to `INSERT` and `DELETE` events on the `bookmarks` table.
- Filter subscription: `.on('postgres_changes', { event: '*', schema: 'public', table: 'bookmarks', filter: 'user_id=eq.<current_user_id>' }, callback)`.
- On `INSERT` event: append the new bookmark to the local state.
- On `DELETE` event: remove the bookmark from local state by matching the record's `id`.
- **Important:** Enable Realtime on the `bookmarks` table in Supabase Dashboard → Database → Replication, or via SQL:
  ```sql
  ALTER PUBLICATION supabase_realtime ADD TABLE bookmarks;
  ```

### FR-5: Delete a Bookmark
- Each bookmark has a delete button/icon.
- Clicking delete removes the bookmark from the database.
- The UI updates in real-time (handled by the Realtime subscription from FR-4).
- Users can only delete their own bookmarks (enforced by RLS).

### FR-6: Deploy on Vercel
- The app must be deployed on Vercel with a working live URL.
- Environment variables to set in Vercel:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Ensure the Vercel deployment URL is added to:
  - Supabase Auth → Redirect URLs
  - Google Cloud Console → Authorized redirect URIs

---

## 4. Database Schema

### Table: `bookmarks`

```sql
CREATE TABLE bookmarks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Index for fast queries filtered by user
CREATE INDEX idx_bookmarks_user_id ON bookmarks(user_id);

-- Enable RLS
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;

-- RLS policies (see FR-3 above)
CREATE POLICY "Users can view own bookmarks"
  ON bookmarks FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own bookmarks"
  ON bookmarks FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own bookmarks"
  ON bookmarks FOR DELETE USING (auth.uid() = user_id);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE bookmarks;
```

That's it. **One table only.** Supabase handles the `auth.users` table automatically.

---

## 5. Project Structure

```
smart-bookmark-app/
├── app/
│   ├── layout.tsx              # Root layout with Tailwind, font, metadata
│   ├── page.tsx                # Landing page with Google sign-in button
│   ├── auth/
│   │   └── callback/
│   │       └── route.ts        # OAuth callback handler
│   └── dashboard/
│       └── page.tsx            # Protected page: bookmark list + add form
├── components/
│   ├── BookmarkList.tsx        # Displays bookmarks with real-time subscription
│   ├── BookmarkItem.tsx        # Single bookmark row with delete button
│   ├── AddBookmarkForm.tsx     # Form with URL + title inputs
│   ├── SignInButton.tsx        # Google OAuth sign-in trigger
│   └── SignOutButton.tsx       # Sign-out button
├── lib/
│   ├── supabase/
│   │   ├── client.ts           # Browser Supabase client (createBrowserClient)
│   │   ├── server.ts           # Server Supabase client (createServerClient)
│   │   └── middleware.ts       # Session refresh logic
├── middleware.ts                # Next.js middleware for auth session refresh
├── tailwind.config.ts
├── next.config.js
├── package.json
├── .env.local                  # NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
└── README.md
```

---

## 6. Page & Component Specifications

### 6.1 Landing Page (`app/page.tsx`)
- If user is already authenticated → redirect to `/dashboard`.
- If not authenticated → show app title "Smart Bookmark App" and a "Sign in with Google" button.
- Clean, centered layout. Minimal styling.

### 6.2 Auth Callback (`app/auth/callback/route.ts`)
- Receives the `code` query parameter from Supabase OAuth redirect.
- Exchanges the code for a session.
- Redirects to `/dashboard`.

```typescript
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    const cookieStore = cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { /* cookie handlers */ } }
    )
    await supabase.auth.exchangeCodeForSession(code)
  }

  return NextResponse.redirect(`${origin}/dashboard`)
}
```

### 6.3 Dashboard (`app/dashboard/page.tsx`)
- **Protected route:** If no session, redirect to `/`.
- Layout:
  - Header: App name + user email/name + Sign Out button.
  - Add Bookmark form (URL + Title + Submit button).
  - Bookmark list below the form, ordered by `created_at` descending (newest first).

### 6.4 Middleware (`middleware.ts`)
- Refreshes the Supabase auth session on every request to keep cookies valid.
- Standard Supabase + Next.js middleware pattern using `@supabase/ssr`.

### 6.5 BookmarkList Component
- On mount: fetch existing bookmarks for the user with `supabase.from('bookmarks').select('*').order('created_at', { ascending: false })`.
- Subscribe to Supabase Realtime for `INSERT` and `DELETE` on `bookmarks` table filtered by `user_id`.
- Manage bookmarks in React state, updating on real-time events.
- Cleanup subscription on unmount.

### 6.6 AddBookmarkForm Component
- Two input fields: URL, Title.
- Submit handler: `supabase.from('bookmarks').insert({ url, title, user_id })`.
- Clear form on successful submission.
- Basic validation: both fields required, URL must start with `http://` or `https://`.

### 6.7 BookmarkItem Component
- Displays: title, URL (as clickable link opening in new tab), and a delete button.
- Delete handler: `supabase.from('bookmarks').delete().eq('id', bookmark.id)`.

---

## 7. Auth Flow (Step-by-Step)

1. User clicks "Sign in with Google" → calls `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: '<ORIGIN>/auth/callback' } })`.
2. User is redirected to Google consent screen.
3. Google redirects back to `/auth/callback?code=xxx`.
4. Callback route exchanges code for session, sets cookies.
5. User is redirected to `/dashboard`.
6. Middleware refreshes session on subsequent requests.
7. Sign out: `supabase.auth.signOut()` → redirect to `/`.

---

## 8. Real-Time Flow (Step-by-Step)

1. Dashboard mounts → `BookmarkList` fetches initial bookmarks.
2. `BookmarkList` subscribes to Supabase Realtime channel:
   ```typescript
   const channel = supabase
     .channel('bookmarks-realtime')
     .on('postgres_changes', {
       event: 'INSERT',
       schema: 'public',
       table: 'bookmarks',
       filter: `user_id=eq.${userId}`
     }, (payload) => {
       setBookmarks(prev => [payload.new as Bookmark, ...prev])
     })
     .on('postgres_changes', {
       event: 'DELETE',
       schema: 'public',
       table: 'bookmarks',
       filter: `user_id=eq.${userId}`
     }, (payload) => {
       setBookmarks(prev => prev.filter(b => b.id !== payload.old.id))
     })
     .subscribe()
   ```
3. Tab A adds bookmark → Supabase inserts row → Realtime broadcasts INSERT → Tab B receives event → state updates → UI re-renders.
4. On unmount: `supabase.removeChannel(channel)`.

---

## 9. Key Dependencies

```json
{
  "dependencies": {
    "next": "^14.0.0",
    "@supabase/supabase-js": "^2.x",
    "@supabase/ssr": "^0.x",
    "tailwindcss": "^3.x",
    "autoprefixer": "^10.x",
    "postcss": "^8.x"
  }
}
```

---

## 10. Environment Variables

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

Set these in both `.env.local` (local dev) and Vercel (production).

---

## 11. Supabase Configuration Checklist

1. **Create Supabase project.**
2. **Enable Google Auth provider** in Authentication → Providers → Google.
   - Add Google Client ID and Client Secret (from Google Cloud Console).
3. **Set Redirect URLs** in Authentication → URL Configuration:
   - `http://localhost:3000/auth/callback` (local)
   - `https://<vercel-app>.vercel.app/auth/callback` (production)
4. **Run the SQL** from Section 4 in the SQL Editor to create the table, RLS policies, and enable realtime.
5. **Verify Realtime** is enabled on `bookmarks` table in Database → Replication.

---

## 12. Vercel Deployment Checklist

1. Push code to GitHub (public repo).
2. Import repo in Vercel.
3. Set environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. Deploy.
5. Add the Vercel URL to Supabase redirect URLs.
6. Add the Vercel URL to Google Cloud Console authorized redirect URIs.
7. Test: sign in with Google → add bookmark → open second tab → verify real-time sync → delete bookmark.

---

## 13. Deliverables

| Deliverable | Notes |
|---|---|
| Live Vercel URL | Must work with any Google account |
| GitHub repo (public) | Clean code, proper `.gitignore` |
| README.md | Problems faced + how you solved them |

---

## 14. What NOT to Build

- No email/password auth
- No edit bookmark feature
- No bookmark categories/tags/folders
- No search/filter functionality
- No bookmark sharing between users
- No user profile page
- No additional OAuth providers
- No bookmark ordering/drag-and-drop
- No pagination (keep it simple — a single list)
- No favicon fetching or URL preview