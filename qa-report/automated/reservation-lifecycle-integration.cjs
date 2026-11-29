/* Runs only against a synthetic database that this script creates and removes. */
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const crypto = require("node:crypto");
const root = path.resolve(__dirname, "../..");
const dotenv = require(path.join(root, "backend/node_modules/dotenv"));
const { Client } = require(path.join(root, "backend/node_modules/pg"));
dotenv.config({ path: path.join(root, "backend/.env") });

const name = `zansphere_qa_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
const port = 5011;
const base = `http://127.0.0.1:${port}`;
let admin, server;
const passed = [];
const assert = (condition, label) => { if (!condition) throw new Error(label); passed.push(label); };
const request = async (url, options) => {
  const response = await fetch(url, options);
  return { status: response.status, data: await response.json().catch(() => null), headers: response.headers };
};
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function waitForHealth() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try { if ((await request(`${base}/api/health`)).status === 200) return; } catch (_) {}
    await pause(150);
  }
  throw new Error("Test server did not become healthy");
}
async function select(customerId) {
  const result = await request(`${base}/api/customers/select`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ customer_id: customerId }) });
  const cookie = (typeof result.headers.getSetCookie === "function" ? result.headers.getSetCookie()[0] : result.headers.get("set-cookie"))?.split(";")[0];
  assert(result.status === 200 && cookie, `customer ${customerId} selects a session`);
  return cookie;
}
const reserve = (cookie, key) => request(`${base}/api/reservations`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ product_id: 1, idempotency_key: key }) });
const manage = (cookie, id, action) => request(`${base}/api/reservations/${id}/${action}`, { method: "POST", headers: { cookie } });
const stock = async () => (await request(`${base}/api/products`)).data[0].available_stock;

async function run() {
  admin = new Client({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: "postgres" });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  const db = new Client({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: name });
  await db.connect();
  await db.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;
    CREATE TABLE customers (customer_id SERIAL PRIMARY KEY, customer_name VARCHAR(100) NOT NULL);
    CREATE TABLE products (product_id SERIAL PRIMARY KEY, product_name VARCHAR(150) NOT NULL, price NUMERIC(10,2) NOT NULL CHECK (price >= 0), available_stock INTEGER NOT NULL CHECK (available_stock >= 0));
    CREATE TABLE reservations (reservation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), customer_id INTEGER NOT NULL REFERENCES customers(customer_id), product_id INTEGER NOT NULL REFERENCES products(product_id), status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','confirmed','cancelled','expired')), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 minutes'), idempotency_key VARCHAR(100) NOT NULL, UNIQUE(customer_id,idempotency_key));
    INSERT INTO customers(customer_name) VALUES ('Customer A'),('Customer B');
    INSERT INTO products(product_name,price,available_stock) VALUES ('QA product',1,1);`);
  await db.end();
  server = spawn(process.execPath, ["server.js"], { cwd: path.join(root, "backend"), env: { ...process.env, PORT: String(port), DB_NAME: name }, stdio: "ignore" });
  await waitForHealth();
  const [a, b] = await Promise.all([select(1), select(2)]);
  const [one, two] = await Promise.all([reserve(a, "race-a"), reserve(b, "race-b")]);
  assert([one.status, two.status].filter(status => status === 201).length === 1 && [one.status, two.status].filter(status => status === 409).length === 1, "one concurrent customer reserves the final unit");
  const winner = one.status === 201 ? { result: one, cookie: a, other: b, key: "race-a" } : { result: two, cookie: b, other: a, key: "race-b" };
  assert(await stock() === 0, "stock is deducted once");
  const retry = await reserve(winner.cookie, winner.key);
  assert(retry.status === 200 && retry.data.reservation_id === winner.result.data.reservation_id && await stock() === 0, "retry returns original reservation without deduction");
  assert((await manage(winner.other, winner.result.data.reservation_id, "confirm")).status === 403 && (await manage(winner.other, winner.result.data.reservation_id, "cancel")).status === 403, "another customer cannot manage the hold");
  assert((await manage(winner.cookie, winner.result.data.reservation_id, "cancel")).status === 200 && (await manage(winner.cookie, winner.result.data.reservation_id, "cancel")).status === 200 && await stock() === 1, "repeated cancellation restores stock once");
  const expiring = await reserve(a, "expiry-a");
  const expiryDb = new Client({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: name });
  await expiryDb.connect();
  await expiryDb.query("UPDATE reservations SET expires_at = clock_timestamp() - INTERVAL '1 second' WHERE reservation_id = $1", [expiring.data.reservation_id]);
  await expiryDb.end();
  assert((await manage(a, expiring.data.reservation_id, "confirm")).status === 409, "confirmation after expiration fails");
  assert((await reserve(b, "after-expiry")).status === 201, "another customer reserves after expiration");
  console.log(`PASS ${passed.length}/${passed.length}: ${passed.join("; ")}`);
}
async function cleanup() {
  if (server && !server.killed) { server.kill(); await Promise.race([once(server, "exit"), pause(2000)]); }
  if (admin) { await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()", [name]).catch(() => {}); await admin.query(`DROP DATABASE IF EXISTS ${name}`).catch(() => {}); await admin.end().catch(() => {}); }
}
run().catch(error => { console.error(error.stack); process.exitCode = 1; }).finally(cleanup);
