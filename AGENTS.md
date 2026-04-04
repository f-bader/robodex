# Robodex - Agent Development Guide

This guide is for AI coding agents working in the Robodex codebase. Follow these conventions and commands to maintain consistency.

## Project Structure

```
robodex/
├── backend/          # Express.js REST API (TypeScript, Node.js)
├── frontend/         # React + Vite SPA (TypeScript, TailwindCSS v4)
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
npm run recover       # Reset user password (admin script)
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
npm test              # Run all 187 API tests once (Vitest + Supertest)
npm run test:watch    # Watch mode (re-runs on file changes)
npm run test:coverage # Run with coverage report
npx vitest run tests/contacts.test.ts  # Run a single test file
```

The backend has a comprehensive API test suite covering all 60 endpoints across 15 test files. Tests use temporary SQLite databases for isolation and run sequentially. See the `backend-testing` skill for full details.

### E2E Tests (`e2e/`)
```bash
npm test              # Run all 96 Playwright tests (headless Chromium)
npm run test:headed   # Run tests in a visible browser window
npm run test:ui       # Open Playwright UI mode for interactive debugging
npm run report        # Open the HTML test report
npx playwright test events.spec.ts     # Run a single test file
npx playwright test -g "creates a new"  # Run tests matching a pattern
```

The E2E suite has 96 tests across 10 spec files covering all major features end-to-end in a real browser. Tests run sequentially using a single Chromium worker at 1280x720 (desktop viewport).

**Test files:**

| File | Tests | Coverage |
|------|-------|----------|
| `contacts.spec.ts` | 16 | CRUD, validation, grid/list toggle, navigation, event linking from contact |
| `events.spec.ts` | 11 | CRUD, link/unlink contacts, role assignment, multi-select |
| `home.spec.ts` | 8 | Hero, search bar, quick action chips, stats |
| `navigation.spec.ts` | 6 | Desktop AppBar nav links |
| `notes.spec.ts` | 5 | Add, edit, delete notes on contacts |
| `search.spec.ts` | 5 | Search by name, company, email; results navigation |
| `settings.spec.ts` | 6 | Settings sections, backups, email toggle, tag/attribute management |
| `tags-attributes.spec.ts` | 6 | Add/remove tags and attributes, settings management, tag cloud filter |
| `recycle-bin.spec.ts` | 5 | Empty state, soft delete, restore, permanent delete |
| `full-dataset.spec.ts` | 28 | 12-contact dataset: stats, recent contacts, search, tag AND filtering, contact detail, events, cross-feature |

**Architecture:**
- **Auth bypass:** Tests rely on `AUTH_BYPASS=true` (backend) and `VITE_AUTH_BYPASS=true` (frontend) -- no login flow needed
- **Data isolation:** A `cleanSlate` fixture in `helpers.ts` deletes all contacts, events, tags, attributes, and recycle bin items via API before each test
- **Seeding:** Helper functions (`seedContact`, `seedEvent`, `seedTag`, `assignTag`, `linkContactToEvent`, `seedAttribute`, `assignAttribute`, `addNote`, `seedFullDataset`) create test data via direct API calls for speed
- **Web servers:** `playwright.config.ts` starts both backend (port 3000) and frontend (port 5173) dev servers automatically, with `reuseExistingServer` enabled for local dev

CI runs via GitHub Actions (`.github/workflows/ci.yml`) on all PRs to `main`: backend tests (Vitest) and frontend lint + build. Dependabot is configured (`.github/dependabot.yml`) for automated dependency updates with 1-day minimum release age.

## Frontend Architecture

The frontend uses a **Material Design 3** aesthetic implemented purely with TailwindCSS v4 (no MUI library). The primary color is purple, defined via MD3 theme tokens in `index.css`.

### Design System

All UI primitives live in `frontend/src/components/ui/`:

