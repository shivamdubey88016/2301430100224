# Stage 1

This document defines the notification platform's core actions, REST API endpoints, JSON request/response schemas, headers, and a recommended real-time delivery mechanism.

## Core actions
- Create/send notification (service-to-user)
- List notifications (with pagination & filters)
- Retrieve a single notification
- Mark notification read/unread
- Mark multiple or all notifications read
- Delete/Archive notification
- Get unread count
- Manage user notification preferences (subscribe/unsubscribe, channel settings)
- Real-time delivery and acknowledgement

---

## Common headers (all endpoints)
- `Authorization: Bearer <jwt>` — required (user or service token)
- `Content-Type: application/json`
- `Accept: application/json`
- `Accept-Language: en-US` (optional)
- `X-Request-ID: <uuid>` (recommended for tracing)
- `X-Client-Version: <app-version>` (optional)

---

## JSON Schemas (core)

Notification object
```
{
  "id": "uuid",
  "user_id": "uuid",
  "type": "string",            // e.g., "message", "system", "alert"
  "title": "string",
  "body": "string",
  "data": { },                 // optional arbitrary JSON for deep links or metadata
  "url": "string|null",      // optional link to open in UI
  "channel": "string",       // e.g., "in-app", "email", "sms"
  "is_read": false,
  "is_archived": false,
  "priority": "low|normal|high",
  "created_at": "ISO8601",
  "read_at": "ISO8601|null",
  "expires_at": "ISO8601|null"
}
```

CreateNotificationRequest
```
{
  "user_id": "uuid or [uuid]", // single user or array for batch
  "type": "string",
  "title": "string",
  "body": "string",
  "data": { },
  "url": "string",
  "channel": "in-app",
  "priority": "normal",
  "expires_at": "ISO8601|null"
}
```

NotificationListResponse (paginated)
```
{
  "data": [ Notification ],
  "meta": {
    "page": 1,
    "per_page": 20,
    "total": 123,
    "unread_count": 5
  }
}
```

ErrorResponse
```
{
  "error": {
    "code": "string",
    "message": "string",
    "details": { }
  }
}
```

---

## REST API Endpoints

Base path: `/api/v1/notifications`

1) List notifications
- Method: `GET`
- Endpoint: `/api/v1/notifications`
- Query params: `page`, `per_page`, `status=all|read|unread`, `type`, `since`, `before`, `channel`
- Headers: Common headers
- Request: none
- Response: `200 OK` with `NotificationListResponse`

Example response (200):
```
{
  "data": [ { /* Notification */ } ],
  "meta": { "page": 1, "per_page": 20, "total": 45, "unread_count": 3 }
}
```

2) Get single notification
- Method: `GET`
- Endpoint: `/api/v1/notifications/{id}`
- Headers: Common headers
- Request: none
- Response: `200 OK` with `Notification` object

3) Create/send notification (service)
- Method: `POST`
- Endpoint: `/api/v1/notifications`
- Headers: Common headers (use service token in `Authorization`)
- Request: `CreateNotificationRequest`
- Response: `201 Created` with created `Notification` (or array when batching)

Example request body:
```
{
  "user_id": "d4f1a8b2-...",
  "type": "message",
  "title": "New message from Dr. X",
  "body": "You have a new secure message.",
  "data": { "conversationId": "c-123" },
  "url": "/inbox/123",
  "channel": "in-app",
  "priority": "normal"
}
```

4) Update notification (partial) — e.g., mark read/unread, archive
- Method: `PATCH`
- Endpoint: `/api/v1/notifications/{id}`
- Headers: Common headers
- Request body (any subset):
```
{
  "is_read": true,
  "is_archived": false
}
```
- Response: `200 OK` with updated `Notification`

5) Batch mark read
- Method: `POST`
- Endpoint: `/api/v1/notifications/mark-read`
- Headers: Common headers
- Request:
```
{
  "ids": ["uuid1","uuid2"],
  "read_at": "ISO8601|null" // optional override
}
```
- Response: `200 OK` with `{ "updated": 2 }` and optionally updated list

6) Mark all read
- Method: `POST`
- Endpoint: `/api/v1/notifications/mark-all-read`
- Headers: Common headers
- Request:
```
{ "older_than": "ISO8601|null" } // optional filter
```
- Response: `200 OK` with `{ "updated": <count> }`

7) Delete / Archive
- Method: `DELETE`
- Endpoint: `/api/v1/notifications/{id}`
- Headers: Common headers
- Response: `204 No Content`

