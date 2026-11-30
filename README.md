# LeaseLens

An English and Mongolian rental comparison tool. Compare a landlord’s promise with lease wording, inspect matching passages, and compare revised drafts. Matching uses keywords. The interface supports light and dark themes.

Checking a draft happens in the browser. Choosing Save uploads the draft to the signed-in account. The hosted worker uses the Sites-provided identity and a private R2 bucket for saved comparisons and fulfilled purchases. Checkout is not active.

Build with `node build.mjs`. The worker entry point is `dist/server/index.js`. Deploy behind the trusted Sites authentication layer. A deployment on another host requires its own verified identity integration before enabling account routes.

### Email sign-in on Vercel

The Next.js build embeds the Supabase client in `/checker/index.html`. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the build environment and enable email sign-in in Supabase Auth. In **Authentication → URL Configuration → Redirect URLs**, add the exact checker URL for each deployment where email login is enabled. For the published site, use `https://geree-shalgagch.vercel.app/checker/index.html`.

The home page links to `/login`. Signing in by email opens the user's saved library. The course demo's phone login is disabled.
