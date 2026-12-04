# MyImus Mobile Web App — Phase 06: Profiles, Stories & Thoughts

A mobile-first Progressive Web App with Supabase authentication, media posts/comments, editable member profiles, Facebook-style cover photos, 24-hour stories, and short-lived thoughts.

## Run locally
Serve this folder over HTTP (service workers do not work from `file://`):

```bash
python -m http.server 8080
```

Open `http://localhost:8080`.

## Connect Supabase
1. Create a Supabase project.
2. In **Project Settings → API**, copy the **Project URL** and the **publishable key** (or legacy public `anon` key).
3. Edit `supabase-config.js`:

```js
window.MYIMUS_SUPABASE_CONFIG = {
  url: "https://YOUR_PROJECT_REF.supabase.co",
  anonKey: "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY"
};
```

4. Never put a `service_role` or secret key in frontend code. Enforce access with Row Level Security.
5. In **Authentication → URL Configuration**, set the Site URL to your deployed HTTPS origin and add local/production URLs to allowed redirect URLs.
6. In **Authentication → Providers → Email**, enable Email. Keep email confirmation enabled for production.
7. Run/review the complete `supabase/schema.sql` in the Supabase SQL Editor. The script includes the base schema and subsequent feature tables/policies; policy creation is guarded so it can be reapplied. Back up important data before applying schema changes.
8. Serve production over HTTPS.

## Features
- Email/password registration, login, session persistence, token refresh, and logout.
- Create text, photo, or video posts (up to 50 MB per media file).
- Comment with text, photo/video attachments, stickers, or a still image paired with a short motion clip for Live Photo-style content.
- Edit your display name, username, bio, profile picture, and Facebook-style cover photo. Usernames are 3–24 characters and may contain lowercase letters, numbers, and underscores.
- Share photo/video stories with optional captions. Stories expire after 24 hours.
- Share short text thoughts (up to 280 characters); thoughts expire after 24 hours.
- Dark mode and installable PWA shell.

## Media and privacy notes
- Media is stored in the `myimus-media` Supabase Storage bucket. The current bucket is public so profile pictures, cover photos, posts, and stories can render in the feed. Anyone with a media URL may view that file. Do not upload private or sensitive media.
- Uploads/updates/deletes are restricted to each authenticated user's UUID folder by Storage policies.
- Story and thought rows are hidden after their `expires_at` time. Expired media files are not automatically deleted; configure a scheduled cleanup job before public launch.
- The app's Live Photo-style format is a still image plus an optional motion video. Native Apple Live Photo containers are not guaranteed to preview in every browser.
- In local demo mode, uploaded media uses temporary browser object URLs and is not shared or persisted online.

## Important implementation status
- Supabase-backed profile editing, story publishing, thought publishing, and media uploads are implemented in the client and SQL schema, but live end-to-end behavior has not been verified against your Supabase project.
- Story views/reactions, thought comments/likes, profile discovery pages, friend requests, real private messaging, feed likes, moderation/reporting, and push notifications still need backend workflows before a public launch.
- Profile username uniqueness is enforced by a unique database index. If a username is already taken, Supabase will reject the save and the app will show the error.

## Before public launch
- Test RLS with at least two separate accounts and verify that users can only edit their own profile and delete their own media.
- Consider private media storage with signed URLs if content should not be publicly accessible.
- Add moderation, reporting/blocking, rate limits, account deletion, privacy policy, terms, and scheduled deletion of expired story/thought media.
- Configure reliable SMTP/custom email delivery and email templates.
