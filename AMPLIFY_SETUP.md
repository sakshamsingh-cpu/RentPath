# Amplify + S3 Setup

## 1) Create resources in AWS

1. Create an S3 bucket (for example `rentpath-uploads-prod`).
2. Create a Cognito Identity Pool with unauthenticated identities enabled.
3. Attach an IAM role policy for unauthenticated users that allows:
   - `s3:PutObject`
   - `s3:GetObject`
   - `s3:ListBucket`
   on your uploads bucket/prefix.
4. Add CORS rules to the S3 bucket for your frontend origin.

## 2) Configure local environment

Copy `.env.example` to `.env.local` and set:

- `VITE_AWS_REGION`
- `VITE_AWS_S3_BUCKET`
- `VITE_AWS_IDENTITY_POOL_ID`

## 3) Run DB migration (property custom image persistence)

Run:

`backend/sql/property_image_and_document_urls_migration.sql`

This adds `properties.property_image` so Add Listing custom uploads are saved.

## 4) What is stored now

- Application uploads (docs/photos): uploaded to S3, and API stores metadata + `url` and `key` in `applications.documents`.
- Listing custom image (Add Listing / Edit): uploaded to S3 and saved in `properties.property_image`.

## 5) Deploy

- Deploy frontend (Vercel/Amplify Hosting/etc.) with the same `VITE_*` variables.
- Deploy backend/API and ensure it points to the migrated MySQL database.
