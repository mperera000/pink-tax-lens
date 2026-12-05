#!/bin/sh
# Builds the Pink Twin PWA and puts it in backend/public, so Vercel serves the app and the API
# from the same domain (no CORS needed). Deploy with: cd backend && vercel deploy --prod
set -e
cd "$(dirname "$0")/.."
rm -rf dist
npx expo export --platform web
rm -rf ../backend/public
cp -R dist ../backend/public
echo "PWA copied to backend/public"
