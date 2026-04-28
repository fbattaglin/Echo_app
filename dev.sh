#!/usr/bin/env bash
set -e
trap 'kill 0' EXIT

.venv/bin/python run_api.py &
BACKEND_PID=$!

cd frontend && npm run dev &
FRONTEND_PID=$!

wait $BACKEND_PID $FRONTEND_PID