8) Unread count (lightweight)
- Method: `GET`
- Endpoint: `/api/v1/notifications/unread_count`
- Headers: Common headers
- Response: `200 OK`:
```
{ "unread_count": 5 }
```

9) Preferences (subscribe/unsubscribe channels)
- Method: `GET` `/api/v1/notifications/preferences`
- Method: `PATCH` `/api/v1/notifications/preferences`
- Body example PATCH:
```
{
  "channels": {
    "in-app": true,
    "email": false,
    "sms": false
  },
  "muted_types": ["marketing"]
}
```

---

## Realtime delivery design

Primary: WebSocket gateway (recommended) with fallback to Server-Sent Events (SSE) and long-polling.

Key ideas:
- Clients open a WebSocket connection to `wss://api.example.com/realtime` and authenticate with the same `Authorization: Bearer <jwt>` header during the handshake or by sending an auth message immediately after connect.
- Each connection is scoped to a single user (server maps token → user_id). Optionally support multi-tenant topics.
- Server pushes events for new notifications and important state changes.
- Message envelope:
```
{
  "event": "notification.created", // or notification.updated, notification.deleted
  "id": "uuid",                    // id of the notification
  "ts": "ISO8601",
  "data": { /* Notification object */ }
}
```
- Client ack pattern (optional): client sends back `{ "event": "ack", "id": "uuid" }` to confirm receipt. Server retries or marks for redelivery if no ack after configured window.
- Delivery guarantees: best-effort real-time with at-least-once if ack enabled. Persistent store retains notifications so clients can reconcile on reconnect via `/api/v1/notifications?since=<last_seen>`.
- Reconnection strategy: exponential backoff + resume token (last_received_id or last_received_ts). On reconnect, client requests missed notifications via list endpoint with `since` or uses a resume endpoint.
- SSE fallback: `GET /api/v1/realtime/sse` with `Accept: text/event-stream` and `Authorization` header.
- Mobile push: integrate with APNs/FCM via separate push worker; prefer push for background delivery.

Example WebSocket message (notification created):
```
{
  "event": "notification.created",
  "id": "b6f0...",
  "ts": "2026-06-08T12:34:56Z",
  "data": {
    "id": "b6f0...",
    "user_id": "u-123",
    "type": "message",
    "title": "New message",
    "body": "You have a new message",
    "url": "/inbox/123",
    "is_read": false,
    "created_at": "2026-06-08T12:34:56Z"
  }
}
```

Client ack example (over WS):
```
{ "event": "ack", "id": "b6f0..." }
```

---

## Notes & best practices
- Keep notification payloads small; include `data` for any structured metadata and let the client decide how to render.
- Use pagination and filters for list endpoints to avoid large payloads.
- Provide `unread_count` in list responses to reduce separate requests.
- Rate-limit the `POST /notifications` endpoint for batch sends; provide async bulk APIs for very large fan-out.
- Secure service-to-service calls with scoped service tokens (not user JWTs).
- Observable events: instrument `notification.created`, `notification.delivered`, `notification.acknowledged`, `notification.read`.
- GDPR/retention: support `expires_at` and background cleanup/archival.

---

If you'd like, I can:
- Add OpenAPI (Swagger) fragments for these endpoints
- Implement a minimal Express/Koa/FastAPI prototype for the API and WS gateway

File: notification_system_design.md

## Stage 2

This stage covers persistent storage choices, schemas, scaling concerns and mitigations, and example DB queries (NoSQL and SQL) that map to the Stage 1 REST API contract.

1) Recommended persistent storage
- Primary recommendation: MongoDB (document DB)
  - Rationale: notifications are document-like (varying `data` payloads), high write volume (fan-out), need flexible schema, TTL support for expiry, built-in horizontal scaling (sharding), and good developer ergonomics for JSON payloads used by the API. MongoDB handles large numbers of small documents efficiently and supports secondary indexes on `user_id`, `is_read`, and `created_at` for fast queries.
- Alternative: PostgreSQL with `JSONB` columns
  - Rationale: if transactions, complex joins, or strict relational integrity are required (e.g., billing triggers tied to notifications), PostgreSQL + `JSONB` gives schema flexibility plus ACID guarantees. Use partitioning by `user_id` or `created_at` to scale.

2) Data model / DB schema

