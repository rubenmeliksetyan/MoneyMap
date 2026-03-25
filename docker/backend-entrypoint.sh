#!/bin/sh
set -e
cd /app
npx typeorm -d backend/dist/data-source.js migration:run
node backend/dist/database/seeds/run-categories.seed.js
exec node backend/dist/main.js
