# MirrorCart — YouCam Skin AI & Apparel VTO

Hackathon prototype for Perfect Corp’s **YouCam API Skin AI & Apparel VTO Hackathon**.

Three experiences:

| Route | Concept | APIs |
| --- | --- | --- |
| `/skin-to-cart` | Flagship — analyze skin → palette → try-on | Skin Analysis v2.1 + Clothes cloth-v3 |
| `/progress-mirror` | Track skin metrics over time (local history) | Skin Analysis v2.1 |
| `/try-on` | Storefront try-on to reduce returns | Clothes cloth-v3 |

## Setup

1. **Node.js 18+** and npm.

2. Install dependencies:

```bash
npm install
```

3. Copy env and add your key from the [API Console](https://yce.makeupar.com/api-console/en/api-keys/):

```bash
cp .env.example .env.local
```

```env
YOUCAM_API_KEY=your_api_key_here
YOUCAM_API_BASE_URL=https://yce-api-01.makeupar.com
```

The API key is **server-side only** (read inside `/app/api/**`). Never use `NEXT_PUBLIC_` for it.

4. Run:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## YouCam integration (verified)

Auth: `Authorization: Bearer <YOUCAM_API_KEY>`  
Base URL: `https://yce-api-01.makeupar.com`

**Skin Analysis v2.1** (async) — [docs](https://docs.perfectcorp.com/reference/ai_skin_analysis/v2.1)

1. `POST /s2s/v2.1/file/skin-analysis`
2. `PUT` image to pre-signed URL
3. `POST /s2s/v2.1/task/skin-analysis` with `format: "json"`
4. Poll `GET /s2s/v2.1/task/skin-analysis/{task_id}`

**Clothes VTO cloth-v3** (async) — [docs](https://docs.perfectcorp.com/reference/ai_clothes/v3.0)

1. `POST /s2s/v2.0/file/cloth-v3` (person + garment)
2. `PUT` uploads
3. `POST /s2s/v2.0/task/cloth-v3` (`garment_category`: `upper_body` | `full_body` | …)
4. Poll `GET /s2s/v2.0/task/cloth-v3/{task_id}`

All YouCam traffic goes through `lib/youcam/client.ts`. Responses are validated with Zod.

**Note:** Skin Analysis returns concern scores / skin_type — not undertone. Skin-to-Cart estimates undertone from cheek RGB sampled client-side (explainable R vs B heuristic).

## Unit safety

- Dev logger counts task creates (`[youcam-units]`)
- Server caches skin/VTO by input hash
- Client caches VTO by (photo, garment) in memory
- Polling capped (attempts + total wait)
- React Query `retry: 0` — no blind retries

## Deploy (Vercel)

1. Push repo
2. Set `YOUCAM_API_KEY` and `YOUCAM_API_BASE_URL` in project env
3. Deploy — use Node runtime for API routes (default)

## Project layout

```
app/
  page.tsx                 # landing
  skin-to-cart/            # Concept A
  progress-mirror/         # Concept B
  try-on/                  # Concept C
  api/skin/analyze/        # POST → YouCam Skin AI
  api/vto/generate/        # POST → YouCam Apparel VTO
lib/youcam/                # sole YouCam client + Zod schemas
components/                # ImageUpload, SkinReport, TryOnViewer, …
public/catalog/            # demo garments
```

## Hackathon brief

See `readme.hackathon.md` for the original Cursor build spec and Devpost requirements.
