# Robodex - Agent Development Guide

This guide is for AI coding agents working in the Robodex codebase. Follow these conventions and commands to maintain consistency.

---

## 🏗️ Project Structure

```
robodex/
├── backend/          # Express.js REST API (TypeScript, Node.js)
├── frontend/         # React + Vite SPA (TypeScript, TailwindCSS)
├── shared/           # Shared TypeScript types between frontend/backend
├── data/             # SQLite database files (gitignored)
├── uploads/          # User-uploaded files (gitignored)
└── backups/          # Database backups (gitignored)
```

**Monorepo Note:** This is a simple monorepo. Each package (`backend`, `frontend`, `shared`) has its own `package.json` and must be built/run separately.

---

## 🔧 Build, Lint & Test Commands

### Backend (`backend/`)
```bash
npm run dev           # Start dev server with auto-reload (port 3000)
npm run build         # Compile TypeScript to dist/
npm start             # Run compiled production build
npm run migrate       # Run database migrations
npm run recover       # Reset user password (admin script)
npm run clean         # Clean database (admin script)
```

**No test suite exists yet.** If adding tests, use a framework like Jest or Vitest.

### Frontend (`frontend/`)
```bash
npm run dev           # Start Vite dev server (port 5173)
npm run build         # Build for production (outputs to dist/)
npm run lint          # Run ESLint on all .ts/.tsx files
npm run preview       # Preview production build locally
```

**No test suite exists yet.** If adding tests, use Vitest (already compatible with Vite).

### Shared Types (`shared/`)
No build commands. Types are consumed directly via `@robodex/shared` package reference.

---

## 📝 Code Style Guidelines

### TypeScript Configuration
- **Backend:** `strict: true`, CommonJS modules, target ES2020
- **Frontend:** `strict: true`, ESNext modules, React JSX, path alias `@/*` → `./src/*`
- **Both:** Enforce `noUnusedLocals`, `noUnusedParameters`, `forceConsistentCasingInFileNames`

### Imports
**Order:** External packages → Internal modules → Types → Assets/styles
```typescript
// Backend example
import { Request, Response } from 'express';
import { ContactService } from '../services/contact.service';
import logger from '../utils/logger';
import type { Contact } from '@robodex/shared';

// Frontend example
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { contactApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import type { Contact } from '@robodex/shared';
```

**Rules:**
- Use named imports over default imports where possible
- Group imports by source (stdlib, npm packages, local files)
- Use `type` keyword for type-only imports: `import type { Contact } from '...'`
- Frontend uses path alias `@/` for `src/` directory

### Formatting
- **Indentation:** 2 spaces
- **Semicolons:** Required
- **Quotes:** Single quotes for strings, double quotes for JSX attributes
- **Line length:** No strict limit, but keep readable (~80-120 chars)
- **Trailing commas:** Use for multiline arrays/objects

### Naming Conventions

#### Backend
- **Files:** `kebab-case.ts` (e.g., `contact.controller.ts`, `auth.service.ts`)
- **Classes:** `PascalCase` (e.g., `ContactController`, `AuthService`)
- **Methods:** `camelCase` (e.g., `getContacts()`, `createContact()`)
- **Database fields:** `snake_case` (e.g., `user_id`, `created_at`, `photo_path`)
- **API responses:** Mostly `snake_case` (matches DB), except Dashboard which uses `camelCase`
- **Static methods:** Prefer static class methods over standalone functions for controllers/services

#### Frontend
- **Files:** `PascalCase.tsx` for components, `camelCase.ts` for utils (e.g., `ContactDetailPage.tsx`, `api-client.ts`)
- **Components:** `PascalCase` function components with default export
- **Hooks:** `camelCase` starting with `use` (e.g., `useAuth`, `useContacts`)
- **Constants:** `UPPER_SNAKE_CASE` (e.g., `CONTACT_FREQUENCY_PRESETS`)
- **Variables/functions:** `camelCase`

### Types
- Define types in `shared/src/` for cross-boundary data structures
- Use `interface` for object shapes, `type` for unions/intersections
- Prefer explicit return types on functions
- Use `snake_case` for database/API field names (matches backend schema)

**Example:**
```typescript
// shared/src/types.ts
export interface Contact {
  id: number;
  user_id: number;
  firstname: string;
  lastname?: string;
  created_at: string;
  updated_at: string;
}
```

