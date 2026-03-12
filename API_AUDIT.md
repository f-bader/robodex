# API Response Format Audit - Issues Found

## Summary

This document identifies all snake_case/camelCase mismatches and response format inconsistencies between the backend and frontend.

---

## 🔴 Critical Issues (Breaking Functionality)

### 1. ✅ FIXED - Settings API Response Wrapper
**Location:** `backend/src/controllers/admin.controllers.ts:70`
**Issue:** Backend returns `{ settings: {...} }` but frontend expects `Settings` object directly.
**Status:** Frontend API layer extracts `.settings` properly (line 38 in `frontend/src/lib/api/index.ts`)

### 2. 🔴 FOUND - Session `device_info` vs `user_agent` Mismatch
**Location:** `backend/src/services/auth.service.ts:316`
**Issue:** 
- Backend returns: `user_agent`
- Frontend expects: `device_info` (per `SessionListItem` interface in `shared/src/api.ts:93`)

**Impact:** Settings page will not display session device information correctly.

**Fix Required:**
- Option A: Change backend to return `device_info` instead of `user_agent`
- Option B: Update `SessionListItem` interface to use `user_agent`

**Recommendation:** Change backend to match the shared type (Option A).

---

## ✅ Already Fixed Issues

### 1. Tags API
**Fixed:** Changed from `{ tags: [...] }` to `[...]` directly
**File:** `backend/src/controllers/feature.controllers.ts:12`

### 2. Attributes API
**Fixed:** Changed from `{ attributes: [...] }` to `[...]` directly
**File:** `backend/src/controllers/feature.controllers.ts:91`

### 3. Notes API
**Fixed:** Changed from `{ notes: [...] }` to `[...]` directly
**File:** `backend/src/controllers/feature.controllers.ts:170`

### 4. Events API
**Fixed:** Changed from `{ events: [...] }` to `[...]` directly
**File:** `backend/src/controllers/feature.controllers.ts:223`

### 5. Contact Events API
**Fixed:** Changed from `{ events: [...] }` to `[...]` directly
**File:** `backend/src/controllers/feature.controllers.ts:328`

### 6. Sessions API
**Fixed:** Changed from `{ sessions: [...] }` to `[...]` directly
**File:** `backend/src/controllers/auth.controller.ts:223`

### 7. Passkeys API
**Fixed:** Changed from `{ passkeys: [...] }` to `[...]` directly
**File:** `backend/src/controllers/auth.controller.ts:287`

### 8. Backups API (List)
**Fixed:** Changed from `{ backups: [...] }` to `[...]` directly
**File:** `backend/src/controllers/admin.controllers.ts:11`

### 9. Backups API (Create)
**Fixed:** Changed from `{ success: true, backup: {...} }` to `{...}` directly
**File:** `backend/src/controllers/admin.controllers.ts:22`

### 10. Recycle Bin API
**Fixed:** Changed from `{ contacts: [...] }` to `[...]` directly
**File:** `backend/src/controllers/feature.controllers.ts:373`

### 11. Contact API (Get Single)
**Fixed:** Changed from `{ contact: {...} }` to `{...}` directly
**File:** `backend/src/controllers/contact.controller.ts:39`

### 12. Contact API (Create)
**Fixed:** Changed from `{ contact: {...} }` to `{...}` directly
**File:** `backend/src/controllers/contact.controller.ts:62`

### 13. Contact API (Update)
**Fixed:** Changed from `{ contact: {...} }` to `{...}` directly
**File:** `backend/src/controllers/contact.controller.ts:86`

### 14. Photo Upload API
**Fixed:** Changed from `{ photo_path: ... }` to `{ photoUrl: ... }`
**File:** `backend/src/controllers/photo.controller.ts:79`

### 15. Contact Search API
**Fixed:** Returns `{ results: [...], total: number }` (correct format)
**File:** `backend/src/controllers/contact.controller.ts:131`

### 16. Dashboard API
**Fixed:** Returns camelCase properties directly
**File:** `backend/src/controllers/feature.controllers.ts:347-359`

### 17. Settings Update API
**Fixed:** Accepts both camelCase and snake_case properties
**File:** `backend/src/controllers/admin.controllers.ts:77-138`

---

## ⚠️ Potential Issues (Needs Verification)

### 1. Settings GET API - Response Extraction
**Location:** `frontend/src/lib/api/index.ts:38`
**Current:** `return data;` 
**Backend Returns:** `{ settings: {...} }`
**Expected by Frontend:** `Settings` object

