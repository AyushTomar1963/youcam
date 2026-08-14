YouCam API Skin AI & Apparel VTO Hackathon Project

A working web or mobile prototype integrating at least one Perfect Corp. YouCam API and demonstrating clear consumer or retail value. Not a wrapper around a single API call — a real product experience.


Hackathon: YouCam API Skin AI & Apparel VTO Hackathon
Sponsor: Perfect Mobile Corp. (Perfect Corp.)
Platform: YouCam-API.devpost.com
API Type: Standard REST API — drops into any stack. Same models powering 800+ global beauty and fashion brands.


Pick Your Topic

The project must clearly align with one topic in both how it's built and how it's described.


Skin AI — Help someone understand their skin and know what to do next, at the moment they care (before a purchase, after a breakout, in front of the mirror). Use YouCam's Skin AI, alone or combined with other YouCam APIs.
Apparel Virtual Try-On — Replace the "will this fit / look right / be worth the return" guess with confidence. Use YouCam's generative Apparel VTO, alone or paired with other YouCam APIs.
Skin AI + Apparel VTO — Bring both together into one unified experience rather than two separate features.


Key Dates (Eastern Time)

MilestoneDateRegistration PeriodJul 1 – Aug 17, 2026 (11:45 am)Submission PeriodJul 6 – Aug 17, 2026 (11:45 am)Judging PeriodAug 18 – Aug 31, 2026Winners AnnouncedOn or around Sep 4, 2026

Prizes ($6,000+ total)

PlacePrize1st$5,000 cash + Winner Feature Blog + Product/Developer Marketing Meeting2nd$1,000 cash + Winner Feature Blog + Marketing Meeting3rd–5th (3 winners)5,000 YouCam API Units (≈$275) + Feature Blog + Marketing Meeting

Get Started


Register on Devpost — Get your exclusive redeem code by email (~2 min)
Sign up for YouCam API — Verify your email (~2 min)
Claim 1,000 free API units ($179 value) — Account > Redeem Code > enter code (~3 min). Added immediately. Valid 90 days, non-transferable, per-registrant.


Authentication

Include your API key in request headers:

bashcurl -X POST "https://<youcam-api-endpoint>" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "key": "value" }'


Swap in the real endpoint from the API Documentation and your key from the API Console. Use environment variables — never hardcode the key.



Environment Variables

Create a .env file (never commit it):

YOUCAM_API_KEY=your_api_key_here
YOUCAM_API_BASE_URL=your_base_url_here

What to Build


Integrate at least one YouCam API (Skin AI, Apparel VTO, or anything else in the suite) into a working web or mobile prototype with clear consumer or retail value.
Fresh, unexpected uses of the tech — not surface-level wrappers.
Solve a real problem in beauty, skin, fashion, or luxury.
Intuitive enough that a first-time user gets the value immediately.
New project or a major update to an existing one — either works.


Submission Checklist


 URL to code repository — public (with license) OR private and shared with contact_event@PerfectCorp.com. Repo must contain all source, assets, and setup instructions.
 Text description covering features, functionality, and consumer/retail value
 Screenshots of the project
 1–3 minute demo video that:

Shows the experience end-to-end
Explains which YouCam API is used
Shows the Project running on its target device
Is publicly viewable on YouTube (preferred), Vimeo, or Youku
Contains no unlicensed third-party trademarks/music/material



 Winner must participate in an exit interview
 Winner must agree to be included in a blog article


Judging Criteria (equally weighted)


Technological Implementation — Thorough, skillful, non-trivial integration of a YouCam Skin/Fashion API with clear consumer/retail value; code reflects genuine effort.
Design — Complete, coherent product experience, not just a proof of concept.
Potential Impact — Credible, specific case for solving a real problem for a real audience.
Quality of the Idea — Creative, non-obvious use of the API with genuine understanding of the problem space.


Project Structure

.
├── README.md
├── src/
│   └── (your source code)
├── .env.example
└── .gitignore

Resources

ResourceDescriptionYouCam API OverviewPlatform overview and full API suiteAPI Console & Sign-upCreate account, manage key, check unit balanceFirst API CallSet up your key and make your first requestAPI PlaygroundTest endpoints before writing code (saves units)API DocumentationEndpoint references, parameters, code samples


This README summarizes the hackathon brief for development convenience. The Official Rules govern in all cases.




