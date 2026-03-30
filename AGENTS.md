# Robodex - Agent Development Guide

This guide is for AI coding agents working in the Robodex codebase. Follow these conventions and commands to maintain consistency.

## Project Structure

```
robodex/
├── backend/          # Express.js REST API (TypeScript, Node.js)
├── frontend/         # React + Vite SPA (TypeScript, TailwindCSS v4)
├── shared/           # Shared TypeScript types between frontend/backend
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
npm test              # Run all 156 API tests once (Vitest + Supertest)
npm run test:watch    # Watch mode (re-runs on file changes)
npm run test:coverage # Run with coverage report
npx vitest run tests/contacts.test.ts  # Run a single test file
```

The backend has a comprehensive API test suite covering all 60 endpoints across 14 test files. Tests use temporary SQLite databases for isolation and run sequentially. See the `backend-testing` skill for full details.

No frontend tests or CI/CD pipelines are configured yet.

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

**Frontend:** Use React Query (`@tanstack/react-query`) for API error handling. Display user-friendly messages; avoid exposing technical details.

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

## Key Files

- `API_DOCUMENTATION.md` - Complete API spec with JSON samples
- `API_AUDIT.md` - Known issues, response format patterns, testing checklist
- `shared/src/types.ts` - All shared TypeScript interfaces
- `shared/src/api.ts` - API request/response types
- `backend/src/models/database.ts` - Database schema and migrations
- `backend/vitest.config.ts` - Vitest test runner configuration
- `backend/tests/helpers.ts` - Test app factory (`createTestApp()`) and data factory functions
- `backend/tests/setup.ts` - Global test env var setup (runs before imports)
- `frontend/src/lib/api/` - API client functions organized by domain
- `frontend/eslint.config.js` - ESLint config (flat config, typescript-eslint + react-hooks + react-refresh)
