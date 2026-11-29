CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE customers (
    customer_id SERIAL PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL
);

CREATE TABLE products (
    product_id SERIAL PRIMARY KEY,
    product_name VARCHAR(150) NOT NULL,
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    available_stock INTEGER NOT NULL CHECK (available_stock >= 0)
);

CREATE TABLE reservations (
    reservation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    customer_id INTEGER NOT NULL
        REFERENCES customers(customer_id),

    product_id INTEGER NOT NULL
        REFERENCES products(product_id),

    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN (
            'active', 'confirmed', 'cancelled', 'expired'
        )),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    expires_at TIMESTAMPTZ NOT NULL
        DEFAULT (NOW() + INTERVAL '2 minutes'),

    idempotency_key VARCHAR(100) NOT NULL,

    UNIQUE (customer_id, idempotency_key)
);

INSERT INTO customers (customer_name)
VALUES
    ('Nasreen Noor'),
    ('Kishore Saravanan');

INSERT INTO products (
    product_name,
    price,
    available_stock
)
VALUES (
    'Apple AirPods 4',
    14000.00,
    1
);

SELECT * FROM customers;

SELECT * FROM products;

SELECT * FROM reservations;

CREATE INDEX reservations_active_expiration_idx ON reservations (product_id, expires_at) WHERE status = 'active';

