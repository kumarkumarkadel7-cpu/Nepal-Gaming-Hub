# NEPAL GAMING HUB

Static GitHub Pages frontend for the NGH community tournament project.

## Included
- `index.html`: responsive NGH website
- `supabase-config.js`: Supabase project URL and public publishable key

## Deployment
Keep both files in the repository root. GitHub Pages should deploy from `main` and `/(root)`.

## Supabase
The frontend uses Supabase JavaScript v2 from jsDelivr. It expects these existing tables:
- `tournaments`
- `registrations`
- `match_results`
- `user_roles`

The database also needs the `is_ngh_admin()` function and the RLS policies created for the NGH project.

A follow-up migration was applied to allow players to view only their own registrations, prevent duplicate registrations by the same account for the same tournament, and explicitly grant the Data API table privileges while leaving row access controlled by RLS.

## Security
- `supabase-config.js` contains a public publishable key, not a secret key.
- Never add a Supabase service-role key or secret key to this repository.
- Admin actions are protected by the database's `is_ngh_admin()` RLS policies, not just by hiding buttons in the browser.
- Public tournament/result queries only show published/live/completed events.
- Player registrations require a signed-in Supabase account and are scoped to the account's user ID.
- Only collect the player's in-game name, game UID and optional team name. Do not request phone numbers, home addresses, payment information or passwords for tournament registration.
- This is an unofficial community platform, not affiliated with Garena or Free Fire.
- Keep events free. This project does not implement payments, betting or cash-prize transactions.

## Important first test
Use your owner account to sign in. If sign-in fails, do not share your password here. Check the Supabase Auth user and password in the Supabase dashboard yourself.
