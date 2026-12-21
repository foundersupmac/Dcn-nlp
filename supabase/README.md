# Setting up sign-in (Supabase)

1. Make a free Supabase project (region Mumbai). Put its Project URL and publishable key
   (starts with `sb_publishable_`) in `site.json` under `supabase`, then run
   `python3 tools/build_site.py`. Never put a secret key in this repository.
2. In Supabase, open SQL Editor, paste all of `setup.sql` and run it. Then add admins:
   `insert into public.admin_emails values ('someone@example.com');` (lower case).
   An admin who signed in before being listed needs:
   `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'someone@example.com');`
3. Authentication > URL Configuration: Site URL = the library's address; add
   `https://foundersupmac.github.io/**` to Redirect URLs.
4. Google: make an OAuth client (Web application) in Google Cloud. Authorized JavaScript origin
   `https://foundersupmac.github.io`; Authorized redirect URI = the callback URL shown on
   Authentication > Sign In / Providers > Google. Paste the client ID and secret there and turn Google on.
5. Email codes: set a custom SMTP sender (for example a free Brevo account) under
   Authentication > Emails > SMTP Settings, and put `{{ .Token }}` in the Magic Link email template
   so the email carries a code.