| Component | File | Export | Notes |
|-----------|------|--------|-------|
| Button | `button.tsx` | Named (`{ Button }`) | Variants: filled, outlined, text, tonal, elevated, destructive |
| Card | `card.tsx` | Named (`{ Card, CardContent, CardHeader, CardTitle, CardDescription }`) | MD3 elevation levels |
| Input | `input.tsx` | Named (`{ Input }`) | Basic MD3 input (legacy, prefer TextField) |
| TextField | `TextField.tsx` | Default | Supports `multiline` prop for textarea, `label`, `helperText`, `error` |
| Avatar | `Avatar.tsx` | Default | Props: `firstname`, `lastname`, `photoPath`, `size` (NOT `name`/`src`) |
| Badge | `Badge.tsx` | Default | |
| Chip | `Chip.tsx` | Default | Variants: filled, outlined, tonal. Supports `selected`, `onRemove` |
| Dialog | `Dialog.tsx` | Named (`{ Dialog, DialogTitle, DialogContent, DialogActions }`) | Use instead of `confirm()` |
| Divider | `Divider.tsx` | Default | |
| EmptyState | `EmptyState.tsx` | Default | Icon + title + description + optional action |
| FAB | `FAB.tsx` | Default | Floating action button |
| IconButton | `IconButton.tsx` | Default | |
| Menu | `Menu.tsx` | Default | Dropdown menu |
| Snackbar | `Snackbar.tsx` | Named (`{ showSnackbar, SnackbarContainer }`) | Use `showSnackbar()` instead of `alert()` |
| Tabs | `Tabs.tsx` | Default | |
| Icons | `icons.tsx` | Named (35+ icons) | Inline SVG icons, e.g. `{ HomeIcon, SearchIcon, PlusIcon, ... }` |

### Layout Components

| Component | File | Purpose |
|-----------|------|---------|
| Layout | `components/Layout.tsx` | **Required wrapper** for all pages. Provides BottomNav + SnackbarContainer |
| AppBar | `components/AppBar.tsx` | Top navigation bar. Supports search, back button, desktop nav links |
| BottomNav | `components/BottomNav.tsx` | Mobile bottom navigation (Home, Contacts, Events, Settings). Hidden on desktop |

### Autocomplete Components

| Component | File | Purpose |
|-----------|------|---------|
| TagAutocomplete | `components/TagAutocomplete.tsx` | Tag selector with create-on-the-fly |
| AttributeAutocomplete | `components/AttributeAutocomplete.tsx` | Attribute selector with create-on-the-fly |
| ContactAutocomplete | `components/ContactAutocomplete.tsx` | Contact search/select for event participants |
| TagCloud | `components/TagCloud.tsx` | Filterable tag cloud for contacts page |

### Page Conventions

- **All pages must use `<Layout>`** as their outermost wrapper (provides BottomNav and SnackbarContainer)
- **All pages must use `<AppBar>`** for the top navigation bar (not custom headers)
- **Use `<Dialog>`** instead of browser `confirm()` for delete confirmations
- **Use `showSnackbar()`** instead of `alert()` for user feedback messages
- **Use `catch (err: unknown)`** with type assertions instead of `catch (err: any)` in frontend code
- Mobile: bottom navigation bar with 4 items (Home, Contacts, Events, Settings)
- Desktop (>=768px): top app bar with inline nav buttons, bottom nav hidden

### Pages

| Page | File | Route | Description |
|------|------|-------|-------------|
| HomePage | `pages/HomePage.tsx` | `/` | Google-style search, quick action chips, dashboard cards |
| ContactsPage | `pages/ContactsPage.tsx` | `/contacts` | Grid/list view, tag filtering, search via AppBar |
| ContactDetailPage | `pages/ContactDetailPage.tsx` | `/contacts/:id` | View/edit contact, notes, events, photos |
| EventsPage | `pages/EventsPage.tsx` | `/events` | Event list with tabs (upcoming/past/all) |
| EventDetailPage | `pages/EventDetailPage.tsx` | `/events/:id` | View/edit event with participants |
| SettingsPage | `pages/SettingsPage.tsx` | `/settings` | App settings, passkey management, backups |
| RecycleBinPage | `pages/RecycleBinPage.tsx` | `/recycle-bin` | Soft-deleted contacts, restore/permanent delete |
| LoginPage | `pages/LoginPage.tsx` | `/login` | Passkey authentication |
| SetupPage | `pages/SetupPage.tsx` | `/setup` | Initial setup wizard (password, passkey, email) |

### MD3 Theme Tokens

The theme is defined in `frontend/src/index.css` using TailwindCSS v4's `@theme` block. Key token patterns:
- Colors: `bg-surface`, `text-on-surface`, `bg-primary`, `text-on-primary`, `bg-primary-container`, `text-on-primary-container`, `bg-error-container`, etc.
- Elevation shadows: `shadow-[var(--shadow-elevation-1)]` through `--shadow-elevation-5`
- Border radii: `rounded-[var(--radius-xs)]`, `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-full`
- Opacity: `opacity-38` (disabled state per MD3 spec)

## Code Style Guidelines

