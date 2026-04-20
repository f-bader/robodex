# Robodex Backend API Documentation

## Base URL
`http://localhost:3000/api`

---

## Authentication Endpoints

### GET /auth/setup/init
Check if setup is complete.

**Response:**
```json
{
  "setup_complete": true,
  "has_user": true
}
```

### POST /auth/setup/recovery-phrase
Generate a recovery phrase and create the user during initial setup. No request body needed.

**Response:**
```json
{
  "success": true,
  "user_id": 1,
  "recovery_phrase": "apple brave cloud delta echo flame"
}
```
Token is set via httpOnly cookie.

### POST /auth/setup/passkey/options
Generate passkey registration options during setup.

**Request:**
```json
{
  "name": "My Device"
}
```

Requires the authenticated setup session cookie created by `POST /auth/setup/recovery-phrase`.

**Response:**
```json
{
  "options": { /* WebAuthn PublicKeyCredentialCreationOptions */ }
}
```

### POST /auth/setup/passkey/verify
Verify passkey registration during setup.

**Request:**
```json
{
  "credential": { /* WebAuthn RegistrationResponseJSON */ },
  "device_name": "My Device"
}
```

Requires the authenticated setup session cookie created by `POST /auth/setup/recovery-phrase`.

**Response:**
```json
{
  "success": true,
  "passkey_id": 1
}
```

### POST /auth/setup/email
Configure email settings during setup (optional).

**Request:**
```json
{
  "smtp_host": "smtp.gmail.com",
  "smtp_port": 587,
  "smtp_user": "user@gmail.com",
  "smtp_password": "password",
  "smtp_from": "noreply@robodex.com",
  "email_notifications_enabled": true
}
```

Requires the authenticated setup session cookie created by `POST /auth/setup/recovery-phrase`.

**Response:**
```json
{
  "success": true
}
```

### POST /auth/recovery/verify
Verify a recovery phrase to gain access when passkeys are unavailable.

**Request:**
```json
{
  "recovery_phrase": "apple brave cloud delta echo flame"
}
```

**Response:**
```json
{
  "success": true,
  "user": {
    "id": 1,
    "username": "user"
  }
}
```
Token is set via httpOnly cookie.

### POST /auth/recovery-phrase/regenerate
Regenerate the recovery phrase. Requires authentication.

**Response:**
```json
{
  "success": true,
  "recovery_phrase": "grape hotel ivory jungle kite lemon"
}
```

### POST /auth/login/passkey/options
Generate passkey authentication options for login.

**Response:**
```json
{
  "options": { /* WebAuthn PublicKeyCredentialRequestOptions */ },
  "challenge_id": "7f84c9af-32de-4132-b950-a3dd344f9702"
}
```

### POST /auth/login/passkey/verify
Verify passkey authentication for login.

**Request:**
```json
{
  "credential": { /* WebAuthn AuthenticationResponseJSON */ },
  "challenge_id": "7f84c9af-32de-4132-b950-a3dd344f9702"
}
```

**Response:**
```json
{
  "success": true,
  "token": "jwt-token-here",
  "user": {
    "id": 1,
    "username": "user"
  }
}
```

### GET /auth/me
Get current authenticated user info.

**Response:**
```json
{
  "user": {
    "id": 1,
    "username": "user"
  }
}
```

### POST /auth/logout
Logout current session.

**Response:**
```json
{
  "success": true
}
```

### GET /auth/sessions
Get all user sessions.

**Response (array directly):**
```json
[
  {
    "id": 1,
    "user_id": 1,
    "user_agent": "Mozilla/5.0...",
    "created_at": "2026-03-12T10:00:00Z",
    "last_activity": "2026-03-12T11:30:00Z",
    "expires_at": "2026-03-19T10:00:00Z",
    "current": true
  }
]
```

### DELETE /auth/sessions/:id
Revoke a specific session.

**Response:**
```json
{
  "success": true
}
```

### POST /auth/sessions/revoke-others
Revoke all other sessions except current.

**Response:**
```json
{
  "success": true,
  "revoked_count": 3
}
```

### GET /auth/passkeys
Get all user passkeys.

**Response (array directly):**
```json
[
  {
    "id": 1,
    "user_id": 1,
    "credential_id": "base64url-credential-id",
    "device_name": "My Device",
    "created_at": "2026-03-12T10:00:00Z",
    "last_used_at": "2026-03-12T11:30:00Z"
  }
]
```

### POST /auth/passkeys (Add new passkey)
Add a new passkey to authenticated user.

**Request:**
```json
{
  "credential": { /* WebAuthn RegistrationResponseJSON */ },
  "device_name": "My Laptop"
}
```

**Response:**
```json
{
  "success": true,
  "passkey_id": 2
}
```

### DELETE /auth/passkeys/:id
Delete a passkey.

**Response:**
```json
{
  "success": true
}
```

---

## Contact Endpoints

### GET /contacts
Get all contacts.

