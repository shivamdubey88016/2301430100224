# Afford Medical — Notification Platform (MERN)

End-to-end notification system implementing all 6 design stages.

## Project structure

```
afford medical/
├── backhend/              # Express + MongoDB + WebSocket + workers
│   └── stage7-frontend/   # Stage 7 — Next.js + Material UI (submission)
├── frontend/              # React (Vite) prototype UI
└── notification_system_design.md
```

## Quick start

**Terminal 1 — Backend**
```bash
cd backhend
npm install
cp .env.example .env    # set MONGO_URI, JWT_SECRET
npm start
npm run token           # copy user token
```

**Terminal 2 — Frontend**
```bash
cd frontend
npm install
npm run dev
```

Visit http://localhost:5173 and paste your JWT token.

## Stage coverage

- **Stage 1**: REST API contract, SSE + WebSocket realtime with ack
- **Stage 2**: MongoDB document model, indexes, preferences collection
- **Stage 3**: Compound index query optimization, placement distinct query
- **Stage 4**: Redis caching, pagination, lazy load, push instead of poll
- **Stage 5**: Async batch fan-out, queue workers, email retry/DLQ
- **Stage 6**: Priority Inbox min-heap (`placement` > `result` > `event`)