### Error Handling

#### Backend
- Wrap all async controller methods in `try/catch`
- Log errors using Winston logger: `logger.error('Context:', error)`
- Return consistent error responses: `res.status(code).json({ error: 'Message' })`
- Use HTTP status codes correctly: 400 (bad request), 401 (unauthorized), 404 (not found), 500 (server error)

**Example:**
```typescript
static async getContact(req: Request, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    const contact = ContactService.getContact(req.user.userId, parseInt(req.params.id));
    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }
    res.json(contact);
  } catch (error) {
    logger.error('Get contact error:', error);
    res.status(500).json({ error: 'Failed to get contact' });
  }
}
```

#### Frontend
- Use React Query for API error handling
- Display user-friendly error messages (avoid exposing technical details)
- Use `alert()` for critical errors (temporary, consider toast library)

---

## 🌐 API Response Format Conventions

**See `API_DOCUMENTATION.md` for full API spec.**

### Response Patterns
1. **Arrays without metadata:** Return directly `[...]`
   - `/tags`, `/attributes`, `/events`, `/auth/sessions`, `/auth/passkeys`, `/backups`
2. **Single objects:** Return directly `{...}`
   - `/contacts/:id`, POST/PUT `/contacts`, POST `/backups`
3. **Lists with metadata:** Wrap in object
   - `/contacts` → `{ contacts: [...], total: number }`
   - `/contacts/search` → `{ results: [...], total: number }`
4. **Settings:** Always wrapped
   - `/settings` → `{ settings: {...} }`

### Field Naming
- **Database/API responses:** Use `snake_case` (e.g., `user_id`, `created_at`)
- **Dashboard exception:** Uses `camelCase` for top-level keys (`reconnectReminders`, `upcomingBirthdays`)
- **Frontend requests:** Settings endpoint accepts both `camelCase` and `snake_case`

---

## 🔐 Authentication & Security

- **Auth method:** WebAuthn passkeys + optional password fallback
- **Sessions:** JWT tokens stored in HTTP-only cookies
- **Middleware:** All protected routes use `authenticateRequest` middleware
- **User context:** Available as `req.user` with `{ userId, username, sessionId }`
- **Single-user app:** Default username is `'user'`

---

## 🗃️ Database

- **Engine:** better-sqlite3 (SQLite)
- **Location:** `data/robodex.db` (gitignored)
- **Migrations:** Managed manually in `backend/src/models/database.ts`
- **Schema:** All tables use `snake_case` field names
- **Soft deletes:** Contacts use `deleted_at` field for recycle bin

---

## 🚨 Important Rules

1. **Never commit secrets:** Database files, uploads, backups, and `.env` are gitignored
2. **Always restart backend after changes:** Use `npm run dev` for auto-reload
3. **Validate API responses:** Frontend expects specific formats (see `API_DOCUMENTATION.md` and `API_AUDIT.md`)
4. **No breaking schema changes:** If modifying database, write migration and update types in `shared/`
5. **Type safety:** Always import shared types from `@robodex/shared`, never duplicate
6. **Consistent error messages:** Use descriptive, user-facing error text
7. **No emojis in code/commits:** Unless explicitly requested by user
8. **Document API changes:** Update `API_DOCUMENTATION.md` if adding/modifying endpoints

---

## 📚 Key Files to Reference

- `API_DOCUMENTATION.md` - Complete API specification with JSON samples
- `API_AUDIT.md` - Known issues, response format patterns, testing checklist
- `shared/src/types.ts` - All shared TypeScript interfaces
- `shared/src/api.ts` - API request/response types
- `backend/src/models/database.ts` - Database schema and initialization
- `frontend/src/lib/api/` - API client functions organized by domain

---

## 🛠️ Development Workflow

1. **Start backend:** `cd backend && npm run dev`
2. **Start frontend:** `cd frontend && npm run dev`
3. **Make changes:** Edit files, server auto-reloads
4. **Test manually:** Use browser at `http://localhost:5173`
5. **Lint frontend:** `cd frontend && npm run lint`
6. **Build for production:** Run `npm run build` in both backend and frontend

**No CI/CD or automated tests exist yet.** Consider adding these for production readiness.
