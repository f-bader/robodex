#!/bin/bash
trap 'kill 0' EXIT
(cd frontend && npm run dev) &
(cd backend && npm run dev) &
wait