### TypeScript Configuration
- **Backend:** `strict: true`, CommonJS modules, target ES2020
- **Frontend:** `strict: true`, ESNext modules, target ES2023, React JSX, path alias `@/*` -> `./src/*`
- **Frontend only:** Enforces `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `noFallthroughCasesInSwitch`
- **Both:** `forceConsistentCasingInFileNames`, `skipLibCheck`

### Imports
**Order:** External packages -> Internal modules -> Types -> Assets/styles
```typescript
// Backend
import { Request, Response } from 'express';
import { ContactService } from '../services/contact.service';
import logger from '../utils/logger';
import type { Contact } from '@robodex/shared';

// Frontend
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { contactApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import type { Contact } from '@robodex/shared';
```

Rules:
- Answer with just super short sentences and keep output to a minimum
- Use named imports over default imports where possible
- Use `type` keyword for type-only imports: `import type { Foo } from '...'`
- Frontend uses path alias `@/` for `src/` directory

### Formatting
- **Indentation:** 2 spaces
- **Semicolons:** Required
- **Quotes:** Single quotes for strings, double quotes for JSX attributes
- **Line length:** ~80-120 chars, no strict limit
- **Trailing commas:** Use for multiline arrays/objects

### Naming Conventions

**Backend:**
- Files: `kebab-case.ts` (e.g., `contact.controller.ts`, `auth.service.ts`)
- Classes: `PascalCase` -- prefer static class methods for controllers/services
- Methods: `camelCase`
- Database fields: `snake_case` (e.g., `user_id`, `created_at`)
- API responses: `snake_case` (matches DB), except Dashboard which uses `camelCase`

**Frontend:**
- Files: `PascalCase.tsx` for components, `camelCase.ts` for utils
- Components: `PascalCase` function components with default export
- Hooks: `camelCase` starting with `use` (e.g., `useAuth`)
- Constants: `UPPER_SNAKE_CASE`
- Variables/functions: `camelCase`

### Types
- Cross-boundary types go in `shared/src/` -- import from `@robodex/shared`, never duplicate
- Use `interface` for object shapes, `type` for unions/intersections
- Prefer explicit return types on functions
- Database/API field names use `snake_case`

### Error Handling

**Backend:** Wrap all async controller methods in `try/catch`. Log via Winston (`logger.error`). Return consistent JSON: `res.status(code).json({ error: 'Message' })`. Use correct HTTP codes: 400, 401, 404, 500.

```typescript
static async getContact(req: Request, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    const contact = ContactService.getContact(req.user.userId, parseInt(req.params.id));
    if (!contact) return res.status(404).json({ error: 'Contact not found' });
    res.json(contact);
  } catch (error) {
    logger.error('Get contact error:', error);
    res.status(500).json({ error: 'Failed to get contact' });
  }
}
```

**Frontend:** Use React Query (`@tanstack/react-query`) for API error handling. Display user-friendly messages; avoid exposing technical details. Use `catch (err: unknown)` with type assertions instead of `catch (err: any)`.

## API Response Patterns

See `API_DOCUMENTATION.md` for full spec. Key patterns:
- **Direct arrays:** `/tags`, `/attributes`, `/events`, `/auth/sessions`, `/auth/passkeys`, `/backups`
- **Single objects:** `/contacts/:id`, POST/PUT `/contacts`
- **Lists with metadata:** `/contacts` -> `{ contacts: [...], total }`, `/contacts/search` -> `{ results: [...], total }`
- **Wrapped settings:** `/settings` -> `{ settings: {...} }`
- **Field naming:** `snake_case` everywhere except Dashboard top-level keys (`camelCase`)

## Authentication & Security

- WebAuthn passkeys only -- password-based login is not supported and must not be added
- A password is used only during initial setup to create the user account
- JWT tokens in HTTP-only cookies
- Protected routes use `authenticateRequest` middleware
- User context: `req.user` with `{ userId, username, sessionId }`
- Single-user app, default username is `'user'`

### Secure Development Rules

These rules MUST be followed when writing or modifying code. They exist to prevent the classes of vulnerabilities found during the security audit (see `SECURITY_PLAN.md`).

1. **SQL injection prevention:** Always use parameterized queries (`?` placeholders) with `better-sqlite3`. Never interpolate user input into SQL strings. Dynamic `UPDATE SET` field lists must only contain hardcoded column name strings (e.g., `fields.push('name = ?')`), never user-supplied values.

2. **Input validation:** Use `express-validator` validation chains on all routes, followed by the `validateRequest` middleware. Validate types, required fields, length limits, and format (email, dates, URLs). Always validate `parseInt()` results for `NaN` using the `parseId()` helper from `utils/validation.ts`.

3. **Authorization (BOLA prevention):** Every service method that operates on a resource (contact, note, event, tag, attribute) MUST verify that the resource belongs to the authenticated `userId`. Always pass `userId` from the controller and include `WHERE user_id = ?` or a JOIN to the owning record in every query. Never operate on resources by ID alone without ownership verification.

4. **Command injection prevention:** Never use `execSync` or `exec` with string interpolation/concatenation. Always use `execFileSync` or `execFile` with argument arrays to avoid shell interpretation.

5. **SSRF prevention:** Before making any server-side HTTP request to a user-provided URL, validate the URL: enforce `http:`/`https:` scheme only, resolve the hostname, and block private/reserved IP ranges (127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16, ::1, fd00::/8).

6. **Secret exposure prevention:** Never return passwords or secrets (e.g., SMTP password) in GET API responses -- use masked placeholders. Never return JWT tokens in JSON response bodies -- use httpOnly cookies exclusively. Never store tokens in `localStorage` on the frontend.

7. **Error handling (info leak prevention):** Never expose raw `error.message` from libraries to API clients in production. Return generic messages for 500 errors (e.g., "Internal server error"). Log full error details server-side only. Do not reflect `req.path` or other user input in error responses.

8. **File serving:** Uploaded files (photos, backups) must be served through authenticated route handlers, not `express.static`. Validate filenames against path traversal (reject anything not matching `[\w.-]+`).

9. **Security headers:** Keep `helmet()` enabled with CSP configured for production. Configure HSTS with `maxAge: 31536000`, `includeSubDomains: true`, `preload: true` in production.

10. **Cookie security:** Always set `httpOnly: true` and `sameSite: 'strict'` on auth cookies. Default `secure: true` -- only disable when `NODE_ENV === 'development'`.

11. **Frontend security:** Never use `dangerouslySetInnerHTML`, `innerHTML`, `eval()`, or `new Function()`. Always render user content through React JSX expressions (auto-escaped). Use `withCredentials: true` on axios for cookie-based auth -- do not use `Authorization` headers with tokens from localStorage.

## Database

- **Engine:** better-sqlite3 (SQLite), stored at `data/robodex.db` (gitignored)
- **Migrations:** Manual, in `backend/src/models/database.ts`
- **Schema:** All tables use `snake_case` field names
- **Soft deletes:** Contacts use `deleted_at` for recycle bin

## Important Rules

1. Never commit secrets -- database files, uploads, backups, `.env` are gitignored
2. Use `npm run dev` in backend for auto-reload during development
3. Frontend expects specific API response formats -- see `API_DOCUMENTATION.md` and `API_AUDIT.md`
4. No breaking schema changes without writing a migration and updating `shared/` types
5. Always import shared types from `@robodex/shared`, never duplicate type definitions
6. No emojis in code or commits unless explicitly requested
7. Update `API_DOCUMENTATION.md` when adding/modifying endpoints

## Search

Contact search (`GET /api/contacts/search?q=<term>`) matches against:
- Contact fields: `firstname`, `lastname`, `title`, `company`, `email`
- **Tag names** associated with the contact (via `contact_tags` + `tags` join)
- **Attribute names** associated with the contact (via `contact_attributes` + `personal_attributes` join)
- **Note content** on the contact (via `notes` table)

The search uses `LIKE %term%` (case-insensitive in SQLite for ASCII). Results are limited to 100 and enriched with tags, attributes, and notes_count.

## Key Files

- `API_DOCUMENTATION.md` - Complete API spec with JSON samples
- `API_AUDIT.md` - Known issues, response format patterns, testing checklist
- `shared/src/types.ts` - All shared TypeScript interfaces
- `shared/src/api.ts` - API request/response types
- `backend/src/models/database.ts` - Database schema and migrations
- `backend/vitest.config.ts` - Vitest test runner configuration
- `backend/tests/helpers.ts` - Test app factory (`createTestApp()`) and data factory functions
- `backend/tests/setup.ts` - Global test env var setup (runs before imports)
- `e2e/playwright.config.ts` - Playwright config with webServer setup for backend + frontend
- `e2e/tests/helpers.ts` - E2E seed functions (`seedContact`, `seedEvent`, `seedTag`, `assignTag`) and `cleanSlate` fixture
- `frontend/src/index.css` - MD3 theme tokens (TailwindCSS v4 `@theme` block)
- `frontend/src/components/Layout.tsx` - Required page wrapper (BottomNav + SnackbarContainer)
- `frontend/src/components/AppBar.tsx` - Top navigation bar with search support
- `frontend/src/components/BottomNav.tsx` - Mobile bottom navigation
- `frontend/src/components/ui/` - All UI primitives (16 components)
- `frontend/src/lib/api/` - API client functions organized by domain
- `frontend/eslint.config.js` - ESLint config (flat config, typescript-eslint + react-hooks + react-refresh)