**Response:**
```json
{
  "contacts": [
    {
      "id": 1,
      "user_id": 1,
      "firstname": "John",
      "lastname": "Doe",
      "title": "Software Engineer",
      "company": "Acme Corp",
      "email": "john@example.com",
      "twitter": "@johndoe",
      "linkedin": "johndoe",
      "bsky": "johndoe.bsky.social",
      "mastodon": "@johndoe@mastodon.social",
      "last_contact": "2026-03-01",
      "contact_frequency": 30,
      "birthday": "1990-05-15",
      "photo_path": "/photos/1_123456_abc.jpg",
      "created_at": "2026-01-15T10:00:00Z",
      "updated_at": "2026-03-12T11:30:00Z",
      "deleted_at": null,
      "tags": [
        {
          "id": 1,
          "user_id": 1,
          "name": "Friend",
          "color": "#FF0000",
          "created_at": "2026-01-15T10:00:00Z"
        }
      ],
      "attributes": [
        {
          "id": 1,
          "user_id": 1,
          "name": "Developer",
          "created_at": "2026-01-15T10:00:00Z"
        }
      ],
      "notes_count": 5
    }
  ],
  "total": 1
}
```

### GET /contacts/:id
Get single contact by ID.

**Response (contact object directly):**
```json
{
  "id": 1,
  "user_id": 1,
  "firstname": "John",
  "lastname": "Doe",
  "title": "Software Engineer",
  "company": "Acme Corp",
  "email": "john@example.com",
  "twitter": "@johndoe",
  "linkedin": "johndoe",
  "bsky": "johndoe.bsky.social",
  "mastodon": "@johndoe@mastodon.social",
  "last_contact": "2026-03-01",
  "contact_frequency": 30,
  "birthday": "1990-05-15",
  "photo_path": "/photos/1_123456_abc.jpg",
  "created_at": "2026-01-15T10:00:00Z",
  "updated_at": "2026-03-12T11:30:00Z",
  "deleted_at": null,
  "tags": [],
  "attributes": [],
  "notes_count": 0
}
```

### POST /contacts
Create a new contact. If `auto_link_events` setting is enabled (default), the new contact is automatically linked as an attendee to any events whose date range includes today.

**Request:**
```json
{
  "firstname": "Jane",
  "lastname": "Smith",
  "title": "Product Manager",
  "company": "Tech Inc",
  "email": "jane@example.com",
  "twitter": "@janesmith",
  "linkedin": "janesmith",
  "bsky": "janesmith.bsky.social",
  "mastodon": "@janesmith@mastodon.social",
  "last_contact": "2026-03-12",
  "contact_frequency": 14,
  "birthday": "1992-08-20",
  "tag_ids": [1, 2],
  "attribute_ids": [1]
}
```

**Response:**
```json
{
  "contact": {
    "id": 2,
    "user_id": 1,
    "firstname": "Jane",
    "lastname": "Smith",
    "title": "Product Manager",
    "company": "Tech Inc",
    "email": "jane@example.com",
    "twitter": "@janesmith",
    "linkedin": "janesmith",
    "bsky": "janesmith.bsky.social",
    "mastodon": "@janesmith@mastodon.social",
    "last_contact": "2026-03-12",
    "contact_frequency": 14,
    "birthday": "1992-08-20",
    "photo_path": null,
    "created_at": "2026-03-12T12:00:00Z",
    "updated_at": "2026-03-12T12:00:00Z",
    "deleted_at": null,
    "tags": [],
    "attributes": [],
    "notes_count": 0
  },
  "auto_linked_events": ["Tech Conference 2026"]
}
```

