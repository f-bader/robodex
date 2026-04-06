# Robodex Screenshots

Visual tour of Robodex -- a personal CRM for managing your network.

All screenshots show the app populated with sample data. Each page is shown in desktop (1280x720) and mobile (390x844) viewports.

---

## Home

Dashboard with search, quick actions, stats, reconnect reminders, and upcoming birthdays.

| Desktop | Mobile |
|---------|--------|
| ![Home Desktop](screenshots/home-desktop.png) | ![Home Mobile](screenshots/home-mobile.png) |

---

## Contacts

Contact grid with tag cloud for filtering. Supports grid and list view toggle.

| Desktop | Mobile |
|---------|--------|
| ![Contacts Desktop](screenshots/contacts-desktop.png) | ![Contacts Mobile](screenshots/contacts-mobile.png) |

---

## Contact Detail

Full contact profile with tags, attributes, AI-generated key facts, linked events, tracking info, and notes.

| Desktop | Mobile |
|---------|--------|
| ![Contact Detail Desktop](screenshots/contact-detail-desktop.png) | ![Contact Detail Mobile](screenshots/contact-detail-mobile.png) |

---

## Events

Event grid showing upcoming and past events with dates, locations, and participant counts.

| Desktop | Mobile |
|---------|--------|
| ![Events Desktop](screenshots/events-desktop.png) | ![Events Mobile](screenshots/events-mobile.png) |

---

## Event Detail

Event details with linked contacts and their roles (organizer, speaker, attendee, volunteer).

| Desktop | Mobile |
|---------|--------|
| ![Event Detail Desktop](screenshots/event-detail-desktop.png) | ![Event Detail Mobile](screenshots/event-detail-mobile.png) |

---

## Settings

Appearance (light/dark/system), passkey management, recovery phrase, backups, tags, and attributes.

| Desktop | Mobile |
|---------|--------|
| ![Settings Desktop](screenshots/settings-desktop.png) | ![Settings Mobile](screenshots/settings-mobile.png) |

---

## Dark Mode

Full dark mode support with system preference detection.

| Home | Contacts | Contact Detail |
|------|----------|----------------|
| ![Home Dark](screenshots/home-dark-desktop.png) | ![Contacts Dark](screenshots/contacts-dark-desktop.png) | ![Contact Detail Dark](screenshots/contact-detail-dark-desktop.png) |

---

## Regenerating Screenshots

Screenshots are captured using a Playwright script. With both dev servers running and sample data seeded:

```bash
cd e2e
npm run screenshots
```

This outputs PNG files to `docs/screenshots/`. Requires `AUTH_BYPASS=true` in the backend `.env`.
