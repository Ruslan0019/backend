# Portfolio Backend (NestJS)

REST API for a developer portfolio site, built with **NestJS 11**, **Fastify**, **TypeORM** and **PostgreSQL**. It manages users, projects and skills, and proxies comments from an external API.

## Stack

- TypeScript, Node.js 22+
- NestJS 11 with the Fastify adapter
- TypeORM + PostgreSQL
- class-validator / class-transformer for request validation
- Jest + ts-jest for tests, ESLint + Prettier

## API

All routes are served under the `/api` prefix.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api` | Hello world |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/users?page=1&limit=20` | Paginated list of users |
| `POST` | `/api/users` | Create a user |
| `GET` | `/api/projects` | List projects |
| `POST` | `/api/projects` | Create a project |
| `GET` | `/api/skills` | List skills |
| `POST` | `/api/skills` | Create a skill |
| `GET` | `/api/comments` | Proxy of `jsonplaceholder.typicode.com/comments` |
| `GET` | `/api/ai/ping` | Minimal Gemini call ("Hello, Gemini") |
| `POST` | `/api/ai/review` | Gemini code review, body `{ "code": "..." }` |

Example:

```bash
curl -X POST http://localhost:3002/api/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Ada Lovelace","username":"ada","email":"ada@example.com"}'
```

## Project structure

```
src/
├── main.ts              # bootstrap: Fastify, CORS, helmet, rate limit, validation
├── app.module.ts        # root module, TypeORM configuration
├── app.controller.ts    # GET /api, GET /api/health
├── users/               # User entity, CRUD endpoints, DTOs
├── comments/            # proxy to the external comments API
├── ai/                  # Gemini API calls (Google Gen AI SDK / Interactions API)
├── projects/            # Project entity, CRUD endpoints
└── skills/              # Skill entity, CRUD endpoints
```

## Configuration

Copy `.env.example` to `.env` and fill in the values:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3002` | HTTP port |
| `CORS_ORIGIN` | any | Comma-separated allowed origins |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_USER` | `portfolio_db` | Database user |
| `DB_PASSWORD` | - | Database password |
| `DB_NAME` | `portfolio_db` | Database name |
| `DB_SSL` | `false` | Enable SSL (required by Neon, Supabase, ...) |
| `DB_SYNC` | dev: `true`, prod: `false` | Auto-create/update tables from entities |
| `GEMINI_API_KEY` | - | Gemini API key from `https://aistudio.google.com/api-keys` |
| `GEMINI_MODEL` | `gemini-4-hydrogen` | Model used by `src/ai` |

## Getting started

```bash
npm install
npm run start:dev      # development (watch mode)
```

The API is then available at `http://localhost:3002/api`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run start:dev` | Watch mode |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run the compiled app |
| `npm test` | Unit tests |
| `npm run test:e2e` | End-to-end tests |
| `npm run test:cov` | Coverage |
| `npm run lint` | Lint and fix |
| `npm run format` | Format with Prettier |

## Docker

```bash
docker build -t portfolio-backend .
docker run --rm -p 3002:3002 --env-file .env portfolio-backend
```

## Deployment notes

- **Backend**: any Node/Docker host (e.g. Render) - the app reads `PORT` from the environment.
- **Database**: a managed PostgreSQL (e.g. Neon) - set `DB_SSL=true` and the `DB_*` variables.
- On the first deploy against an empty database, set `DB_SYNC=true` once so TypeORM creates the tables, then turn it off.
- **Frontend**: set the API base URL to `https://<backend-host>/api` and allow the frontend origin via `CORS_ORIGIN`.
