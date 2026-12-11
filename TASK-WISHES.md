# Задача: модуль `wishes` (вишлист) в NestJS API

## 1. Контекст

В портфолио-фронтенде появляется страница `/wishes` — список «хотелок» (вишлист).
Данные должны храниться в PostgreSQL, а не в `localStorage`. Нужен новый feature-модуль
`wishes` в этом репозитории, по образцу `skills` / `projects`.

Референс-паттерн: `src/skills/` (entity → dto → service → controller → module → spec).
Существующий фронтенд уже вызывает:

- `GET  /api/wishes?page=1&limit=12&status=wanted&q=книга&sort=createdAt&order=desc`
- `POST /api/wishes`
- `PATCH /api/wishes/:id`
- `DELETE /api/wishes/:id`

Контракт ниже менять нельзя без согласования — фронтенд написан под него.

## 2. Жёсткие ограничения

- NestJS 11 + Fastify, TypeScript, TypeORM 0.3, PostgreSQL.
- Все роуты под глобальным префиксом `/api` (уже настроен в `src/main.ts`).
- Валидация — `class-validator` DTO + существующий глобальный `ValidationPipe`
  (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`,
  `enableImplicitConversion: true`).
- Никакой аутентификации/авторизации: это личный вишлист на публичном сайте.
- Никаких новых библиотек, кроме `@nestjs/mapped-types` (нужен для `PartialType`).
  Установка: `npm i @nestjs/mapped-types`.
- Форматирование: Prettier (`singleQuote`, `trailingComma: "all"`), ESLint 9 flat config.
- Код и имена — как в остальных модулях (`findAll`, `create`, `findOne`, `update`, `remove`).
- Миграции не добавляем: схема создаётся через `synchronize` при `DB_SYNC=true`
  (см. `AGENTS.md`). В заметке в PR указать, что на проде нужен `DB_SYNC=true` один раз
  либо отдельная миграция.

## 3. Модель данных

Таблица `wishes`.

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | serial, PK | — |
| `title` | varchar(120) | NOT NULL |
| `url` | varchar(2048) | NULL |
| `priceCents` | integer | NULL, `>= 0` |
| `currency` | varchar(3) | NOT NULL, default `'UAH'` |
| `priority` | smallint | NULL, 1..5 |
| `status` | varchar(16) | NOT NULL, default `'wanted'` |
| `note` | text | NULL |
| `createdAt` | timestamptz | NOT NULL, auto |
| `updatedAt` | timestamptz | NOT NULL, auto |

Индексы: `status`, `createdAt`.

Цена хранится **в копейках/центах целым числом**, чтобы не ловить `numeric`-строки
в JSON и ошибки округления.

### `src/wishes/wish.entity.ts`

```ts
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type WishStatus = 'wanted' | 'bought';

@Entity('wishes')
export class Wish {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  url: string | null;

  @Column({ type: 'integer', nullable: true })
  priceCents: number | null;

  @Column({ type: 'varchar', length: 3, default: 'UAH' })
  currency: string;

  @Column({ type: 'smallint', nullable: true })
  priority: number | null;

  @Index()
  @Column({ type: 'varchar', length: 16, default: 'wanted' })
  status: WishStatus;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Index()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
```

## 4. DTO

### `src/wishes/dto/create-wish.dto.ts`

```ts
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateWishDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(2048)
  url?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceCents?: number | null;

  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  priority?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;
}
```

### `src/wishes/dto/update-wish.dto.ts`

```ts
import { PartialType } from '@nestjs/mapped-types';
import { IsIn, IsOptional } from 'class-validator';
import { CreateWishDto } from './create-wish.dto';
import type { WishStatus } from '../wish.entity';

export class UpdateWishDto extends PartialType(CreateWishDto) {
  @IsOptional()
  @IsIn(['wanted', 'bought'])
  status?: WishStatus;
}
```

`PATCH` с `null` в необязательном поле должен **очищать** поле (class-validator
пропускает `null` при `@IsOptional()`, TypeORM сохраняет `NULL`).

### `src/wishes/dto/list-wishes-query.dto.ts`

```ts
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../users/dto/pagination-query.dto';
import type { WishStatus } from '../wish.entity';

export type WishSortField = 'createdAt' | 'priceCents' | 'priority' | 'title';

export class ListWishesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['wanted', 'bought'])
  status?: WishStatus;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsIn(['createdAt', 'priceCents', 'priority', 'title'])
  sort?: WishSortField;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';
}
```

`PaginationQueryDto` переиспользуем из `src/users/dto/` (`page` default 1,
`limit` default 20, max 100).

## 5. API

| Метод | Путь | Query / Body | Успех | Ошибки |
|---|---|---|---|---|
| GET | `/api/wishes` | `page`, `limit`, `status`, `q`, `sort`, `order` | `200`, `{ items, total, page, limit }` | `400` при невалидных query |
| GET | `/api/wishes/:id` | — | `200`, `Wish` | `400` нечисловой id, `404` нет записи |
| POST | `/api/wishes` | `CreateWishDto` | `201`, `Wish` | `400` валидация |
| PATCH | `/api/wishes/:id` | `UpdateWishDto` | `200`, `Wish` | `400`, `404` |
| DELETE | `/api/wishes/:id` | — | `204`, пустое тело | `400`, `404` |

Поведение списка:

- `status` не задан → все записи.
- `q` → `title ILIKE '%q%'` (trim; `%`, `_`, `\` экранировать).
- `sort` default `createdAt`, `order` default `desc`.
- Сортировка `priority` — `NULLS LAST`, чтобы записи без приоритета не всплывали.
- Пагинация через `skip`/`take` + `getManyAndCount()`.
- `page` за пределами диапазона → `200` с пустым `items` (не 404).

Формат `Wish` в JSON (`Date` сериализуется в ISO-строку):

```json
{
  "id": 1,
  "title": "Платье",
  "url": "https://example.com/dress",
  "priceCents": 199900,
  "currency": "UAH",
  "priority": 4,
  "status": "wanted",
  "note": "Синее, размер M",
  "createdAt": "2026-12-10T12:00:00.000Z",
  "updatedAt": "2026-12-10T12:00:00.000Z"
}
```

Тело `POST`:

```json
{
  "title": "Платье",
  "url": "https://example.com/dress",
  "priceCents": 199900,
  "currency": "UAH",
  "priority": 4,
  "note": "Синее, размер M"
}
```

`PATCH` — любой набор полей, например `{ "status": "bought" }` или
`{ "note": null, "priceCents": null }`.

## 6. Сервис

`src/wishes/wishes.service.ts`:

```ts
findAll(query: ListWishesQueryDto) // → { items, total, page, limit }
findOne(id: number)                // → Wish | NotFoundException
create(dto: CreateWishDto)         // → Wish
update(id: number, dto: UpdateWishDto) // → Wish, 404 если нет
remove(id: number)                 // → void, 404 если нет (affected === 0)
```

`update` и `remove` обязаны кидать `NotFoundException` с сообщением
`Wish with id ${id} not found`, чтобы фронтенд показывал осмысленный текст.

## 7. Контроллер и модуль

`src/wishes/wishes.controller.ts` — `@Controller('wishes')`, `ParseIntPipe` на `:id`,
`@HttpCode(204)` на `DELETE`. Порядок методов как в `skills.controller.ts`.

`src/wishes/wishes.module.ts`:

```ts
@Module({
  imports: [TypeOrmModule.forFeature([Wish])],
  controllers: [WishesController],
  providers: [WishesService],
})
export class WishesModule {}
```

Зарегистрировать `WishesModule` в `imports` у `AppModule` (`src/app.module.ts`).

## 8. Тесты

- `src/wishes/wishes.service.spec.ts` — мок репозитория:
  - `findAll` применяет фильтр статуса, поиск и пагинацию;
  - `findOne` кидает `NotFoundException`;
  - `update` сохраняет изменения и кидает `NotFoundException`;
  - `remove` кидает `NotFoundException` при `affected: 0`.
- `src/wishes/wishes.controller.spec.ts` — что контроллер делегирует в сервис.
- (Опционально) `test/wishes.e2e-spec.ts` на `app.inject()` без реальной БД,
  по образцу `test/app.e2e-spec.ts`.

`npm run lint`, `npm test`, `npm run build` должны проходить.

## 9. Приёмочные проверки (curl)

```bash
# пустой список
curl -s http://localhost:3002/api/wishes
# → {"items":[],"total":0,"page":1,"limit":20}

