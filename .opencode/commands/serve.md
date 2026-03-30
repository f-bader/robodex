---
description: Start the backend dev server for manual API testing (port 3000)
---

Start the backend development server with auto-reload for manual API testing.

The server runs at http://localhost:3000 with AUTH_BYPASS=true by default, so all authenticated endpoints work without login.

Run:
!`cd backend && npm run dev`

While the server is running:
- API is available at http://localhost:3000/api/*
- Health check: GET http://localhost:3000/health
- Auth bypass creates a dev user automatically on first authenticated request
- The frontend dev server (if running) is at http://localhost:5173
