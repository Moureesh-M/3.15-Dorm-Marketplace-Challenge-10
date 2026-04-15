# Dorm Marketplace MVP

Simple in-memory marketplace for dorm item listings.

## MVP Summary
- Backend: Node + Express with in-memory item state (no database).
- Frontend: lightweight browser UI served from `public/`.
- Core flow: list items, view item availability, claim item, confirm claim, seller override.

## Scope Cuts
- Payments are out of scope to avoid checkout and transaction complexity.
- User accounts/auth are out of scope to keep the demo focused on marketplace flow.
- Messaging/notifications are out of scope to avoid extra async state and delivery logic.

## How The 3 Scenarios Are Handled
- Concurrency: claim endpoint allows only one successful claim per available item; later claims return `409`.
- Ghost buyer: each claim has expiry (`RESERVATION_MS`); unconfirmed claims auto-release to `available`.
- Hallway sale: seller override endpoint marks item `sold` immediately and blocks further claims.

## Run Locally
1. Install dependencies:
   - `npm install`
2. Start server:
   - `npm start`
3. Open app:
   - `http://localhost:3000`

## API Endpoints
- `GET /api/items` - list items and reservation window.
- `POST /api/items/:id/claim` - attempt claim with `{ "buyerName": "..." }`.
- `POST /api/items/:id/confirm` - confirm with `{ "claimToken": "..." }`.
- `POST /api/items/:id/sold` - seller override to mark sold.