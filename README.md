# Zansphere Customer Reservation System

A full-stack demo where two customers compete for one unit. The backend enforces stock locking, idempotent reservation retries, ownership checks, cancellation, and a two-minute expiry.

## Demo Video

Watch the full walkthrough in 


[https://github.com/KishoreSaravanan-dev/Zansphere-customers_reserve/blob/main/Demo_video/zansphere-customers-reserve.mp4](https://github.com/user-attachments/assets/fd84fa12-284a-4e0a-a372-095c154c8aa5)


## Run it in about a minute

Prerequisites: Node.js 20+, PostgreSQL 14+, and a running local PostgreSQL server. First-time package downloads may take longer.

```bash
git clone https://github.com/KishoreSaravanan-dev/Zansphere-customers_reserve.git
cd Zansphere-customers_reserve
npm install
npm --prefix backend install
```

Create local configuration:

```bash
# macOS/Linux
cp backend/.env.example backend/.env
```

```powershell
# Windows PowerShell
Copy-Item backend/.env.example backend/.env
```

Open `backend/.env` and set `DB_PASSWORD` to your local PostgreSQL password. Then create the database and seed it:

```bash
psql -U postgres -d postgres -c "CREATE DATABASE zansphere_reservation;"
psql -U postgres -d zansphere_reservation -f db.sql
```

Build and start the application:

```bash
npm run build
node backend/server.js
```

Open [http://localhost:5000](http://localhost:5000). The health endpoint is [http://localhost:5000/api/health](http://localhost:5000/api/health).

If the database already exists, skip the `CREATE DATABASE` command. Never copy another developer's `.env` file.

## Development mode

After database setup, use two terminals:

```bash
# Terminal 1
node backend/server.js
```

```bash
# Terminal 2
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` to the backend on port 5000.

## Key behaviors

- Exactly one customer can reserve the final unit.
- Retrying the same idempotency key returns the original reservation without another stock deduction.
- Holds expire after 120 seconds according to database time.
- Cancellation restores stock exactly once.
- Customers cannot manage another customer's reservation.
- Refresh restores the selected customer and active hold from the server session.

## Configuration

Copy `backend/.env.example` to `backend/.env`; never commit the real file.

| Variable | Purpose |
| --- | --- |
| `PORT` | Express port; `5000` locally. |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | PostgreSQL connection. |
| `SESSION_SECRET` | Long random session-signing value; unique per environment. |
| `COOKIE_SECURE` | `false` locally; set `true` for HTTPS. |
| `FRONTEND_ORIGINS` | Comma-separated CORS allowlist for separately hosted frontends. |
| `VITE_API_URL` | Optional frontend API URL; unset uses same-origin `/api`. |

## Deployment

For one HTTPS origin, build the UI and run Express; it serves both `dist` and `/api`:

```bash
npm ci
npm --prefix backend ci
npm run build
COOKIE_SECURE=true node backend/server.js
```

For a separately hosted frontend, build with `VITE_API_URL=https://api.example.com/api` and set `FRONTEND_ORIGINS=https://app.example.com` on the backend.

Before publishing: use a new `SESSION_SECRET`, set `COOKIE_SECURE=true` behind HTTPS, use a persistent session store for production, and keep PostgreSQL private. If a secret was ever committed, rotate it and remove it from Git history first.

## API

All reservation operations use the customer stored in the session cookie.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Server/database health. |
| `GET` | `/api/customers` | Demo customers. |
| `POST` | `/api/customers/select` | Select a customer. |
| `GET` | `/api/customers/me` | Current session customer. |
| `GET` | `/api/products` | Inventory. |
| `POST` | `/api/reservations` | Create/retry reservation. |
| `GET` | `/api/reservations/active` | Current customer's active hold. |
| `GET` | `/api/reservations/:id` | Owned reservation. |
| `POST` | `/api/reservations/:id/confirm` | Confirm owned hold. |
| `POST` | `/api/reservations/:id/cancel` | Cancel owned hold. |

## Tests

```bash
cd backend
npm test
```

The suite creates and removes a synthetic database. The configured PostgreSQL user must have permission to create and drop databases; never use production credentials.

## License

Portfolio/demo project only; no real payments or production-grade authentication.
