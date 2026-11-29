# Zansphere — Customer Reservation System

A full-stack flash-sale reservation system designed to prevent overselling when multiple customers compete for limited inventory. Customers can reserve one unit for two minutes, confirm their reservation, or cancel it without making a payment.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, JavaScript, TypeScript, CSS, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Customer identification | Express sessions |
| API | REST, JSON |

## Features

- Two seeded demo customers: Nasreen Noor and Kishore Saravanan.
- Customer switching without registration.
- Product inventory and reservation management.
- Two-minute, server-enforced reservation deadline.
- Confirmation, cancellation and automatic expiration.
- Transaction-based stock allocation and idempotent reservation creation.
- Reservation ownership validation.

## Architecture

```mermaid
flowchart TD
    A[React frontend] -->|REST API and session cookie| B[Express backend]
    B --> C[Reservation controllers]
    B --> D[Expiration service]
    C --> E[(PostgreSQL)]
    D --> E
```

## Getting Started

### Prerequisites

- Node.js and npm
- PostgreSQL
- Git

### 1. Install dependencies

Clone the repository using its GitHub clone URL, then open the repository root.

```bash
npm install
cd backend
npm install
```

### 2. Configure the backend

Create `backend/.env`:

```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_postgresql_password
DB_NAME=zansphere_reservation
SESSION_SECRET=replace_with_a_long_random_secret
```

Never commit the real `.env` file or database credentials.

### 3. Initialize PostgreSQL

Create the database:

```sql
CREATE DATABASE zansphere_reservation;
```

Connect to the new database and execute the table migration followed by the seed script. The intended script locations are `backend/migrations/001_create_tables.sql` and `backend/seeds/seed.sql`; adjust the paths if your repository uses a different layout.

```bash
psql -U postgres -d zansphere_reservation -f backend/migrations/001_create_tables.sql
psql -U postgres -d zansphere_reservation -f backend/seeds/seed.sql
```

The seed data contains two customers and an Apple AirPods 4 demo product priced at ₹14,000 with one available unit.

### 4. Start the application

Backend terminal (from repository root):

```bash
cd backend
node server.js
```

Frontend terminal (from repository root):

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Health endpoint: http://localhost:5000/api/health

Use `localhost` consistently so session cookies work correctly. The frontend must send requests with `credentials: "include"`, and the backend must allow credentialed CORS requests from the frontend origin.

## Database Design

| Table | Main columns |
| --- | --- |
| `customers` | `customer_id`, `customer_name` |
| `products` | `product_id`, `product_name`, `price`, `available_stock` |
| `reservations` | `reservation_id`, `customer_id`, `product_id`, `status`, `created_at`, `expires_at`, `idempotency_key` |

Reservations reference customers and products through foreign keys. Stock has a non-negative check constraint. A unique constraint on `(customer_id, idempotency_key)` prevents duplicate reservations for the same customer and key.

## API Reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Backend health check |
| GET | `/api/customers` | List demo customers |
| POST | `/api/customers/select` | Establish customer session |
| GET | `/api/products` | Retrieve product inventory |
| POST | `/api/reservations` | Reserve one unit |
| GET | `/api/reservations/:id` | Retrieve owned reservation |
| POST | `/api/reservations/:id/confirm` | Confirm owned reservation |
| POST | `/api/reservations/:id/cancel` | Cancel owned reservation |

### Select a customer

```json
{
  "customer_id": 1
}
```

### Create a reservation

```json
{
  "product_id": 1,
  "idempotency_key": "demo-request-001"
}
```

Keep the session cookie for subsequent reservation requests. A successful new reservation returns HTTP 201 and the reservation record. A retry with the same customer, product and key returns the existing reservation with HTTP 200. Reusing the same key for a different product returns HTTP 409.

Typical errors include HTTP 400 for invalid input, 401 for missing customer session, 403 for another customer's reservation, 404 for missing resources and 409 for unavailable stock or conflicting reservation state.

## Reservation Lifecycle

```mermaid
stateDiagram-v2
    [*] --> active: Reserve / stock -1
    active --> confirmed: Confirm / no stock change
    active --> cancelled: Cancel / stock +1
    active --> expired: Deadline reached / stock +1
```

| Operation | Available stock (starting with one unit) |
| --- | --- |
| Before reservation | 1 |
| Active reservation | 0 |
| Confirm reservation | 0 |
| Cancel active reservation | 1 |
| Expire active reservation | 1 |

Confirmation does not decrement stock again because the unit was already removed from available inventory when reserved. Cancelled, expired and confirmed reservations are terminal states.

## How Overselling Is Prevented

Reservation creation runs inside a PostgreSQL transaction. The backend locks the customer row to serialize same-customer idempotency checks, then locks the product row using `SELECT ... FOR UPDATE`. It checks available inventory while holding the product lock, decrements stock, and inserts the reservation in the same transaction.

If two customers attempt to reserve the last unit simultaneously, the second transaction waits for the product lock. Once the first transaction commits, the second sees zero available units and is rejected. A rollback reverses incomplete stock and reservation changes. The database check constraint provides an additional safeguard against negative stock.

## Idempotency

The client generates a unique idempotency key for each new reservation attempt and should reuse it when retrying that same request. The server checks the customer-scoped key before allocating stock. A repeated request returns the original reservation ID without allocating another unit. A key reused with different product details is rejected.

## Expiration and Ownership

The database stores the reservation deadline in `expires_at`. The frontend countdown is informational; the server checks the deadline before confirmation. The expiration service periodically releases expired active holds, and reservation creation also checks for expired holds on the requested product. Stock restoration and status changes are transactional and apply only to active reservations, preventing duplicate restoration.

Reservation retrieval, confirmation and cancellation validate the customer ID stored in the session against the reservation owner. The demo customer picker is not production authentication.

## Testing

### Required backend test scenarios

| Scenario | Expected result |
| --- | --- |
| Two customers reserve the last unit concurrently | Exactly one successful allocation; stock never negative |
| Same idempotency key retried | Same reservation ID; stock deducted once |
| Same key with different product | Conflict response |
| Confirm after deadline | Rejected; expired stock released |
| Cancel twice | Stock restored only once |
| Another customer confirms or cancels | Forbidden |
| New customer reserves after expiration | Released unit can be reserved |

Run integration tests against a dedicated test database rather than the development database. Automated test implementation, the final test command and test results must be verified before submission; no passing test results are claimed here.

### Manual frontend checks

Verify customer selection, stock refresh, reserve-button validation, server-based countdown, confirmation, cancellation, expiration and return navigation. Check the layout on desktop and mobile.

## Limitations

- This is a fictional assessment product; no payment processing is performed.
- Demo customer switching is intentionally not a production login system.
- Local development configuration uses HTTP and a local database.
- Final frontend integration, automated tests and clean-install verification should be completed before submission.

## Author

**Kishore S** — Full Stack Developer

- [Portfolio](https://portfoliokishoreprocode.vercel.app/)
- [LinkedIn](https://www.linkedin.com/in/kishoreprocode)