a) MongoDB (recommended)
- Collection: `notifications`
- Document schema (example validator):
```
{
  $jsonSchema: {
    bsonType: "object",
    required: ["user_id","type","title","body","created_at"],
    properties: {
      user_id: { bsonType: "objectId" },
      type: { bsonType: "string" },
      title: { bsonType: "string" },
      body: { bsonType: "string" },
      data: { bsonType: ["object","array"] },
      url: { bsonType: ["string","null"] },
      channel: { bsonType: "string" },
      is_read: { bsonType: "bool", default: false },
      is_archived: { bsonType: "bool", default: false },
      priority: { bsonType: "string" },
      created_at: { bsonType: "date" },
      read_at: { bsonType: ["date","null"] },
      expires_at: { bsonType: ["date","null"] }
    }
  }
}
```

- Indexes (suggested):
  - compound index on `{ user_id: 1, created_at: -1 }` for fast listing newest first
  - index on `{ user_id: 1, is_read: 1, created_at: -1 }` to filter unread and sort
  - TTL index on `expires_at` for automatic expiry: `{ expires_at: 1 }` with expireAfterSeconds: 0
  - unique index on `_id` (default)
  - optional compound index `{ user_id: 1, is_archived: 1 }` if archiving is filtered often

- Collection: `notification_preferences`
  - schema: `{ _id, user_id, channels: { in_app: true, email: false, sms: false }, muted_types: [String], updated_at }`

b) PostgreSQL (alternative)
- Table: `notifications`
```
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB,
  url TEXT,
  channel TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  is_archived BOOLEAN DEFAULT FALSE,
  priority TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  read_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ
);
CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC);
CREATE INDEX idx_notifications_user_is_read ON notifications (user_id, is_read, created_at DESC);
-- Consider partitioning by range(created_at) or by hash(user_id) for scale
```

Table: `notification_preferences`
```
CREATE TABLE notification_preferences (
  user_id UUID PRIMARY KEY,
  channels JSONB,
  muted_types TEXT[],
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

3) Problems as data volume increases and mitigations
- Problem: Storage growth & old notifications bloat collections/tables
  - Mitigation: TTL/expiry (`expires_at`) + background archival job to move old notifications to cold storage (S3 / separate archival DB). In SQL use partitioning and detach old partitions.
- Problem: High fan-out writes when sending notifications to many users
  - Mitigation: Use async fan-out via a message queue (Kafka/RabbitMQ) and worker pool. Use bulk insert operations and rate limiting.
- Problem: Hot partitions / uneven shard key distribution
  - Mitigation: shard by hashed `user_id` rather than plain `user_id`, or use user-region composite key. Monitor and rebalance shards.
- Problem: Read latency for listing notifications for extremely active users
  - Mitigation: precompute read models and counters (unread_count) in Redis; update atomically on write/read events. Use caching with short TTL and subscribe to change stream to invalidate.
- Problem: Index bloat and write amplification
  - Mitigation: Limit indexes to what's required; avoid wide compound indexes. Use background maintenance (compact/REINDEX) and monitor index usage.
- Problem: Backup/restore becomes slow with large datasets
  - Mitigation: use incremental backups, logical export of only recent partitions, snapshot-based backups (filesystem/volume-level snapshots).

Operational patterns:
- Use CQRS: writes go to primary notification store; reads served by read-optimized stores or caches.
- Use background workers for delivery (push/APNs/FCM/email) and heavy transforms.
- Expose a lightweight `unread_count` endpoint backed by a Redis counter updated by workers.

4) Example DB queries mapped to REST endpoints

a) MongoDB examples (shell / Node.js driver style)

- List notifications (GET `/api/v1/notifications?page=1&per_page=20&status=unread`)
```
// page & per_page => skip/limit
db.notifications.find({ user_id: ObjectId("<user>") , is_archived: false, is_read: false })
  .sort({ created_at: -1 })
  .skip((page-1)*per_page).limit(per_page)
