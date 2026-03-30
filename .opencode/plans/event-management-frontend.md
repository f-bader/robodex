# Event Management Frontend Plan

## Status: Pending

## Overview

Implement full event management UI in the frontend: events list page, event detail/edit page, contact linking with role assignment, and navigation integration across all page headers.

The backend already supports all 9 event endpoints and the frontend API client (`eventApi` in `features.ts`) already has most methods implemented. This plan covers the missing API methods, new page components, routing, and navigation.

## Scope

- Events list page (`/events`) -- view all events in a grid/list, search/filter, create new
- Event detail page (`/events/:id` and `/events/new`) -- view/edit event details, link/unlink contacts with roles
- Contact search autocomplete component for linking contacts to events
- Navigation updates across all page headers (dashboard, contacts, events, settings)
- Fix existing `eventApi` return types and add missing API methods

## Files to Create (3)

| File | Description |
|------|-------------|
| `frontend/src/pages/EventsPage.tsx` | Events list page (grid/list view) |
| `frontend/src/pages/EventDetailPage.tsx` | Event detail/edit page with contact linking |
| `frontend/src/components/ContactAutocomplete.tsx` | Contact search autocomplete for linking contacts to events |

## Files to Modify (3)

| File | Changes |
|------|---------|
| `frontend/src/App.tsx` | Add `/events` and `/events/:id` routes with `ProtectedRoute` wrapper |
| `frontend/src/lib/api/features.ts` | Fix `eventApi` return types, add `updateContactRole` and `getContactEvents` methods |
| `frontend/src/pages/DashboardPage.tsx` | Add "Events" button to header navigation |
| `frontend/src/pages/ContactsPage.tsx` | Add "Events" button to header navigation |
| `frontend/src/pages/SettingsPage.tsx` | Add "Events" button to header navigation |
| `frontend/src/pages/RecycleBinPage.tsx` | Add "Events" link to header navigation (optional, low priority) |

## Implementation Steps

### Step 1: Fix `eventApi` in `features.ts`

The existing API client has type and coverage issues:

1. **Fix return types:** `getAll()` returns `Event[]` but the backend returns `EventWithContacts[]`. Change to `EventWithContacts[]`.
2. **Fix `getById` return type:** Returns `Event` but should return `EventWithContacts`.
3. **Fix `create`/`update` return types:** Same -- should return `EventWithContacts`.
4. **Add missing `updateContactRole` method:**
   ```typescript
   updateContactRole: async (eventId: string, contactEventId: string, role: string): Promise<void> => {
     await apiClient.put(`/events/${eventId}/contacts/${contactEventId}`, { role });
   },
   ```
5. **Add missing `getContactEvents` method:**
   ```typescript
   getContactEvents: async (contactId: string): Promise<EventWithRole[]> => {
     const { data } = await apiClient.get(`/contacts/${contactId}/events`);
     return data;
   },
   ```
6. **Update imports:** Add `EventWithContacts` and `EventWithRole` to the import from `@robodex/shared`.

### Step 2: Create `ContactAutocomplete.tsx`

A new autocomplete component for searching and selecting contacts to link to events. Follows the same pattern as `TagAutocomplete.tsx` and `AttributeAutocomplete.tsx`.

**Props:**
```typescript
interface ContactAutocompleteProps {
  excludeContactIds?: number[];  // contacts already linked (hide from dropdown)
  onSelect: (contactId: number) => void;
  disabled?: boolean;
}
```

**Behavior:**
- Text input with dropdown showing matching contacts
- Fetches contacts via `contactApi.getAll()` (or search if the list is large)
- Filters client-side against the typed query (match on firstname, lastname, company)
- Excludes contacts already linked (via `excludeContactIds` prop)
- Shows contact name + company in each dropdown row
- On select, calls `onSelect(contactId)` and clears the input
- Does NOT create contacts inline (unlike TagAutocomplete which creates tags)

### Step 3: Create `EventsPage.tsx` (list page)

Follow the `ContactsPage.tsx` pattern. Route: `/events`.

**Features:**
- Header with breadcrumb navigation (Robodex -> Events) + "Add Event" button + nav to other sections
- Search input filtering events by name, location, city, country (client-side)
- Grid view (default) showing event cards with: name, date, location, contact count
- List view toggle (like ContactsPage)
- Click event card to navigate to `/events/:id`
- Empty state with CTA to create first event
- Loading state

**Data fetching:**
```typescript
const { data: events, isLoading } = useQuery({
  queryKey: ['events'],
  queryFn: () => eventApi.getAll(),
});
```