The `auto_linked_events` field is only present when at least one event was linked. It contains the names of the linked events.
```

### POST /contacts/import
Bulk import contacts (e.g. from a Google Contacts CSV export). Tags are resolved by name (case-insensitive) and created if they don't exist. Photos are downloaded in the background after the response is sent.

**Request:**
```json
{
  "contacts": [
    {
      "firstname": "Jane",
      "lastname": "Smith",
      "title": "Product Manager",
      "company": "Tech Inc",
      "email": "jane@example.com",
      "birthday": "1992-08-20",
      "tag_names": ["Friends", "Colleagues"],
      "photo_url": "https://example.com/photo.jpg"
    }
  ]
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `contacts` | `ImportContactItem[]` | Yes | Max 1000 items |
| `firstname` | `string` | Yes | Must be non-empty |
| `lastname` | `string` | No | |
| `title` | `string` | No | Job title |
| `company` | `string` | No | |
| `email` | `string` | No | |
| `birthday` | `string` | No | `YYYY-MM-DD` format |
| `tag_names` | `string[]` | No | Tag names (created if missing) |
| `photo_url` | `string` | No | URL to download photo from |

**Response (201):**
```json
{
  "imported": 1,
  "failed": 0,
  "photos_queued": 1,
  "tags_created": ["Friends", "Colleagues"]
}
```

**Error responses:**
- `400` if no contacts provided, empty array, or more than 1000 contacts

### PUT /contacts/:id
Update a contact.

**Request:**
```json
{
  "firstname": "Jane",
  "lastname": "Smith-Johnson",
  "title": "Senior Product Manager",
  "company": "Tech Inc"
}
```

**Response (contact object directly):**
```json
{
  "id": 2,
  "user_id": 1,
  "firstname": "Jane",
  "lastname": "Smith-Johnson",
  "title": "Senior Product Manager",
  "company": "Tech Inc",
  "email": "jane@example.com",
  "twitter": "@janesmith",
  "linkedin": "janesmith",
  "bsky": "janesmith.bsky.social",
  "mastodon": "@janesmith@mastodon.social",
  "last_contact": "2026-03-12",
  "contact_frequency": 14,
  "birthday": "1992-08-20",
  "photo_path": null,
  "created_at": "2026-03-12T12:00:00Z",
  "updated_at": "2026-03-12T12:30:00Z",
  "deleted_at": null,
  "tags": [],
  "attributes": [],
  "notes_count": 0
}
```

### DELETE /contacts/:id
Soft delete a contact.

**Response:**
```json
{
  "success": true
}
```

### GET /contacts/search?q=query&tags=1,2&attributes=1
Search contacts with optional filters.

**Query Parameters:**
- `q` - Search query (searches firstname, lastname, title, company, email, tag names, attribute names, note content)
- `tags` - Comma-separated tag IDs
- `attributes` - Comma-separated attribute IDs

**Response:**
```json
{
  "results": [
    {
      "id": 1,
      "user_id": 1,
      "firstname": "John",
      "lastname": "Doe",
      "title": "Software Engineer",
      "company": "Acme Corp",
      "email": "john@example.com",
      "twitter": "@johndoe",
      "linkedin": "johndoe",
      "bsky": "johndoe.bsky.social",
      "mastodon": "@johndoe@mastodon.social",
      "last_contact": "2026-03-01",
      "contact_frequency": 30,
      "birthday": "1990-05-15",
      "photo_path": "/photos/1_123456_abc.jpg",
      "created_at": "2026-01-15T10:00:00Z",
      "updated_at": "2026-03-12T11:30:00Z",
      "deleted_at": null,
      "tags": [],
      "attributes": [],
      "notes_count": 5
    }
  ],
  "total": 1
}
```

### GET /contacts/companies
Get distinct company names across all contacts (for autocomplete).

**Response (array of strings):**
```json
["Acme Corp", "Design Co", "StartupXYZ", "Tech Inc"]
```

---

## Photo Endpoints

### POST /contacts/:id/photo
Upload a photo for a contact.

**Request:**
- Content-Type: multipart/form-data
- Field name: "photo"
- File types: .jpg, .jpeg, .png, .webp
- Max size: 5MB

**Response:**
```json
{
  "photoUrl": "/photos/1_123456789_abcdef.jpg"
}
```

### DELETE /contacts/:id/photo
Delete a contact's photo.

**Response:**
```json
{
  "success": true
}
```

---

## Tag Endpoints

### GET /tags
Get all tags for the user.

**Response (array directly):**
```json
[
  {
    "id": 1,
    "user_id": 1,
    "name": "Friend",
    "color": "#FF0000",
    "created_at": "2026-01-15T10:00:00Z",
    "usage_count": 5
  },
  {
    "id": 2,
    "user_id": 1,
    "name": "Colleague",
    "color": "#00FF00",
    "created_at": "2026-01-16T10:00:00Z",
    "usage_count": 3
  }
]
```

### POST /tags
Create a new tag.

**Request:**
```json
{
  "name": "Family",
  "color": "#0000FF"
}
```

**Response:**
```json
{
  "id": 3,
  "name": "Family",
  "color": "#0000FF"
}
```

### PUT /tags/:id
Update a tag.

**Request:**
```json
{
  "name": "Close Friend",
  "color": "#FF00FF"
}
```

**Response:**
```json
{
  "success": true
}
```

### DELETE /tags/:id
Delete a tag.

**Response:**
```json
{
  "success": true
}
```

### POST /contacts/:id/tags
Add tag to contact.

**Request:**
```json
{
  "tag_id": 1
}
```

**Response:**
```json
{
  "success": true
}
```

### DELETE /contacts/:id/tags/:tagId
Remove tag from contact.

**Response:**
```json
{
  "success": true
}
```

---

## Attribute Endpoints

### GET /attributes
Get all personal attributes for the user.

**Response (array directly):**
```json
[
  {
    "id": 1,
    "user_id": 1,
    "name": "Developer",
    "created_at": "2026-01-15T10:00:00Z",
    "usage_count": 8
  },
  {
    "id": 2,
    "user_id": 1,
    "name": "Designer",
    "created_at": "2026-01-16T10:00:00Z",
    "usage_count": 4
  }
]
```

### POST /attributes
Create a new attribute.

**Request:**
```json
{
  "name": "Manager"
}
```

**Response:**
```json
{
  "id": 3,
  "name": "Manager"
}
```

### PUT /attributes/:id
Update an attribute.

**Request:**
```json
{
  "name": "Senior Manager"
}
```

**Response:**
```json
{
  "success": true
}
```

### DELETE /attributes/:id
Delete an attribute.

**Response:**
```json
{
  "success": true
}
```

### POST /contacts/:id/attributes
Add attribute to contact.

**Request:**
```json
{
  "attribute_id": 1
}
```

**Response:**
```json
{
  "success": true
}
```

### DELETE /contacts/:id/attributes/:attributeId
Remove attribute from contact.

**Response:**
```json
{
  "success": true
}
```

---

## Note Endpoints

### GET /contacts/:id/notes
Get all notes for a contact.

**Response (array directly):**
```json
[
  {
    "id": 1,
    "contact_id": 1,
    "content": "Had a great conversation about the new project",
    "note_date": "2026-03-12",
    "created_at": "2026-03-12T10:00:00Z",
    "updated_at": "2026-03-12T10:00:00Z"
  },
  {
    "id": 2,
    "contact_id": 1,
    "content": "Follow up next week about collaboration",
    "note_date": "2026-03-10",
    "created_at": "2026-03-10T14:00:00Z",
    "updated_at": "2026-03-10T14:00:00Z"
  }
]
```

### POST /contacts/:id/notes
Create a new note for a contact.

**Request:**
```json
{
  "content": "Discussed project timeline",
  "note_date": "2026-03-12"
}
```

**Response:**
```json
{
  "id": 3
}
```

### PUT /contacts/:contactId/notes/:noteId
Update a note.

**Request:**
```json
{
  "content": "Updated: Discussed project timeline and budget",
  "note_date": "2026-03-12"
}
```

**Response:**
```json
{
  "success": true
}
```

### DELETE /contacts/:contactId/notes/:noteId
Delete a note.

**Response:**
```json
{
  "success": true
}
```

---

## Event Endpoints

### GET /events
Get all events for the user.

**Response (array directly):**
```json
[
  {
    "id": 1,
    "user_id": 1,
    "name": "Tech Conference 2026",
    "event_date": "2026-06-15",
    "end_date": "2026-06-17",
    "description": "Annual tech conference",
    "location": "Convention Center",
    "city": "San Francisco",
    "country": "USA",
    "created_at": "2026-03-12T10:00:00Z",
    "updated_at": "2026-03-12T10:00:00Z",
    "contacts": [
      {
        "id": 1,
        "firstname": "John",
        "lastname": "Doe",
        "photo_path": "/photos/1_123.jpg",
        "role": "speaker",
        "contact_event_id": 1
      }
    ]
  }
]
```

### GET /events/:id
Get single event by ID.

**Response:**
```json
{
  "event": {
    "id": 1,
    "user_id": 1,
    "name": "Tech Conference 2026",
    "event_date": "2026-06-15",
    "end_date": "2026-06-17",
    "description": "Annual tech conference",
    "location": "Convention Center",
    "city": "San Francisco",
    "country": "USA",
    "created_at": "2026-03-12T10:00:00Z",
    "updated_at": "2026-03-12T10:00:00Z",
    "contacts": []
  }
}
```

### POST /events
Create a new event.

**Request:**
```json
{
  "name": "Developer Meetup",
  "event_date": "2026-04-20",
  "end_date": "2026-04-22",
  "description": "Monthly developer meetup",
  "location": "Coffee Shop",
  "city": "Portland",
  "country": "USA"
}
```

**Response:**
```json
{
  "event": {
    "id": 2,
    "user_id": 1,
    "name": "Developer Meetup",
    "event_date": "2026-04-20",
    "end_date": "2026-04-22",
    "description": "Monthly developer meetup",
    "location": "Coffee Shop",
    "city": "Portland",
    "country": "USA",
    "created_at": "2026-03-12T12:00:00Z",
    "updated_at": "2026-03-12T12:00:00Z",
    "contacts": []
  }
}
```

### PUT /events/:id
Update an event.

**Request:**
```json
{
  "name": "Developer Meetup (Rescheduled)",
  "event_date": "2026-04-25",
  "end_date": "2026-04-27"
}
```

**Response:**
```json
{
  "event": {
    "id": 2,
    "user_id": 1,
    "name": "Developer Meetup (Rescheduled)",
    "event_date": "2026-04-25",
    "end_date": "2026-04-27",
    "description": "Monthly developer meetup",
    "location": "Coffee Shop",
    "city": "Portland",
    "country": "USA",
    "created_at": "2026-03-12T12:00:00Z",
    "updated_at": "2026-03-12T12:30:00Z",
    "contacts": []
  }
}
```

### DELETE /events/:id
Delete an event.

**Response:**
```json
{
  "success": true
}
```

### POST /events/:id/contacts
Link a contact to an event.

**Request:**
```json
{
  "contact_id": 1,
  "role": "speaker"
}
```

**Response:**
```json
{
  "id": 1
}
```

### PUT /events/:eventId/contacts/:contactEventId
Update a contact's role in an event.

**Request:**
```json
{
  "role": "organizer"
}
```

**Response:**
```json
{
  "success": true
}
```

### DELETE /events/:eventId/contacts/:contactEventId
Unlink a contact from an event.

**Response:**
```json
{
  "success": true
}
```

### GET /contacts/:id/events
Get all events for a contact.

**Response (array directly):**
```json
[
  {
    "id": 1,
    "user_id": 1,
    "name": "Tech Conference 2026",
    "event_date": "2026-06-15",
    "end_date": "2026-06-17",
    "description": "Annual tech conference",
    "location": "Convention Center",
    "city": "San Francisco",
    "country": "USA",
    "created_at": "2026-03-12T10:00:00Z",
    "updated_at": "2026-03-12T10:00:00Z",
    "role": "speaker",
    "contact_event_id": 1
  }
]
```

### POST /events/enrich
Enrich one or more events using AI. The LLM fills in dates, location, description, and suggests notable speakers/organizers. Requires LLM settings to be configured.

**Request body:**
```json
{
  "events": [
    { "name": "KubeCon 2025" },
    { "name": "AWS re:Invent" }
  ]
}
```

- `events` (required): Array of 1-20 objects, each with a required `name` string.

**Response:**
```json
{
  "events": [
    {
      "name": "KubeCon 2025",
      "event_date": "2025-12-10",
      "end_date": "2025-12-12",
      "description": "The Cloud Native Computing Foundation's flagship conference",
      "location": "Salt Palace Convention Center",
      "city": "Salt Lake City",
      "country": "US",
      "suggested_contacts": [
        { "name": "Kelsey Hightower", "role": "speaker" },
        { "name": "Priyanka Sharma", "role": "organizer" }
      ]
    }
  ],
  "llm_provider": "openai",
  "llm_model": "gpt-4o-mini"
}
```

**Error responses:**
- `400` — Events array missing/empty, validation errors, or LLM not configured
- `500` — LLM call failed

### POST /events/bulk
Batch create multiple events in a single transaction. Does not require LLM configuration.

**Request body:**
```json
{
  "events": [
    {
      "name": "KubeCon 2025",
      "event_date": "2025-12-10",
      "end_date": "2025-12-12",
      "description": "Cloud native conference",
      "location": "Salt Palace Convention Center",
      "city": "Salt Lake City",
      "country": "US"
    },
    {
      "name": "AWS re:Invent",
      "event_date": "2025-12-01",
      "city": "Las Vegas",
      "country": "US"
    }
  ]
}
```

- `events` (required): Array of 1-20 objects. Each requires `name`; all other fields are optional.

**Response (201):**
```json
{
  "events": [
    {
      "id": 10,
      "user_id": 1,
      "name": "KubeCon 2025",
      "event_date": "2025-12-10",
      "end_date": "2025-12-12",
      "description": "Cloud native conference",
      "location": "Salt Palace Convention Center",
      "city": "Salt Lake City",
      "country": "US",
      "created_at": "2026-04-06T10:00:00Z",
      "updated_at": "2026-04-06T10:00:00Z"
    }
  ],
  "errors": []
}
```

The `errors` array contains per-index failures: `{ "index": 0, "error": "message" }`.

**Error responses:**
- `400` — Events array missing/empty or validation errors
- `500` — Transaction failed

### GET /events/external/search?q=black
Search conferences from the wheremymvps.at API for event creation autofill. Requires a valid WhereMyMVPs token and at least 3 query characters.

**Response:**
```json
{
  "conferences": [
    {
      "id": "conf-black-ice-summit-2026",
      "name": "Black Ice Summit 2026",
      "location": "Las Vegas",
      "country": "USA",
      "startDate": "2026-08-01",
      "endDate": "2026-08-06",
      "description": "Premium security event focused on advanced training tracks and research-heavy briefings."
    }
  ]
}
```

**Error responses:**
- `400` — Missing or too-short query
- `409` — Token missing or invalid
- `502` — Upstream API failed

### GET /events/import-wheremymvps/preview
Preview which conferences from the wheremymvps.at API are eligible for import. Only importable conferences are returned; duplicates are counted in `skipped`.

**Response:**
```json
{
  "importable": [
    {
      "id": "conf-black-ice-asia-2026",
      "name": "Black Ice Asia 2026",
      "location": "Singapore",
      "country": "Singapore",
      "startDate": "2026-04-21",
      "endDate": "2026-04-24",
      "description": "Black Ice Asia returns with four days of advanced security talks and training."
    }
  ],
  "skipped": 8,
  "total": 50
}
```

**Error responses:**
- `409` — Token missing or invalid
- `502` — Upstream API failed

### POST /events/:id/copy
Create a new draft event from an existing event. The new event appends ` (Copy)` to the source event title, keeps the source event's description, location, city, and country, clears both dates, and only copies linked contacts whose role is exactly `organizer`.

**Request:** No body required.

- `id`: Source event ID to duplicate.

**Response (201):**
```json
{
  "event": {
    "id": 101,
    "user_id": 1,
    "name": "Copy Source Event (Copy)",
    "event_date": null,
    "end_date": null,
    "description": "Source description",
    "location": "Main Venue",
    "city": "Amsterdam",
    "country": "Netherlands",
    "contacts": [
      {
        "id": 44,
        "firstname": "Olivia",
        "lastname": "Organizer",
        "role": "organizer",
        "contact_event_id": 88
      }
    ]
  }
}
```

**Error responses:**
- `400` - Invalid event ID
- `404` — Event not found
- `500` — Copy failed

### POST /events/import-wheremymvps
Import selected conferences from the wheremymvps.at API into local events. Existing events are skipped when both normalized event name and start date already match.

**Request:**
```json
{
  "conferenceIds": ["conf-black-ice-asia-2026", "conf-securesphere-houston-2026"]
}
```

- `conferenceIds` (optional): Array of conference IDs selected from the preview response. If omitted, all currently importable conferences are imported.

**Response (201):**
```json
{
  "imported": 42,
  "skipped": 8,
  "total": 50,
  "events": [
    {
      "id": 101,
      "user_id": 1,
      "name": "Black Ice Asia 2026",
      "event_date": "2026-04-21",
      "end_date": "2026-04-24",
      "description": "Black Ice Asia returns with four days of advanced security talks and training.",
      "city": "Singapore",
      "country": "Singapore",
      "contacts": []
    }
  ]
}
```

**Error responses:**
- `409` — Token missing or invalid
- `502` — Upstream API failed
- `500` — Local import failed

### POST /events/:id/suggest-contacts
Use AI to suggest notable speakers and organizers for an event, fuzzy-matched against the user's existing contacts. Requires LLM settings to be configured.

**Request:** No body required.

**Response:**
```json
{
  "suggestions": [
    {
      "name": "Kelsey Hightower",
      "role": "speaker",
      "matched_contact_id": 42,
      "matched_contact_name": "Kelsey Hightower",
      "confidence": 1.0
    },
    {
      "name": "Priyanka Sharma",
      "role": "organizer",
      "confidence": 0
    }
  ],
  "llm_provider": "openai",
  "llm_model": "gpt-4o-mini"
}
```

- `matched_contact_id` / `matched_contact_name`: Present when the suggestion matches an existing contact (confidence >= 0.5). Already-linked contacts are excluded.
- `confidence`: 1.0 = exact match, 0.9 = all parts match, 0.7 = last name + initial, 0.5 = partial, 0 = no match.

**Error responses:**
- `400` — Invalid event ID, event not found, or LLM not configured
- `500` — LLM call failed

---

## Dashboard Endpoint

### GET /dashboard
Get dashboard data including reminders, birthdays, stats, and recent contacts.

**Response:**
```json
{
  "reconnectReminders": [
    {
      "id": 5,
      "user_id": 1,
      "firstname": "Alice",
      "lastname": "Johnson",
      "title": null,
      "company": "StartupXYZ",
      "email": "alice@startupxyz.com",
      "twitter": null,
      "linkedin": "alicejohnson",
      "bsky": null,
      "mastodon": null,
      "last_contact": "2026-01-15",
      "contact_frequency": 30,
      "birthday": null,
      "photo_path": null,
      "created_at": "2025-12-01T10:00:00Z",
      "updated_at": "2026-01-15T10:00:00Z",
      "deleted_at": null,
      "days_since_last": 56,
      "overdue_days": 26
    }
  ],
  "upcomingBirthdays": [
    {
      "id": 3,
      "user_id": 1,
      "firstname": "Bob",
      "lastname": "Smith",
      "title": null,
      "company": "Design Co",
      "email": "bob@design.co",
      "twitter": "@bobsmith",
      "linkedin": "bobsmith",
      "bsky": null,
      "mastodon": null,
      "last_contact": "2026-03-10",
      "contact_frequency": 60,
      "birthday": "1988-03-20",
      "photo_path": "/photos/3_456.jpg",
      "created_at": "2026-01-20T10:00:00Z",
      "updated_at": "2026-03-10T10:00:00Z",
      "deleted_at": null,
      "days_until_birthday": 8,
      "age": 38
    }
  ],
  "statistics": {
    "totalContacts": 25,
    "totalTags": 8,
    "totalEvents": 5,
    "totalNotes": 47,
    "contactsAddedThisMonth": 3,
    "deletedContacts": 2
  },
  "recentContacts": [
    {
      "id": 2,
      "user_id": 1,
      "firstname": "Jane",
      "lastname": "Smith",
      "title": "Product Manager",
      "company": "Tech Inc",
      "email": "jane@example.com",
      "twitter": "@janesmith",
      "linkedin": "janesmith",
      "bsky": "janesmith.bsky.social",
      "mastodon": "@janesmith@mastodon.social",
      "last_contact": "2026-03-12",
      "contact_frequency": 14,
      "birthday": "1992-08-20",
      "photo_path": null,
      "created_at": "2026-03-12T12:00:00Z",
      "updated_at": "2026-03-12T12:00:00Z",
      "deleted_at": null,
      "tags": [],
      "attributes": [],
      "notes_count": 0
    }
  ]
}
```

---

## Network Endpoint

### GET /network
Get a graph slice of contacts and their linked tags, events, and derived company nodes for the interactive network explorer.

**Query Parameters:**
- `q` (optional): search string matched against contact names, companies, emails, tag names, and event names
- `limit` (optional): max number of matching contacts to include, default `80`, max `200`
- `types` (optional): comma-separated node types to include. Supported values: `contact`, `tag`, `event`, `company`

**Response:**
```json
{
  "nodes": [
    {
      "id": "contact:12",
      "type": "contact",
      "label": "Grace Hopper",
      "secondary_label": "Analytical Engines",
      "contact_id": 12
    },
    {
      "id": "tag:5",
      "type": "tag",
      "label": "VIP",
      "color": "#123456",
      "tag_id": 5
    },
    {
      "id": "event:3",
      "type": "event",
      "label": "Build Stuff Conf",
      "secondary_label": "2026-04-20",
      "event_id": 3
    },
    {
      "id": "company:analytical engines",
      "type": "company",
      "label": "Analytical Engines",
      "company_name": "Analytical Engines"
    }
  ],
  "edges": [
    {
      "id": "contact:12:tag:5",
      "source": "contact:12",
      "target": "tag:5",
      "type": "contact_tag"
    },
    {
      "id": "contact:12:event:3",
      "source": "contact:12",
      "target": "event:3",
      "type": "contact_event",
      "label": "speaker"
    },
    {
      "id": "contact:12:company:analytical engines",
      "source": "contact:12",
      "target": "company:analytical engines",
      "type": "contact_company"
    }
  ],
  "query": "vip",
  "total_contacts": 2,
  "included_types": ["contact", "tag", "event", "company"]
}
```

**Notes:**
- Company nodes are derived from distinct non-empty `contact.company` values.
- Contacts are always included as anchor nodes even when `types` filters out other relationships.

---

## Recycle Bin Endpoints

### GET /recycle-bin
Get all soft-deleted contacts.

**Response (array directly):**
```json
[
  {
    "id": 10,
    "user_id": 1,
    "firstname": "Deleted",
    "lastname": "Contact",
    "title": null,
    "company": null,
    "email": "deleted@example.com",
    "twitter": null,
    "linkedin": null,
    "bsky": null,
    "mastodon": null,
    "last_contact": null,
    "contact_frequency": null,
    "birthday": null,
    "photo_path": null,
    "created_at": "2026-02-01T10:00:00Z",
    "updated_at": "2026-03-10T10:00:00Z",
    "deleted_at": "2026-03-10T10:00:00Z"
  }
]
```

### POST /recycle-bin/:id/restore
Restore a soft-deleted contact.

**Response:**
```json
{
  "success": true
}
```

### DELETE /recycle-bin/:id
Permanently delete a contact.

**Response:**
```json
{
  "success": true
}
```

---

## Settings Endpoints

### GET /settings
Get user settings.

**Response:**
```json
{
  "settings": {
    "user_id": 1,
    "email_notifications_enabled": true,
    "daily_reminder_time": "09:00",
    "timezone": "America/Los_Angeles",
    "smtp_host": "smtp.gmail.com",
    "smtp_port": 587,
    "smtp_user": "user@gmail.com",
    "smtp_password": "********",
    "smtp_from": "noreply@robodex.com",
    "llm_provider": "openai",
    "llm_api_key": "********",
    "llm_model": "gpt-4o-mini",
    "auto_link_events": 1
  }
}
```

### PUT /settings
Update user settings.

**Request (accepts both camelCase and snake_case):**
```json
{
  "email_notifications_enabled": true,
  "daily_reminder_time": "10:00",
  "timezone": "America/New_York",
  "smtp_host": "smtp.gmail.com",
  "smtp_port": 587,
  "smtp_user": "newuser@gmail.com",
  "smtp_password": "newpassword",
  "smtp_from": "notifications@robodex.com",
  "auto_link_events": 1
}
```

**Response:**
```json
{
  "success": true
}
```

### GET /settings/wheremymvps
Get the status of the stored or demo-provided WhereMyMVPs token.

**Response:**
```json
{
  "configured": true,
  "valid": true,
  "needs_token": false,
  "source": "stored",
  "can_manage_in_ui": true,
  "token_id": "78b1126b751392cb",
  "expires_at": "2026-04-19T08:00:34.643Z",
  "regenerated_at": "2026-04-17T08:00:34.643Z",
  "lifetime_hours": 48,
  "scopes": ["conferences:read"]
}
```

In demo mode, `source` is `demo_env`, `can_manage_in_ui` is `false`, and the token is never exposed in the UI or API.

### PUT /settings/wheremymvps/token
Store or replace the production WhereMyMVPs token. The backend validates it immediately, regenerates it to a 48-hour lifetime when needed, then stores it encrypted.

**Request:**
```json
{
  "token": "ctpat_USERNAME_765085f2631bb68b_a000a63a61403b9ea3e3cf4102ceefe017538babe2658a568bd1152778d1895a"
}
```

**Response:**
Same shape as `GET /settings/wheremymvps`.

**Error responses:**
- `400` — Invalid token format or demo mode is read-only
- `409` — Token invalid or expired
- `500` — Encryption/configuration failure
- `502` — Upstream API failed

---

## Backup Endpoints

### GET /backups
Get all backups.

**Response (array directly):**
```json
[
  {
    "id": 1,
    "filename": "robodex_backup_2026-03-12_10-30-00.db",
    "size_bytes": 1048576,
    "created_at": "2026-03-12T10:30:00Z"
  },
  {
    "id": 2,
    "filename": "robodex_backup_2026-03-11_10-30-00.db",
    "size_bytes": 1024000,
    "created_at": "2026-03-11T10:30:00Z"
  }
]
```

### POST /backups
Create a new backup.

**Response (backup object directly):**
```json
{
  "id": 3,
  "filename": "robodex_backup_2026-03-12_15-00-00.db",
  "size_bytes": 1050000,
  "created_at": "2026-03-12T15:00:00Z"
}
```

### GET /backups/:id
Download a backup file.

**Response:**
- Content-Type: application/octet-stream
- File download

### DELETE /backups/:id
Delete a backup.

**Response:**
```json
{
  "success": true
}
```

### POST /backups/:id/restore
Restore from a backup. Automatically creates a pre-restore backup before replacing the database and photos.

**Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Invalid backup ID
- `404` - Backup not found or backup file not found on disk
- `500` - Restore failed (error message in response body)

### POST /backups/upload
Upload a `.tar.gz` backup file. The file is validated and moved into the backups directory.

**Request:**
- Content-Type: multipart/form-data
- Field name: `file`
- Max size: 500 MB
- Only `.tar.gz` files are accepted

**Response (backup object directly):**
```json
{
  "id": 5,
  "filename": "my-backup.tar.gz",
  "size_bytes": 2048000,
  "created_at": "2026-04-04T10:00:00Z"
}
```

**Error Responses:**
- `400` - No file uploaded, invalid file type, or invalid filename
- `500` - Upload failed

---

## Error Responses

All endpoints may return error responses in the following format:

```json
{
  "error": "Error message description"
}
```

Common HTTP status codes:
- `200 OK` - Success
- `201 Created` - Resource created successfully
- `400 Bad Request` - Invalid request data
- `401 Unauthorized` - Not authenticated
- `404 Not Found` - Resource not found
- `500 Internal Server Error` - Server error

---

## Notes on Response Formats

### Consistency Rules:
1. **Array endpoints** return arrays directly (not wrapped in objects):
   - `/tags` → `[...]`
   - `/attributes` → `[...]`
   - `/events` → `[...]`
   - `/contacts/:id/notes` → `[...]`
   - `/contacts/:id/events` → `[...]`
   - `/auth/sessions` → `[...]`
   - `/auth/passkeys` → `[...]`
   - `/backups` → `[...]`
   - `/recycle-bin` → `[...]`

2. **Single object endpoints** return objects directly (not wrapped):
   - `/contacts/:id` -> `{...}`
   - PUT `/contacts/:id` -> `{...}`
   - POST `/backups` -> `{...}`
   - POST `/backups/upload` -> `{...}`

3. **Wrapped object endpoints** return objects with a named key:
    - POST `/contacts` -> `{ contact: {...}, auto_linked_events?: [...] }`
    - GET `/events/:id` -> `{ event: {...} }`
    - POST `/events` -> `{ event: {...} }`
    - POST `/events/bulk` -> `{ events: [...], errors: [...] }`
    - GET `/events/external/search` -> `{ conferences: [...] }`
    - GET `/events/import-wheremymvps/preview` -> `{ importable: [...], skipped, total }`
    - POST `/events/enrich` -> `{ events: [...], llm_provider, llm_model }`
    - POST `/events/import-wheremymvps` -> `{ imported, skipped, total, events: [...] }`
    - POST `/events/:id/suggest-contacts` -> `{ suggestions: [...], llm_provider, llm_model }`
    - PUT `/events/:id` -> `{ event: {...} }`
    - GET `/settings/wheremymvps` -> `{ configured, valid, ... }`

4. **List endpoints with metadata** return wrapped objects:
   - `/contacts` -> `{ contacts: [...], total: number }`
   - `/contacts/search` -> `{ results: [...], total: number }`

5. **All database fields use snake_case** (e.g., `user_id`, `created_at`, `photo_path`)

6. **Frontend accepts both camelCase and snake_case** for POST/PUT requests where applicable (e.g., settings endpoint)