```

- Get single (GET `/api/v1/notifications/{id}`)
```
db.notifications.findOne({ _id: ObjectId("<id>"), user_id: ObjectId("<user>") })
```

- Create (POST `/api/v1/notifications`)
```
db.notifications.insertOne({ user_id: ObjectId("<user>"), type: "message", title: "...", body: "...", data: {...}, channel: "in-app", created_at: new Date() })
```

- Patch (mark read) (PATCH `/api/v1/notifications/{id}`)
```
db.notifications.updateOne({ _id: ObjectId("<id>"), user_id: ObjectId("<user>") }, { $set: { is_read: true, read_at: new Date() } })
```

- Batch mark read (POST `/api/v1/notifications/mark-read`)
```
db.notifications.updateMany({ _id: { $in: [ObjectId("id1"), ObjectId("id2")] }, user_id: ObjectId("<user>") }, { $set: { is_read: true, read_at: new Date() } })
```

- Mark all read (POST `/api/v1/notifications/mark-all-read`)
```
db.notifications.updateMany({ user_id: ObjectId("<user>"), is_read: false }, { $set: { is_read: true, read_at: new Date() } })
```

- Unread count (GET `/api/v1/notifications/unread_count`)
```
db.notifications.countDocuments({ user_id: ObjectId("<user>"), is_read: false, is_archived: false })
// or use a Redis counter for O(1)
```

- Preferences read/update
```
db.notification_preferences.findOne({ user_id: ObjectId("<user>") })
db.notification_preferences.updateOne({ user_id: ObjectId("<user>") }, { $set: { channels: {...}, muted_types: [...] } }, { upsert: true })
```

b) PostgreSQL (SQL) equivalents

- List notifications (paginated, unread filter)
```
SELECT id, user_id, type, title, body, data, url, channel, is_read, is_archived, priority, created_at, read_at, expires_at
FROM notifications
WHERE user_id = '<user-uuid>' AND is_archived = false
  AND (CASE WHEN :status = 'unread' THEN is_read = false WHEN :status = 'read' THEN is_read = true ELSE TRUE END)
ORDER BY created_at DESC
LIMIT :per_page OFFSET (:page-1)*:per_page;
```

- Get single
```
SELECT * FROM notifications WHERE id = '<id>' AND user_id = '<user-uuid>';
```

- Create
```
INSERT INTO notifications (user_id, type, title, body, data, url, channel, priority, created_at)
VALUES ('<user-uuid>', 'message', 'New message', 'You have a new message', '{"conversationId":"c-123"}'::jsonb, '/inbox/123', 'in-app', 'normal', now())
RETURNING *;
```

- Patch (mark read)
```
UPDATE notifications SET is_read = true, read_at = now() WHERE id = '<id>' AND user_id = '<user-uuid>' RETURNING *;
```

- Batch mark read
```
UPDATE notifications SET is_read = true, read_at = now() WHERE id = ANY(ARRAY['id1'::uuid,'id2'::uuid]) AND user_id = '<user-uuid>';
```

- Mark all read
```
UPDATE notifications SET is_read = true, read_at = now() WHERE user_id = '<user-uuid>' AND is_read = false;
```

- Unread count (fast path)
```
SELECT count(*) FROM notifications WHERE user_id = '<user-uuid>' AND is_read = false AND is_archived = false;
-- or use Redis for O(1) counters
```

5) Operational notes and recommended architecture
- Use a message queue (Kafka/RabbitMQ) for durable async fan-out and processing (push, email, SMS). The REST `POST /notifications` enqueues a task; workers insert into DB and trigger real-time push to connected clients.
- For real-time, use a scalable WS gateway (e.g., Redis-based pub/sub or Kafka-backed push) and sticky sessions or shared session store for multi-node WebSocket clusters.
- For unread counters, maintain a Redis counter per user updated in the write path and reconciled periodically to the DB to guard against drift.
- For analytics and reporting, stream notification events to an analytics pipeline (Kafka → data warehouse).

6) Final checklist for implementation
- Create `notifications` collection/table and apply indexes shown above.
- Implement service-to-service auth for create/send endpoint.
- Add TTL/expiry and archival policy.
- Add message queue for fan-out and background delivery workers.
- Add Redis counters for unread counts and cache frequently-read pages.

Afford Medical Technologies Private Limited
## Stage 3

### Query accuracy and performance

The query below is functionally correct for fetching unread notifications for a student:
```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt ASC;
```
However, it is slow because:
- the table has grown very large (5 million rows) and the query must scan all matching rows unless the database can use an index
- the `ORDER BY createdAt ASC` may require a sort operation if the index does not support the filter plus ordering together
- `SELECT *` returns all columns, which increases I/O and may read extra data pages

### Why this is slow
- Without a composite index on `(studentID, isRead, createdAt)`, the database may perform a full table scan or a less-efficient index scan
- Even if it uses a single-column index on `studentID` or `isRead`, it still needs to filter the other condition and sort the matching rows
- On 5 million rows, a table scan and an extra sort are expensive in CPU, disk I/O, and memory

### Recommended change
Use a covering composite index that matches the filter and sort:
```sql
CREATE INDEX idx_notifications_student_unread_created
ON notifications (studentID, isRead, createdAt);
```
Then the query becomes:
```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt ASC;
```

### Likely computation cost
- With the composite index, the query can be executed with an index range scan and avoid a separate sort
- Cost drops from O(N) on the table size to roughly O(log N + M), where N is total rows and M is matching rows for the student
- For an active student, M is typically much smaller than 5 million, so performance becomes near O(log N) plus output size

### Is indexing every column good advice?
No, adding indexes on every column is not effective.
- Indexes consume storage and slow down writes (INSERT/UPDATE/DELETE)
- Every index must be maintained on writes, so too many indexes can cause significant write amplification
- Queries only benefit from indexes that match the filter/order patterns used by those queries
- A better approach is selective indexing based on query patterns: in this case, `studentID`, `isRead`, and `createdAt` together

### Query for placement notifications in last 7 days
```sql
SELECT DISTINCT studentID
FROM notifications
WHERE notificationType = 'Placement'
  AND createdAt >= NOW() - INTERVAL '7 days';
