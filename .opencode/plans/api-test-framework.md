# Robodex API Testing Framework Plan

## Status: Complete

All 156 tests pass across 14 test files, covering all 60 API endpoints.

## Overview
Comprehensive automated testing framework using **Vitest + Supertest** covering all 60 API endpoints with both happy-path and error-case testing.

## Architecture Decisions
- **Vitest** as test runner (TypeScript-native, fast)
- **Supertest** for HTTP-level testing against the real Express app
- **Temp SQLite DB per suite** for isolation (each test file gets its own DB)
- **AUTH_BYPASS=true** for most tests; `auth.test.ts` also tests real passkey/setup auth
- **No mocking** -- tests run against real Express + real SQLite
- **Factory functions call real API endpoints** -- catches serialization bugs
- **Sequential file execution** to avoid DB singleton conflicts

## Key Technical Challenges Solved

1. **App isolation:** `index.ts` calls `startServer()` at import time. Tests use `createTestApp()` in `helpers.ts` which builds an identical Express app without `listen()` or cron jobs.

2. **DB singleton:** The database module uses `let db = null`. `createTestApp()` calls `closeDatabase()` before each init and mutates the config singleton to point at a temp DB.

3. **Auth cache:** The auth middleware caches `_devUserId`. Added `_resetDevUser()` export to `src/middleware/auth.ts` so tests reset it between suites.

4. **ESM imports:** `require()` calls fail under Vitest's ESM transform. Switched to top-level ESM imports (`import config from '../src/config'`). Works because `setup.ts` sets env vars before any imports.

5. **Nested test contexts:** Auth tests need both AUTH_BYPASS=true and false apps. Split into two top-level `describe` blocks with separate `createTestApp()` calls to avoid DB singleton conflicts.

## Files Created

### Infrastructure (4 files)
1. `backend/vitest.config.ts` -- Vitest configuration (sequential, 15s timeout)
2. `backend/tests/setup.ts` -- Global env var setup (JWT_SECRET, AUTH_BYPASS, etc.)
3. `backend/tests/helpers.ts` -- createTestApp(), factory functions (createContact, createTag, etc.)
4. `backend/package.json` -- Added test, test:watch, test:coverage scripts

### Test Files (14 files, 156 tests)
| File | Tests | Coverage |
|------|-------|----------|
| `health.test.ts` | 2 | /health |
| `auth.test.ts` | 18 | Setup, passkey auth, /me, sessions, passkeys, email |
| `tags.test.ts` | 10 | CRUD, duplicates, not-found |
| `attributes.test.ts` | 10 | CRUD, duplicates, not-found |
| `contacts.test.ts` | 17 | CRUD, search, pagination, filtering |
| `contacts-notes.test.ts` | 11 | CRUD on nested notes |
| `contacts-relations.test.ts` | 10 | Tag/attribute assignment and removal |
| `contacts-photos.test.ts` | 7 | Upload, retrieve, delete photos |
| `events.test.ts` | 18 | CRUD, attendees, upcoming/past |
| `dashboard.test.ts` | 6 | Stats, recent contacts, upcoming events |
| `recycle-bin.test.ts` | 12 | Soft delete, restore, permanent delete |
| `settings.test.ts` | 7 | Get/update settings |
| `backups.test.ts` | 7 | Create, list, download, delete |
| `integration/workflows.test.ts` | 21 | Cross-cutting user journeys |

### Modified Source Files
- `backend/src/middleware/auth.ts` -- Added `_resetDevUser()` export
- `backend/package.json` -- Added test scripts and devDependencies (vitest, supertest)
