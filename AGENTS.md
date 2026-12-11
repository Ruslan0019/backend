# Project Memory: Portfolio Backend (NestJS)

## Rules for the agent (user-mandated)
- **Never change anything without the user's explicit consent.** This covers
  code, config, `.env`, Docker containers/images/volumes/networks and any
  local data. Explain the intended change and wait for a clear "yes"
  first; read-only investigation is fine.
- Do not create, replace or delete databases / Docker infrastructure on
  your own initiative. The user's database is the container
  `portfolio-postgres` (`postgres:16-alpine`, DB/user/password:
  `portfolio_db` / `portfolio_db` / `123456789`) - use that one.

## What this project is
- NestJS 11 backend for a developer portfolio site, part of the
  `docker-compose-portfolio` repository (remote: `Ruslan0019/backend`).
- Stack: TypeScript, Node.js 22+, Fastify adapter
  (`@nestjs/platform-fastify`), PostgreSQL via TypeORM, Jest for tests.
- Entry point: `src/main.ts`. Listens on `PORT` (default `3002`) on `0.0.0.0`.
- All routes are served under the `/api` prefix.
- Configuration is loaded from `.env` via `@nestjs/config`
  (`.env.example` documents every variable; `.env` is gitignored).

## What it does
- REST API from feature modules:
  - `projects` (`src/projects`): `GET/POST /api/projects` (`Project`: `id`,
    `title`, `description`).
  - `skills` (`src/skills`): `GET/POST /api/skills` (`Skill`: `id`, `name`).
  - `wishes` (`src/wishes`): вишлист for the frontend `/wishes` page.
    `GET /api/wishes?page&limit&status&q&sort&order` (paginated
    `{ items, total, page, limit }`), `GET/POST/PATCH/DELETE /api/wishes/:id`.
    Entity `Wish` (table `wishes`): `title`, `url`, `priceCents` (kopecks),
    `currency` (default `UAH`), `priority` (1..5, null allowed), `status`
    (`wanted` | `bought`), `note`, `createdAt`, `updatedAt`. Search is
    `title ILIKE %q%` with `% _ \` escaped; sorting `priority` uses
    `NULLS LAST`.
  - `common` (`src/common/dto`): shared `PaginationQueryDto`.
  - `comments` (`src/comments`): `GET /api/comments` proxies
    `https://jsonplaceholder.typicode.com/comments` via `HttpService`
    (axios, 10s timeout, upstream failures mapped to 502). No DB access.
  - Root: `GET /api` returns `Hello World!`; `GET /api/health` returns
    `{ "status": "ok" }`.
- Database config (`src/app.module.ts`, `TypeOrmModule.forRootAsync`):
  `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`,
  `DB_SYNC`. `synchronize` defaults to true in development and false when
  `NODE_ENV=production`, overridable via `DB_SYNC`.

## Style and conventions
- Formatting: Prettier with `singleQuote: true` and `trailingComma: "all"`.
- Linting: ESLint 9 flat config (`eslint.config.mjs`), typescript-eslint
  `recommendedTypeChecked` + Prettier plugin. `no-explicit-any` off.
- NestJS conventions: one folder per feature with entity, controller,
  service, module, DTOs under `dto/`, and `*.spec.ts` next to the code.
- Validation: `class-validator` DTOs + global `ValidationPipe`
  (`whitelist`, `forbidNonWhitelisted`, `transform`).
- TypeScript: target ES2023, module `nodenext`, decorators +
  `emitDecoratorMetadata`, `strictNullChecks: true`, `noImplicitAny: false`.
- Tests: Jest + ts-jest for unit tests, e2e in `test/` using Fastify
  `app.inject()` (no real DB required).
- `@nestjs/mapped-types` is pinned to `^2.1.1` on purpose: `12.x` is
  ESM-only (`"type": "module"`) and breaks Jest/ts-jest parsing.
  It is used for `PartialType` in `UpdateWishDto`.

## Common commands
- `npm run start:dev` - watch mode
- `npm run build` - compile with `nest build`
- `npm run start:prod` - run `dist/main`
- `npm test` / `npm run test:e2e` / `npm run test:cov`
- `npm run lint` / `npm run format`

## Deployment notes
- Dockerfile is multi-stage (deps -> build -> runtime, non-root `node`
  user, `EXPOSE 3002`); `.dockerignore` excludes `node_modules`, `dist`,
  `.env`.
- Intended hosting: Render (backend) + Neon (PostgreSQL). Set
  `DB_SSL=true` for Neon and `CORS_ORIGIN` to the Vercel frontend origin.
- On first deploy against an empty database set `DB_SYNC=true` once so
  TypeORM creates the tables, then turn it off.

## Known leftovers
- The `users` module was removed on request (2026-12-10): there are no
  `/api/users` routes and no `User` entity in code. The `users` table and
  its data still exist in the database; a copy of the deleted module is at
  `C:\Users\rusla\AppData\Local\Temp\opencode\users-module-backup`.
  The frontend `users` page still calls `/api/users` and now gets 404.
- `src/comments/comments.entity.ts` (`Comment`) is defined but unused; the
  comments endpoint does not persist anything.
- No TypeORM migrations yet - schema relies on `synchronize` (env-gated).
- `pg` prints a deprecation warning at startup (comes from the driver/
  TypeORM internals, not project code).