what to do
Cursor Build Spec — YouCam API Hackathon


Instructions for Cursor: Be precise. Implement exactly what is specified — no more, no less. Do not invent YouCam endpoint paths, request shapes, or response fields; every one is marked ⚠️ VERIFY and must be confirmed against the official API Documentation before coding that call. Keep the API key server-side only. Write typed, working code — no any, no stubbed functions left unimplemented, no TODO placeholders in shipped paths. Handle every async call with try/catch and surface errors to the UI. Prefer small, composable modules over large files. When a spec item is ambiguous, stop and ask rather than guessing.




0. Stack (fixed — do not substitute)


Next.js 14 (App Router) + TypeScript (strict mode on)
Tailwind CSS for styling
Zod for validating YouCam API responses at the boundary
React Query (@tanstack/react-query) for async state, caching, polling
Node runtime for API routes (not Edge — file uploads + secrets)
Deploy target: Vercel


Rationale: server-side API routes keep the YouCam key out of the browser; one codebase serves all three concepts; Vercel gives judges a clean testing URL.


1. Non-negotiable rules


The YouCam API key is server-side only. It lives in process.env and is read exclusively inside /app/api/** route handlers. It must never appear in a client component, a NEXT_PUBLIC_ var, or a network response body. The browser calls our API routes; our routes call YouCam.
All YouCam calls go through one client module (lib/youcam/client.ts). No fetch to YouCam from anywhere else.
Every YouCam response is validated with Zod before use. If validation fails, return a typed error — never trust the shape blindly.
API units are scarce (1,000 total). Never call YouCam from a render, an effect that can double-fire, or a retry loop without a cap. Add a hard per-session call counter in dev and log every unit-spending call.
⚠️ VERIFY markers block coding. Do not write a YouCam request until its endpoint, method, auth header, request body, and response schema are confirmed from the docs. Replace the marker with a comment citing the doc section.



2. Environment

.env.local (git-ignored) and .env.example (committed, no secrets):

YOUCAM_API_KEY=            # from API Console — server-side only
YOUCAM_API_BASE_URL=       # ⚠️ VERIFY exact base URL from API docs

If either is missing at startup, the API route returns a 500 with a clear "server misconfigured" message. Never crash silently.


3. Directory layout

.
├── app/
│   ├── layout.tsx                 # shared shell, React Query provider
│   ├── page.tsx                   # landing — links to the 3 concepts
│   ├── skin-to-cart/page.tsx      # Concept A (combined)
│   ├── progress-mirror/page.tsx   # Concept B (skin tracking)
│   ├── try-on/page.tsx            # Concept C (VTO storefront)
│   └── api/
│       ├── skin/analyze/route.ts  # POST → YouCam Skin AI
│       └── vto/generate/route.ts  # POST → YouCam Apparel VTO
├── lib/
│   ├── youcam/
│   │   ├── client.ts              # the ONLY place that calls YouCam
│   │   ├── schemas.ts             # Zod schemas for every response ⚠️ VERIFY
│   │   └── types.ts               # inferred TS types from schemas
│   ├── upload.ts                  # image → base64/multipart helper
│   └── env.ts                     # validated env accessor
├── components/
│   ├── ImageUpload.tsx            # drag/drop + camera capture, client-side resize
│   ├── ResultCard.tsx             # generic result display
│   ├── SkinReport.tsx             # renders skin metrics
│   ├── TryOnViewer.tsx            # before/after VTO image
│   └── LoadingState.tsx
├── .env.example
├── .gitignore                     # must include .env.local
└── README.md


4. Shared core (build this FIRST — all concepts depend on it)

4.1 lib/env.ts

Export a function that reads and validates required env vars once, throws a descriptive error if absent. No component imports process.env directly.

4.2 lib/youcam/client.ts


Single async function per YouCam operation (analyzeSkin, generateTryOn — names per what you actually implement).
Reads base URL + key from lib/env.ts.
Sets auth header per docs (⚠️ VERIFY header name — likely Authorization: Bearer but confirm).
Many vision APIs are async/polling: submit job → receive job ID → poll status → fetch result. ⚠️ VERIFY whether YouCam Skin AI and VTO are synchronous or job-based. If job-based, implement submit + poll-with-backoff (cap attempts, cap total wait) here, not in the route.
Returns Zod-parsed data or throws a typed YouCamError.


4.3 lib/youcam/schemas.ts

Zod schemas for each response. ⚠️ VERIFY every field name against a real response from the API Playground — run one real call, copy the JSON, model the schema to it. Do not model from imagination.

4.4 components/ImageUpload.tsx


Drag/drop + file picker + (mobile) camera capture via <input capture>.
Resize/compress client-side before upload (max ~1024px, JPEG ~0.85). Saves bandwidth and avoids oversized payloads.
Emits a File or base64 string to the parent. No API calls here.


4.5 API route pattern (both routes follow this)

POST /api/{skin|vto}/...
- Parse + validate incoming body (Zod).
- Call the corresponding lib/youcam/client function.
- On success: return only the fields the client needs (never echo the key or raw upstream headers).
- On failure: return { error: string } with correct status. Log server-side.
- Wrap everything in try/catch.


5. Concept A — Skin-to-Cart (combined, highest ceiling)

Route: /skin-to-cart → the flagship. Targets the "Skin AI + Apparel VTO as one experience" topic (fewest competitors).

Flow:


User uploads/captures a face photo.
POST /api/skin/analyze → skin metrics (concerns, tone, undertone ⚠️ VERIFY which of these YouCam returns).
A local recommendation mapper (lib/recommend.ts, pure function, no API) turns metrics into: (a) skincare focus areas, (b) a flattering apparel color palette derived from skin tone/undertone.
User picks a recommended garment (from a small local catalog of demo product images you bundle in /public/catalog).
POST /api/vto/generate with the user photo + garment → returns try-on image.
SkinReport + TryOnViewer shown side by side as one unified result — this cohesion is the scored differentiator.


Build note: the recommendation mapping is where "Quality of Idea" is won — make the skin→palette logic explainable ("cool undertone → these hues"), not random.


6. Concept B — Progress Mirror (skin tracking over time)

Route: /progress-mirror. Targets Skin AI topic; strongest on Potential Impact.

Flow:


User uploads a photo → POST /api/skin/analyze.
Store each result locally in the browser (IndexedDB via a tiny wrapper, or localStorage if metrics are small). No backend DB needed for the prototype — state this clearly.
User optionally logs a one-line routine note per entry.
Render trend lines per metric over entries (use recharts), plus a "what changed" callout comparing latest vs. previous.


Build note: no YouCam call is needed to view history — only to add an entry. Do not re-analyze on every render.


7. Concept C — Return Reducer (VTO storefront)

Route: /try-on. Targets Apparel VTO topic; strongest retail-value story.

Flow:


A small demo storefront grid (local catalog, /public/catalog).
User uploads their photo once (persist in session).
Click any product → POST /api/vto/generate → TryOnViewer shows them wearing it.
Display a simple "fit/confidence" affordance framed as a retail signal (clearly a UX concept, not a medical claim).


Build note: cache VTO results per (photo, garment) pair in memory so re-clicking a product doesn't re-spend units.


8. Landing page

app/page.tsx: three cards linking to the concepts, each with a one-line value prop. Shared header. This is what a judge sees first — make it clean and self-explanatory (Design criterion).


9. Unit-safety checklist (enforce in code)


 A dev-only counter logs every YouCam-spending call with a running total.
 No YouCam call inside useEffect without an explicit guard against double-invocation (React strict mode double-fires effects).
 VTO and skin results cached by input hash; identical re-requests served from cache.
 Polling loops (if job-based) capped at N attempts with backoff.
 Test flows against the API Playground first; only wire real calls once the shape is confirmed.



10. Build order (do in sequence)


Scaffold Next.js + TS strict + Tailwind + React Query provider.
lib/env.ts, .env.example, .gitignore (confirm .env.local ignored).
Run ONE real call in the API Playground for Skin AI and for VTO. Copy real responses.
Build lib/youcam/schemas.ts + client.ts from those real responses. Resolve every ⚠️ VERIFY.
ImageUpload + both API routes. Verify end-to-end with one photo.
Concept A (flagship). Then B, then C as time allows.
Landing page + polish + screenshots + demo video.



11. Definition of done (per concept)


Installs and runs with npm install && npm run dev from a clean clone.
Works end-to-end on the target platform as the demo video will show.
No secret in any client bundle (grep the built output to confirm).
README has exact setup + run instructions (judges test from the repo).
Handles the no-face / bad-upload / API-error cases with a visible message, not a crash.