**Card display for each event:**
- Event name (bold)
- Event date (formatted, or "No date" if null)
- Location line: `location, city, country` (whichever fields exist)
- Contact count badge: "3 contacts" or "No contacts"
- Click navigates to `/events/:id`

### Step 4: Create `EventDetailPage.tsx` (detail/edit page)

Follow the `ContactDetailPage.tsx` dual-mode pattern (create vs view/edit). Route: `/events/:id` (where `id` can be `'new'`).

**Layout (two sections):**

**Top section -- Event details form:**
- Fields: `name` (required), `event_date` (date input), `description` (textarea), `location`, `city`, `country`
- View mode: displays values as text
- Edit mode: shows input fields
- Create mode: all inputs shown, save button creates the event
- Edit/Save/Cancel/Delete buttons in header

**Bottom section -- Linked contacts (only shown for existing events, not create):**
- List of linked contacts with: avatar/initials, name, role badge, unlink button
- Role is editable inline (click role badge to edit, with preset suggestions from `EVENT_ROLE_PRESETS`)
- `ContactAutocomplete` to add new contacts
- Role selector (dropdown of presets + custom text input) shown when adding a contact

**Mutations:**
```typescript
// CRUD
const createMutation = useMutation({ mutationFn: (data) => eventApi.create(data) });
const updateMutation = useMutation({ mutationFn: ({ id, data }) => eventApi.update(id, data) });
const deleteMutation = useMutation({ mutationFn: (id) => eventApi.delete(id) });

// Contact linking
const linkContactMutation = useMutation({
  mutationFn: ({ eventId, request }) => eventApi.linkContact(eventId, request),
});
const unlinkContactMutation = useMutation({
  mutationFn: ({ eventId, contactEventId }) => eventApi.unlinkContact(eventId, contactEventId),
});
const updateRoleMutation = useMutation({
  mutationFn: ({ eventId, contactEventId, role }) => eventApi.updateContactRole(eventId, contactEventId, role),
});
```

**Cache invalidation:**
- On create/update/delete: invalidate `['events']` and `['event', id]`
- On link/unlink/role update: invalidate `['event', id]`
- On delete: navigate back to `/events`
- On create: navigate to `/events/:newId`

### Step 5: Add routes in `App.tsx`

Add two new routes following the existing pattern:

```tsx
<Route
  path="/events"
  element={
    <ProtectedRoute>
      <EventsPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/events/:id"
  element={
    <ProtectedRoute>
      <EventDetailPage />
    </ProtectedRoute>
  }
/>
```

Import the two new page components at the top.

### Step 6: Update navigation across all page headers

Add an "Events" button to the header navigation on these pages:

**DashboardPage.tsx** header (line ~47):
- Add `<Button variant="outline" onClick={() => navigate('/events')}>Events</Button>` alongside "All Contacts" and "Settings"

**ContactsPage.tsx** header:
- Add "Events" button alongside existing navigation buttons

**EventsPage.tsx** header (new):
- Include: Robodex (link to `/`), "All Contacts" (`/contacts`), "Settings" (`/settings`), "Add Event" (`/events/new`)

**EventDetailPage.tsx** header (new):
- Breadcrumb: Robodex -> Events -> Event Name
- Back button to `/events`

**SettingsPage.tsx** header:
- Add "Events" button alongside existing nav

## Design Decisions

1. **Dual-mode detail page:** Same `EventDetailPage` handles both create (`/events/new`) and view/edit (`/events/:id`), matching the `ContactDetailPage` pattern.

2. **Client-side search:** Events list uses client-side filtering since this is a single-user personal CRM with modest data volumes. No server-side search endpoint is needed.

3. **Inline role editing:** Contact roles on the event detail page are editable inline (click to edit) rather than requiring a modal, for quick workflow.

4. **Contact autocomplete:** Separate `ContactAutocomplete` component rather than reusing `TagAutocomplete` because contacts have different display needs (firstname + lastname + company) and don't support inline creation.

5. **No dedicated events section on settings page:** Events are managed entirely through the events list and detail pages, unlike tags/attributes which have a management section in settings. Events have full CRUD pages so a settings section would be redundant.

## Verification

After implementation:
1. `npm run build` in `shared/` -- should pass (no shared type changes beyond what step 1 needs)
2. `npm run build` in `frontend/` -- should pass with zero TS errors
3. `npm run lint` in `frontend/` -- should not introduce new lint errors
4. `npm test` in `backend/` -- should still pass all 156 tests (no backend changes)
5. Manual verification: navigate to `/events`, create an event, add contacts with roles, edit, delete
