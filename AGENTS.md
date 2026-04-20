# Robodex - Agent Development Guide

This guide is for AI coding agents working in the Robodex codebase. Follow these conventions and commands to maintain consistency.

## Project Structure

```
robodex/
├── backend/          # Express 5 REST API (TypeScript, Node.js)
├── frontend/         # React 19 + Vite SPA (TypeScript, TailwindCSS v4)
├── shared/           # Shared TypeScript types between frontend/backend
├── e2e/              # Playwright end-to-end tests (TypeScript)
├── data/             # SQLite database files (gitignored)
├── uploads/          # User-uploaded files (gitignored)
└── backups/          # Database backups (gitignored)
```

Simple monorepo -- each package has its own `package.json` and must be built/run separately.

## Build, Lint & Test Commands

### Backend (`backend/`)
```bash
npm run dev           # Start dev server with tsx watch (port 3000)
npm run build         # Compile TypeScript (tsc) to dist/
npm start             # Run compiled production build
npm run migrate       # Run database migrations
npm run seed          # Seed database with sample data
npm run clean         # Clean database (admin script)
```

### Frontend (`frontend/`)
```bash
npm run dev           # Start Vite dev server (port 5173)
npm run build         # tsc -b && vite build (type-check + bundle)
npm run lint          # ESLint on all .ts/.tsx files
npm run preview       # Preview production build locally
```

### Shared Types (`shared/`)
```bash
npm run build         # Compile types to dist/ (tsc)
npm run watch         # Watch mode for type compilation
npm run clean         # Remove dist/
```

### Testing (`backend/`)
```bash
npm test                                 # Run all API tests (Vitest + Supertest)
npm run test:watch                       # Watch mode
npm run test:coverage                    # Coverage report
npx vitest run tests/contacts.test.ts    # Single test file
npx vitest run tests/tags.test.ts -t "creates a tag"  # Single test by name
```

Tests use temporary SQLite databases for isolation and run sequentially (`fileParallelism: false`). Timeouts: 15s for both tests and hooks. See the `backend-testing` skill for full details.

### E2E Tests (`e2e/`)
```bash
npm test                                   # Run all Playwright tests (headless Chromium)
npm run test:headed                        # Visible browser
npm run test:ui                            # Playwright UI mode
npx playwright test events.spec.ts         # Single spec file
npx playwright test -g "creates a new"     # Match test name pattern
```

Auth is bypassed via `AUTH_BYPASS=true` / `VITE_AUTH_BYPASS=true`. `playwright.config.ts` starts both dev servers automatically. The `cleanSlate` fixture uses `{ auto: true }` and runs before every test.

## Code Style Guidelines

### Imports
**Order:** External packages -> Internal modules -> Types

```typescript
// Backend
import { Request, Response } from 'express';
import { ContactService } from '../services/contact.service';
import type { Contact } from '@robodex/shared';

// Frontend (verbatimModuleSyntax enforces `import type`)
import { useState } from 'react';
import { contactApi } from '@/lib/api';
import type { Contact } from '@robodex/shared';
```

- Use named imports over default imports where possible
- Use `type` keyword for type-only imports: `import type { Foo } from '...'`
- Frontend uses path alias `@/` for `src/` directory

### Formatting
- 2 spaces indentation, semicolons required
- Single quotes for strings, double quotes for JSX attributes
- Trailing commas on multiline arrays/objects

### Naming Conventions

**Backend:** Files: `kebab-case.ts` (e.g. `contact.controller.ts`). Classes: `PascalCase` with static methods. DB/API fields: `snake_case`.

**Frontend:** Files: `PascalCase.tsx` for components, `camelCase.ts` for utils. Components: `PascalCase` with default export. Variables/functions: `camelCase`. Constants: `UPPER_SNAKE_CASE`.

### Types
- Cross-boundary types go in `shared/src/` -- import from `@robodex/shared`, never duplicate
- `shared/src/types.ts` for domain models, `shared/src/api.ts` for API request/response contracts
- Use `interface` for object shapes, `type` for unions/intersections
- Prefer explicit return types on functions

### Error Handling