```

If the database uses MySQL rather than PostgreSQL, the same query is:
```sql
SELECT DISTINCT studentID
FROM notifications
WHERE notificationType = 'Placement'
  AND createdAt >= NOW() - INTERVAL 7 DAY;
```

For MongoDB, the equivalent query is:
```js
db.notifications.distinct("studentID", {
  notificationType: "Placement",
  createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
});
```

To improve the unread-notifications query in MongoDB, use a compound index on `{ studentID: 1, isRead: 1, createdAt: 1 }` and execute:
```js
db.notifications.find({ studentID: 1042, isRead: false })
  .sort({ createdAt: 1 });
```

---

## Stage 4

### Problem: fetching notifications on every page load
Repeatedly querying the database on every student page load is the root cause of overload and bad UX. Each request causes repeated read pressure and can overwhelm the DB when thousands of students load pages concurrently.

### Suggested solutions

1) Cache read results per student
- Store the latest notification list or unread count in a fast cache like Redis
- Invalidate or refresh the cache on notification create/update/delete
- Use TTLs to keep data fresh without querying the database each time

Tradeoffs:
- Pros: large reduction in DB reads, faster page loads
- Cons: cache invalidation complexity, eventual consistency risk if updates are delayed

2) Precompute unread counts / summary view
- Maintain a separate cache or aggregate table for per-student unread counts and top notifications
- Update this counter during notification writes rather than computing it on each read

Tradeoffs:
- Pros: O(1) reads for unread count and summary data
- Cons: more complex write path, potential stale values if cache is not updated correctly

3) Use pagination and lazy loading
- Load only the first page of notifications on initial page render
- Fetch additional notifications on demand via API calls when the user scrolls or opens the notification panel
- Avoid full notification list retrieval on every page view

Tradeoffs:
- Pros: smaller payloads, lower DB and network load
- Cons: slightly more complex frontend logic, may not suit users who expect all notifications immediately

4) Push real-time updates instead of polling
- Use WebSocket/SSE or push notifications to deliver new notifications, and render cached notifications locally
- Reduce repeated API calls by updating the client when data changes

Tradeoffs:
- Pros: better UX, lower repeated load
- Cons: requires real-time infrastructure, connection management, and additional service complexity

### Recommended architecture
A hybrid approach is best:
- Keep `notifications` in persistent storage (SQL or MongoDB) for durability
- Use Redis for hot lookup of unread counts and the latest notification summary per student
- Use cache invalidation or write-through updates when notifications change
- Load only the first page or summary on page load, then fetch more on demand
- For real-time experience, add an SSE/WS channel so the frontend can receive new notification events without polling

This approach reduces DB load dramatically while still preserving correctness and reasonably fresh notification data.

## Stage 5

### Shortcomings of the proposed implementation
The pseudocode is too synchronous and brittle:
- It processes 50,000 students in a single loop, which blocks and cannot scale
- `send_email(student_id, message)` is an external API call inside the loop, so one slow or failed email blocks all following work
- If `send_email` fails for 200 students midway, there is no retry or compensation mechanism
- The code mixes concerns: email sending, DB persistence, and real-time push are all performed inline
- A failure in email sending may leave the DB in an inconsistent state relative to delivery state

### What to do when 200 emails fail midway
- Do not stop the entire batch; log the failed student IDs and error details
- Retry failed sends with exponential backoff or move them to a dead-letter queue after a few attempts
- Ensure the notification data is still persisted for all students, so the user can still see the in-app notification
- Use an audit trail or delivery status field so failed emails can be reviewed and retried later

### Reliability and speed redesign
Use an asynchronous, event-driven pipeline:
1. Create notification records in the database in bulk or with batched writes
2. Emit delivery events to a queue for email and in-app notification workers
3. Process email and push work independently of the request that started the batch
4. Retry failed delivery attempts using retry queues / backoff / dead-letter handling
5. Track delivery state separately from notification persistence

This decoupling makes the system both reliable and fast.

### Should saving to DB and sending email happen together?
Not synchronously together. The recommended pattern is:
- Save persistence state first (notification record + delivery event)
- Then send email asynchronously

Why:
- External email APIs are unreliable and can be slow; they should not block the core persistence flow
- If email sending fails, the notification record still exists and can be retried or marked as failed
- It is easier to achieve idempotency and retry behavior when side effects are separated from the primary write
- The database acts as the source of truth, while email delivery is a secondary process

### Revised pseudocode
```python
function notify_all(student_ids: array, message: string):
  batch_size = 1000
  for batch in chunk(student_ids, batch_size):
    notifications = []
    events = []

    for student_id in batch:
      notification = {
        student_id: student_id,
        type: "Placement",
        title: "Placement Alert",
        body: message,
        channel: "in-app",
        is_read: false,
        created_at: now()
      }
      notifications.append(notification)
      events.append({
        type: "notification.created",
        student_id: student_id,
        notification_data: notification,
        delivery_channels: ["email", "in-app"]
      })

    save_notifications_bulk(notifications)
    publish_events_to_queue(events)
