# Project Memory: Portfolio Backend (NestJS)

## What this project is
- NestJS 11 backend for a developer portfolio site, part of the
  `docker-compose-portfolio` repository.
- Stack: TypeScript, Node.js, Fastify adapter (`@nestjs/platform-fastify`),
  PostgreSQL via TypeORM, Jest for tests.
- Entry point: `src/main.ts`. Listens on port `3002` by default
  (overridable with `PORT`), bound to `0.0.0.0`.
- CORS is enabled for any origin with credentials.
- Package name is `test`; the README is the default NestJS starter README.

## What it does
- Exposes a small REST API built from feature modules:
  - `users` (`src/users`): TypeORM entity `User` mapped to the `users` table.
    Endpoints: `GET /users` (list all), `POST /users` (create).
    Fields: `id`, `name`, `username`, `email` (unique), `phone`, `website`,
    `address` (jsonb), `company` (jsonb).
  - `comments` (`src/comments`): `GET /comments` proxies
    `https://jsonplaceholder.typicode.com/comments` through `HttpService`
    (axios). No database access.
  - `projects` / `skills`: entities only (`Project`, `Skill`); not yet wired
    into `AppModule`.
- Root `GET /` returns `Hello World!`.
- Database connection is configured in `src/app.module.ts` from env vars:
  `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
  (defaults: localhost:5432, user/password `portfolio_db`/`123456789`,
  database `portfolio_db`). `synchronize: true` is on (dev convenience only).

## Style and conventions
- Formatting: Prettier with `singleQuote: true` and `trailingComma: "all"`.
- Linting: ESLint 9 flat config (`eslint.config.mjs`) using
  `typescript-eslint` `recommendedTypeChecked` plus the Prettier plugin.
  `@typescript-eslint/no-explicit-any` is off; floating promises and unsafe
  arguments are warnings.
- NestJS conventions: one folder per feature (`users/`, `comments/`, ...),
  each with an entity, controller, service, module, and `*.spec.ts`.
- TypeScript (`tsconfig.json`): target ES2023, module/moduleResolution
  `nodenext`, decorators + `emitDecoratorMetadata`, `strictNullChecks: true`
  but `noImplicitAny: false`. Output goes to `dist/`.
- Tests: Jest + ts-jest, unit specs under `src/`, e2e specs under `test/`
  (supertest).

## Common commands
- `npm run start:dev` - watch mode
- `npm run build` - compile with `nest build`
- `npm run start:prod` - run `dist/main`
- `npm test` / `npm run test:e2e` / `npm run test:cov`
- `npm run lint` / `npm run format`

## Quirks and known issues
- `Dockerfile` exposes port `3001`, but the app defaults to `3002`.
  Dockerfile comments are written in Russian.
- `comments.controller.ts` injects `CommentsService` but names it
  `usersService`; `CommentsService.getUsers()` actually fetches comments.
- `users.service.spec.ts` mocks `HttpService`, although `UsersService` uses a
  TypeORM repository - the test looks stale.
- `projects` and `skills` entities exist but their modules are not imported
  in `AppModule`.
- No auth, no DTO validation layer (no `class-validator`); request bodies are
  typed as `Omit<User, 'id'>`.
