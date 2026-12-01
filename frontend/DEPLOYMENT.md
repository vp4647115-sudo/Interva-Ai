# Vercel Deployment

## Vercel project settings

1. Import the repository into Vercel and set **Root Directory** to `frontend`.
2. Use the Next.js framework preset and Node.js 20.x.
3. Keep `NEXT_PUBLIC_API_URL` set to your existing FastAPI origin `https://nextapi.vpnpro.in/` in each Vercel environment. The frontend reads this value and normalizes its trailing slash; production browser requests use the same-origin `/backend-api` proxy. Do not point it to the frontend domain or its aliases.
4. Set `NEXT_PUBLIC_SITE_URL=https://intervai.vpnpro.in` to the canonical production origin. Optionally set `NEXT_PUBLIC_GA_MEASUREMENT_ID` to enable GA4 only after a visitor accepts analytics cookies.
5. Deploy. `vercel.json` uses `npm ci` and `npm run build`. The build packages `public/buddy-extension.zip` using the same configured backend origin.

Gemini credentials and other server secrets belong on the backend only.

## Search engine verification and indexing

Set `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` to the HTML meta tag value supplied by Google Search Console. Set `NEXT_PUBLIC_BING_SITE_VERIFICATION` to the `msvalidate.01` value supplied by Bing Webmaster Tools. Redeploy after setting either value; do not add invented tokens.

After DNS and HTTPS are verified:

1. In Google Search Console, add the `https://intervai.vpnpro.in/` property, complete verification, submit `https://intervai.vpnpro.in/sitemap.xml`, and use URL Inspection to request indexing for the homepage and major public pages.
2. In Bing Webmaster Tools, add the same property, complete verification, and submit the sitemap URL. Google and Bing crawling is separate, and submission is not a guarantee of indexing or AI citations.
3. Keep `/auth/*`, dashboards, onboarding, profiles, resumes, jobs, and other user-specific routes disallowed and noindexed. Public canonical routes remain indexable.
4. Configure GA4 only with a real `NEXT_PUBLIC_GA_MEASUREMENT_ID` from the website owner. Analytics starts only after analytics consent.
5. If the business is confirmed as a real local business, provide verified name, address, phone, and hours before adding LocalBusiness structured data or creating a Google Business Profile. No local business details are assumed here.

Crawler policy is inherited from `robots.txt`: public routes allow crawling; private routes are disallowed. The file does not block specific AI search crawlers independently. Googlebot, Bingbot, OAI-SearchBot, GPTBot, and ClaudeBot should be reviewed only against the owner's documented AI visibility policy. Allowing or blocking them does not guarantee rankings or citations.

## Backend and Firebase

- Set the backend's `FRONTEND_ORIGIN` to the deployed frontend origin `https://intervai.vpnpro.in`. The current FastAPI CORS configuration permits this one configured origin plus localhost; Vercel preview domains will not be able to call the API unless the backend CORS policy is extended to allow them.
- In Firebase Authentication, enable the Google provider and add `intervai.vpnpro.in` under **Authorized domains**. Add a Vercel preview hostname only if preview deployments need Firebase authentication.
- Set the frontend's `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, and `NEXT_PUBLIC_FIREBASE_APP_ID` in each Vercel environment. They must all belong to the same Firebase project. For production, set `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=intervai.vpnpro.in`; Next.js proxies Firebase's `/__/auth/*` and `/__/firebase/*` helper paths to `interv-ai-880ac.firebaseapp.com` so Firebase's popup helper can run on the first-party domain. Do not configure a redirect callback just for this application: Google sign-in uses Firebase's popup flow.
- Confirm the deployed API is reachable over HTTPS and its auth, onboarding, and other required routes are available before testing the frontend.
- Configure backend `SMTP_USER` and `SMTP_PASSWORD` so successful sign-ins can queue the HTML account-security notification email. `SMTP_HOST`, `SMTP_PORT`, and `ADMIN_EMAIL` can override the existing mail defaults.
- Firebase browser authentication uses session persistence: closing the browser tab ends the local sign-in session; logging out signs out immediately. Test email/password and Google popup sign-in on every supported production browser after deploying this behavior.
- The candidate onboarding completion email is sent once after successful onboarding and contains the profile details entered by that user, including sensitive fields such as address and certificate number. Ensure the recipient email is verified and remind users that email is not an encrypted storage vault; do not forward or expose these messages.
Firebase's public web configuration is read from the `NEXT_PUBLIC_FIREBASE_*` variables in `lib/firebase/config.ts`.

## Local production checks

From `frontend`, run:

```sh
npm ci
npm run lint
npx tsc --noEmit
npm run build
```