```

Worker pseudocode for delivery:
```python
function notification_worker(event):
  notification = event.notification_data
  if "in-app" in event.delivery_channels:
    push_to_app(notification.student_id, notification)

  if "email" in event.delivery_channels:
    try:
      send_email(notification.student_id, notification)
      mark_email_status(notification.student_id, notification.id, "sent")
    except TransientError as e:
      retry_event(event)
    except PermanentError as e:
      mark_email_status(notification.student_id, notification.id, "failed", e.message)
```

function retry_event(event):
  if event.attempts < MAX_RETRIES:
    delay = backoff(event.attempts)
    schedule(event, delay)
  else:
    move_to_dead_letter_queue(event)
```

### Additional reliability details
- Use idempotent operations: store a unique notification ID and avoid duplicate sends when retries occur
- Keep a delivery status record for each channel: `pending`, `sent`, `failed`
- Batch DB writes and queue publishes in a transaction or outbox-style pattern when possible
- Separate batch job orchestration from delivery workers so errors are contained and recoverable

### Why this is better
- Fast: the initial `notify_all` operation only writes data and enqueues work, instead of waiting for 50,000 emails
- Reliable: delivery can be retried independently, and failures do not corrupt notification persistence
- Scalable: workers can process email and app push work in parallel and in batches
- Observable: failures are captured in delivery state instead of being lost in a halfway-finished loop

## Stage 6

### Priority Inbox approach
The Priority Inbox ranks unread notifications by a weighted combination of type importance and recency.
- Weight: `placement` > `result` > `event` > others
- Recency: newer notifications win when weights are equal
- Top `n` is configurable at runtime, e.g. `n=10` or `n=15`

### Implementation strategy
Use the notification API as the source of truth and compute the top list in code:
1. Fetch unread notifications from the API or service endpoint
2. Normalize notification type to a known weight map
3. Sort by `(weight desc, created_at desc)`
4. Return only the top `n` results

### Efficient maintenance when new notifications arrive
For a growing stream of notifications, maintain the top list with a min-heap of size `n`:
- Keep the current top `n` notifications in memory
- For each new unread notification, compare it against the heap root
- If the new notification is higher priority, replace the root and rebalance
- This keeps insert and comparison cost to `O(log n)` per notification instead of sorting the full list repeatedly

This is the optimal approach when new notifications stream in continuously, because the heap keeps only the smallest item among the top candidates and discards lower-priority entries.

### Node.js/Express integration
A backend route can expose the top priority notifications for the current user:
- `GET /api/v1/notifications/priority_top?n=10`
- Returns the top `n` unread notifications sorted by priority and recency

### Example priority weights
- `placement`: 3
- `result`: 2
- `event`: 1
- all others: 0

### What this stage adds
- a real Priority Inbox ranking strategy
- configurable `top n` support
- an efficient streaming-friendly maintenance model using a bounded min-heap

Afford Medical Technologies Private Limited
