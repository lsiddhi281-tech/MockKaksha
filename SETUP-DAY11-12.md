# Days 11 and 12: accounts, database, server-side tests

## 1. Install three packages
    npm i @supabase/supabase-js @supabase/ssr server-only

## 2. Copy the files
Copy everything in this zip into your project root, keeping folder names (including [id] and [branch]).
Say yes to overwrite. Then DELETE these two files (no longer used):
    components/home/ResumeList.tsx
Optional clean-up later: lib/attempts.ts, tests/attempts.test.ts, components/exam/ResultPreview.tsx, app/exam-demo, components/exam/ExamDemo.tsx

## 3. Database (Supabase website)
1. Open your project -> SQL Editor -> New query.
2. Paste the whole of supabase/schema.sql and press Run. It should say "Success".
3. Table Editor: you should now see two tables, attempts and error_reports.

## 4. Login settings (Supabase website)
Authentication -> Sign In / Providers -> Email: keep it ON, and turn OFF "Confirm email" for now
(email confirmation needs an extra page that comes later).

## 5. Keys on your computer
1. Supabase -> Project Settings -> API (or API Keys). Note the project URL, the public key (anon / publishable)
   and the secret key (service_role / secret).
2. In your project folder (next to package.json) create a file named exactly  .env.local
   Copy the three lines from .env.example into it and fill in the values.
3. Check that git ignores it:  git status   must NOT list .env.local.

## 6. Check and run
    npm test          (should show 408 passed)
    npm run build     (must succeed)
    npm run dev

## 7. Keys on Vercel
Vercel -> your project -> Settings -> Environment Variables. Add the same three names and values
(Production and Preview). Then Deployments -> the latest -> ... -> Redeploy.
(The NEXT_PUBLIC_ values are baked in at build time, so you must redeploy after adding them.)