**Backend:** Wrap controller methods in `try/catch`. Log via `logger.error`. Return `res.status(code).json({ error: 'Message' })`. Use correct HTTP codes (400, 401, 404, 500). Never expose raw error messages to clients. Use `catch (error: unknown)` in new code.

**Frontend:** Use TanStack React Query v5 for server state and API error handling. Use `catch (err: unknown)` with type assertions, never `catch (err: any)`. Use `showSnackbar()` for user feedback, `<Dialog>` for confirmations -- never `alert()` or `confirm()`.

### Frontend Conventions
- All pages must use `<Layout>` wrapper and `<AppBar>` for navigation
- UI primitives in `frontend/src/components/ui/` (Button, Card, TextField, Dialog, Chip, etc.)
- MD3 aesthetic via TailwindCSS v4 `@theme` tokens in `index.css` (no `tailwind.config.*` file)
- Mobile bottom nav, desktop (>=1024px / `lg:` breakpoint) top app bar
- Dark mode via `useTheme` hook toggling `html.dark` class
- React Router DOM v7 with centralized routes in `App.tsx`
- Custom SVG icons in `icons.tsx` -- do not use icon libraries
- Axios HTTP client with cookie-based auth; Vite proxies `/api` to `http://localhost:3000`

## Security Rules

1. **SQL:** Always use parameterized queries (`?` placeholders), never interpolate user input
2. **Validation:** Use `express-validator` on all routes with `validateRequest` middleware
3. **Authorization:** Every service method must verify resource belongs to `userId` via `WHERE user_id = ?`
4. **No command injection:** Use `execFileSync` with argument arrays, never `exec` with string interpolation
5. **No secret exposure:** Never return passwords/JWT in JSON responses; use httpOnly cookies only
6. **Frontend:** Never use `dangerouslySetInnerHTML`, `innerHTML`, `eval()`, or `new Function()`

## Database

- **Engine:** better-sqlite3 (SQLite), stored at `data/robodex.db` (gitignored)
- **Migrations:** In `backend/src/migrations/migrate.ts`, run automatically on startup
- **Schema:** All tables use `snake_case` field names
- **Soft deletes:** Contacts use `deleted_at` for recycle bin

## Important Rules

1. Never commit secrets -- database files, uploads, backups, `.env` are gitignored
2. Frontend expects specific API response formats -- see `API_DOCUMENTATION.md`
3. No breaking schema changes without a migration and updating `shared/` types
4. Always import shared types from `@robodex/shared`, never duplicate
5. No emojis in code or commits unless explicitly requested
6. Update `API_DOCUMENTATION.md` when adding/modifying endpoints
7. Update `LICENSE`, `NOTICE`, and `THIRD_PARTY_NOTICES.md` when release licensing, bundled asset provenance, or third-party attribution requirements change
8. Use Conventional Commits for branch history and PRs merged to `main` because Docker releases are versioned automatically from conventional commit history (`feat:` -> minor, `fix:` and similar -> patch, `BREAKING CHANGE` / `!` -> major)
9. Before creating a PR, run the relevant local verification commands for every touched package and fix failures first. Frontend changes require `cd frontend && npm run lint && npm run build`; backend changes require at least the relevant backend tests and `cd backend && npm run build`; shared type changes require `cd shared && npm run build` plus rebuilding dependent packages; e2e changes require the relevant Playwright spec when feasible.

## Key Files

- `API_DOCUMENTATION.md` - Complete API spec
- `LICENSE` - Repository license text
- `NOTICE` - Project-level licensing and trademark notice
- `THIRD_PARTY_NOTICES.md` - Third-party attribution, license, and provenance notes
- `shared/src/types.ts` - Domain model interfaces
- `shared/src/api.ts` - API request/response contracts
- `backend/src/migrations/migrate.ts` - Database migrations
- `backend/src/models/database.ts` - Database connection and schema
- `backend/tests/helpers.ts` - Test app factory and data factories
- `e2e/tests/helpers.ts` - E2E seed functions and `cleanSlate` fixture
- `frontend/src/index.css` - MD3 theme tokens (TailwindCSS v4 `@theme`)
- `frontend/src/components/ui/` - All UI primitives
- `frontend/src/lib/api/` - Axios-based API client functions by domain