# создание
curl -s -X POST http://localhost:3002/api/wishes \
  -H "Content-Type: application/json" \
  -d '{"title":"Платье","priceCents":199900,"priority":4}'
# → 201 + объект с id

# фильтры и поиск
curl -s "http://localhost:3002/api/wishes?status=wanted&q=плат&sort=priceCents&order=asc"

# отметка «куплено»
curl -s -X PATCH http://localhost:3002/api/wishes/1 \
  -H "Content-Type: application/json" -d '{"status":"bought"}'

# удаление
curl -s -o /dev/null -w "%{http_code}\n" -X DELETE http://localhost:3002/api/wishes/1
# → 204

# ошибки валидации
curl -s -X POST http://localhost:3002/api/wishes -H "Content-Type: application/json" -d '{}'
# → 400
curl -s -X POST http://localhost:3002/api/wishes -H "Content-Type: application/json" \
  -d '{"title":"x","foo":1}'
# → 400 (forbidNonWhitelisted)
curl -s -X PATCH http://localhost:3002/api/wishes/999999 \
  -H "Content-Type: application/json" -d '{"status":"bought"}'
# → 404
```

## 10. Definition of Done

- [ ] Модуль `wishes` создан и подключён в `AppModule`.
- [ ] Таблица `wishes` создаётся при `DB_SYNC=true`.
- [ ] Все 5 эндпоинтов отвечают по контракту выше, статус-коды совпадают.
- [ ] `PATCH` умеет менять `status` и очищать необязательные поля через `null`.
- [ ] Валидация: пустой `title`, `priceCents < 0`, `priority` вне 1..5,
      лишние поля → `400`.
- [ ] Unit-тесты сервиса и контроллера зелёные, `npm run lint` и `npm run build` проходят.
- [ ] В PR — заметка про `DB_SYNC`/миграцию для продакшена.
