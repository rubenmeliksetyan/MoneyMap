# MoneyMap

Full-stack **expense tracker** monorepo: **Next.js (App Router)** frontend and **NestJS + TypeORM + PostgreSQL** backend. Filtering, sorting, and pagination run in the database (TypeORM query builder), not in the browser.

## Stack

- **Frontend:** Next.js 15, TypeScript, Tailwind CSS, React Hook Form, Zod, TanStack Query  
- **Backend:** NestJS 11, TypeORM, PostgreSQL, class-validator, JWT, bcrypt, Swagger  
- **Tooling:** npm workspaces, Docker Compose  

## Quick start (Docker)

Prerequisites: Docker Desktop (or Docker Engine + Compose).

```bash
docker compose up --build
```

- **Frontend:** http://localhost:3000  
- **API:** http://localhost:3001  
- **Swagger:** http://localhost:3001/docs  

The backend container runs **migrations** and the **category seeder** on startup, then starts the API.

Default JWT secret in Compose is for **local use only**. Change `JWT_SECRET` for anything beyond local development.

### Database only (optional)

```bash
npm run docker:up:db
```

## Local development (without app containers)

1. Start PostgreSQL (Docker example):

   ```bash
   npm run docker:up:db
   ```

2. Copy environment files:

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```

   Point `NEXT_PUBLIC_API_URL` at the API (default `http://localhost:3001`).

3. Install dependencies (from repo root):

   ```bash
   npm install
   ```

4. **Migrations** (backend folder; uses compiled output):

   ```bash
   cd backend
   npm run migration:run
   ```

5. **Seed categories:**

   ```bash
   npm run seed:categories
   ```

6. Run apps (two terminals):

   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

## Backend tests

Integration-style **e2e** tests hit a real PostgreSQL database.

1. Create a test database (one-time):

   ```sql
   CREATE DATABASE moneymap_test;
   ```

2. Copy `backend/.env.test.example` to `backend/.env.test` and adjust credentials if needed.

3. From repo root:

   ```bash
   cd backend
   npm run test:e2e
   ```

Unit script: `npm test` (passes with `--passWithNoTests` until unit specs are added).

## API documentation

With the backend running, open **http://localhost:3001/docs**. Use **Authorize** and paste `Bearer <token>` from `POST /auth/login` or `POST /auth/register`.

## Auth on the frontend

JWT is stored in **localStorage** for API calls and mirrored in a **non-httpOnly cookie** so **Next.js middleware** can gate `/dashboard` and `/expenses/*`. For production you would typically prefer httpOnly cookies set by the server.

## Project layout

```
frontend/     Next.js app
backend/      NestJS API
docker/       Dockerfiles and backend entrypoint
```

The root `package.json` lists `class-validator` and `class-transformer` so those packages are always hoisted to the root `node_modules` folder. That keeps `nest build` working inside Docker (npm workspaces) without extra symlinks.

## License

Private / take-home use.
