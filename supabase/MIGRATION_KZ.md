# План миграции в контур Казахстана

## Контекст
С 2026 года закон РК требует хранения персональных данных граждан РК
на территории Казахстана. Данный документ описывает план миграции
с Supabase Cloud на инфраструктуру в РК.

## Текущая архитектура (Supabase Cloud)

```
[Browser] ──► Supabase Cloud (AWS eu-central-1)
              ├── PostgreSQL (БД)
              ├── Auth (JWT)
              ├── Storage (файлы заказов)
              ├── Realtime (WebSocket)
              └── Edge Functions (Deno)
```

## Подготовка к миграции (уже сделано)

1. **`src/lib/db.ts`** — абстракция базы данных. Все CRUD-операции идут
   через этот модуль. При миграции меняем только его реализацию.

2. **`supabase/rls_policies.sql`** — RLS-политики в SQL-формате, портируемые
   на любой PostgreSQL.

3. **`.env.example`** — шаблон переменных окружения, легко перенастроить
   на новый хост.

## Варианты миграции

### Вариант A: Supabase Self-Hosted в РК (рекомендуемый)

**Описание:** развернуть Supabase целиком на VPS в Казахстане.

**Хостинг:**
- PS.kz / Beget.kz / Hetzner (Казахстан) — от 15 000 ₸/мес
- Минимум: 4 vCPU, 8 GB RAM, 100 GB SSD

**Шаги:**
1. Арендовать VPS в РК
2. Установить Docker + Docker Compose
3. Развернуть Supabase Self-Hosted:
   ```bash
   git clone https://github.com/supabase/supabase
   cd supabase/docker
   cp .env.example .env
   # настроить переменные
   docker compose up -d
   ```
4. Экспортировать схему и данные:
   ```bash
   # На Supabase Cloud
   supabase db dump --linked > schema.sql
   supabase db dump --linked --data-only > data.sql
   ```
5. Импортировать на новый сервер:
   ```bash
   psql -h localhost -U postgres -d postgres < schema.sql
   psql -h localhost -U postgres -d postgres < data.sql
   ```
6. Перенести файлы из Storage:
   ```bash
   # Скачать все файлы через Supabase CLI
   supabase storage ls order-files --recursive --linked | \
     xargs -I{} supabase storage cp "order-files/{}" ./backup/{}
   # Загрузить на новый сервер
   ```
7. Обновить `.env`:
   ```
   VITE_SUPABASE_URL="https://supabase.qaz-jihaz.kz"
   VITE_SUPABASE_PUBLISHABLE_KEY="new-anon-key"
   ```
8. Применить RLS-политики:
   ```bash
   psql -h localhost -U postgres -d postgres < supabase/rls_policies.sql
   ```
9. Настроить SSL (Let's Encrypt / Nginx)
10. Настроить ежедневные бэкапы (pg_dump + cron)

**Изменения в коде:** НОЛЬ — только `.env` файл.

### Вариант B: Только PostgreSQL + свой API

**Описание:** отказ от Supabase, чистый PostgreSQL + Node.js API.

**Шаги:**
1. Поднять PostgreSQL 16 на VPS
2. Написать REST API (Express/Fastify) — замена PostgREST
3. Переписать `src/lib/db.ts` — вызовы к своему API
4. Реализовать Auth (Passport.js / собственный JWT)
5. Файловое хранилище: MinIO (S3-compatible)

**Трудозатраты:** ~80-120 часов разработки
**Не рекомендуется** на текущем этапе.

### Вариант C: Гибрид

**Описание:** Auth остаётся в Supabase Cloud, данные — в РК.

- Auth не содержит персональных данных (только email + hashed password)
- БД с заказами и файлы — на сервере в РК
- Edge Functions — перенести на Deno Deploy или свой сервер

**Сложность:** средняя, но требует раздельной инфраструктуры.

## Таблицы с персональными данными (нужна миграция)

| Таблица | ПД | Приоритет |
|---------|-----|-----------|
| `orders` | ФИО, телефон, email | Высокий |
| `profiles` | ФИО, телефон, email | Высокий |
| `order_files` | файлы клиентов | Высокий |
| `suppliers` | контактные лица | Средний |
| `user_roles` | user_id (UUID) | Низкий |
| `site_settings` | нет ПД | Не требуется |
| `warehouse_*` | нет ПД | Не требуется |

## Рекомендуемый таймлайн

| Когда | Действие |
|-------|----------|
| Сейчас | Использовать Supabase Cloud Pro ($25/мес) |
| Q2 2026 | Арендовать VPS в РК, тестировать Self-Hosted |
| Q3 2026 | Миграция данных, переключение DNS |
| Далее | Поддержка Self-Hosted (~5000 ₸/мес хостинг) |

## Чек-лист перед миграцией

- [ ] VPS арендован (4+ vCPU, 8+ GB RAM)
- [ ] Docker установлен
- [ ] Supabase Self-Hosted развёрнут
- [ ] SSL настроен (сертификат)
- [ ] Схема БД импортирована
- [ ] RLS-политики применены
- [ ] Данные мигрированы
- [ ] Файлы из Storage перенесены
- [ ] `.env` обновлён
- [ ] Бэкапы настроены (ежедневно)
- [ ] Мониторинг (UptimeRobot / Grafana)
- [ ] DNS обновлён
- [ ] Старый проект Supabase Cloud удалён
