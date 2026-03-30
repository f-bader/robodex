---
description: Reset the backend development database and restart fresh
---

Reset the backend development database. This deletes the SQLite database file and lets it recreate on next server start.

Steps:
1. Stop any running backend dev server
2. Delete the database file at `data/robodex.db`
3. Confirm deletion
4. Inform the user they can restart with `npm run dev` in the backend directory, which will auto-create a fresh database with migrations applied

Run:
!`rm -f data/robodex.db && echo "Database deleted. Run 'npm run dev' in backend/ to start fresh."`
