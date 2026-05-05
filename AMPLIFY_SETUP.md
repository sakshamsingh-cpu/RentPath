# Amplify Fullstack Setup (Frontend + Backend)

## 1) Frontend hosting in Amplify

1. Connect this repository to AWS Amplify Hosting.
2. Amplify uses `amplify.yml` in the repo root to deploy both backend and frontend.
3. Set frontend environment variables in Amplify:
   - `VITE_BACKEND_URL` (use backend output `apiEndpoint` value)
   - `VITE_AWS_REGION`
   - `VITE_AWS_S3_BUCKET`
   - `VITE_AWS_IDENTITY_POOL_ID`

## 2) Backend on Amplify (Lambda + HTTP API)

This repo now includes:

- `amplify/backend.ts` for backend infrastructure
- `amplify/functions/api/handler.ts` Lambda handler wrapping Express app
- `amplify/functions/api/resource.ts` function definition

Set backend function environment variables in Amplify:

- `DB_HOST`
- `DB_PORT`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`
- `GEMINI_API_KEY` (if used)

For Aurora private access, attach the function to the same VPC/subnets and allow SG connectivity on `5432`.

## 3) Run DB migration (property custom image persistence)

Run:

`backend/sql/property_image_and_document_urls_migration.sql`

This adds `properties.property_image` so Add Listing custom uploads are saved.

## 4) Local development

- Start frontend: `npm run dev`
- Start local API: `npm run server`

## 5) Deploy

- Amplify pipeline deploys backend (`npx ampx pipeline-deploy`) and frontend (`npm run build`) using `amplify.yml`.
- After deployment, use backend output `apiEndpoint` as `VITE_BACKEND_URL`.