**Status:** Frontend doesn't seem to use settings GET API currently (not found in pages). The SettingsPage uses hardcoded state instead of fetching from backend.

**Recommendation:** Frontend should fetch settings on mount and populate the form. Needs implementation in SettingsPage.

---

## 📊 Response Format Patterns

### Pattern 1: Arrays Returned Directly
These endpoints return arrays without wrapper objects:
- `/tags` → `Tag[]`
- `/attributes` → `PersonalAttribute[]`
- `/events` → `EventWithContacts[]`
- `/contacts/:id/notes` → `Note[]`
- `/contacts/:id/events` → `EventWithRole[]`
- `/auth/sessions` → `Session[]`
- `/auth/passkeys` → `Passkey[]`
- `/backups` → `Backup[]`
- `/recycle-bin` → `Contact[]`

### Pattern 2: Objects Returned Directly
These endpoints return single objects without wrapper:
- `/contacts/:id` → `ContactWithRelations`
- POST `/contacts` → `ContactWithRelations`
- PUT `/contacts/:id` → `ContactWithRelations`
- POST `/backups` → `Backup`

### Pattern 3: Objects with Metadata (Wrapped)
These endpoints return wrapped objects with metadata:
- `/contacts` → `{ contacts: ContactWithRelations[], total: number }`
- `/contacts/search` → `{ results: ContactWithRelations[], total: number }`
- `/settings` → `{ settings: Settings }`

### Pattern 4: WebAuthn Options (Wrapped)
These endpoints wrap options in an object:
- `/auth/setup/passkey/options` → `{ options: PublicKeyCredentialCreationOptions }`
- `/auth/login/passkey/options` → `{ options: PublicKeyCredentialRequestOptions }`

---

## 🎯 Naming Conventions

### Database & API Response Fields (snake_case)
All database fields and most API responses use snake_case:
- `user_id`
- `created_at`
- `updated_at`
- `deleted_at`
- `photo_path`
- `last_contact`
- `contact_frequency`
- `note_date`
- `event_date`
- `device_name`
- `credential_id`
- `public_key`
- `last_used_at`
- `user_agent`
- `last_activity`
- `email_notifications_enabled`
- `daily_reminder_time`
- `smtp_host`
- `smtp_port`
- `smtp_user`
- `smtp_password`
- `smtp_from`
- `size_bytes`
- `tag_id`
- `attribute_id`
- `contact_id`
- `event_id`
- `passkey_id`

### Dashboard Response Fields (camelCase)
Exception: Dashboard endpoint returns camelCase for top-level keys:
- `reconnectReminders`
- `upcomingBirthdays`
- `statistics`
- `recentContacts`

And nested statistics keys:
- `totalContacts`
- `totalTags`
- `totalEvents`
- `totalNotes`
- `contactsAddedThisMonth`
- `deletedContacts`

### Frontend Request Fields (Flexible)
Settings endpoint accepts both:
- `emailEnabled` OR `email_notifications_enabled`
- `smtpHost` OR `smtp_host`
- `smtpPort` OR `smtp_port`
- `smtpUser` OR `smtp_user`
- `smtpPassword` OR `smtp_password`
- `emailFrom` OR `smtp_from`
- `dailyReminderTime` OR `daily_reminder_time`

---

## 🔧 Action Items

### High Priority
1. ✅ COMPLETED - Fix all array response wrappers (tags, attributes, notes, events, sessions, passkeys, backups, recycle bin)
2. ✅ COMPLETED - Fix all contact response wrappers (get, create, update)
3. ✅ COMPLETED - Fix photo upload response property name
4. 🔴 **TODO** - Fix Session `user_agent` → `device_info` mismatch

### Medium Priority
5. ⚠️ **TODO** - Verify Settings GET API is properly used in frontend
6. ⚠️ **TODO** - Add settings loading from backend in SettingsPage

### Low Priority
7. ✅ COMPLETED - Document all API endpoints with JSON samples
8. 📝 **TODO** - Add API response type validation (consider using Zod or similar)
9. 📝 **TODO** - Add integration tests for all API endpoints

---

## 📋 Testing Checklist

After fixes are applied, test these flows:

- [ ] Contact creation and detail page display
- [ ] Tags management (CRUD operations)
- [ ] Attributes management (CRUD operations)
- [ ] Notes management (CRUD operations)
- [ ] Events management (CRUD operations)
- [ ] Session management in settings
- [ ] Passkey management in settings
- [ ] Backup creation and listing
- [ ] Recycle bin operations
- [ ] Dashboard display
- [ ] Photo upload
- [ ] Search functionality
- [ ] Settings save and load
