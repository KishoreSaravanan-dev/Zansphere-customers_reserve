const pool = require("../config/db");

const {
    releaseExpiredReservations
} = require("../services/expirationService");


const confirmReservation = (req, res) => {
    return manageReservation(req, res, "confirmed");
};

const cancelReservation = (req, res) => {
    return manageReservation(req, res, "cancelled");
};

const getReservation = (req, res) => {
    return manageReservation(req, res, "get");
};

const getActiveReservation = async (req, res) => {
    const customerId = req.session.customer_id;
    if (!customerId) return res.status(401).json({ message: "Select a customer first" });
    try {
        const result = await pool.query(
            `SELECT r.*, p.product_name, p.price, p.available_stock FROM reservations r
             JOIN products p ON p.product_id = r.product_id
             WHERE r.customer_id = $1 AND r.status = 'active' ORDER BY r.created_at DESC LIMIT 1`,
            [customerId]
        );
        if (!result.rows.length) return res.status(404).json({ message: "No active reservation" });
        const row = result.rows[0];
        const { product_name, price, available_stock, ...reservation } = row;
        return res.status(200).json({ reservation, product: { product_id: row.product_id, product_name, price, available_stock } });
    } catch (err) {
        return res.status(500).json({ message: "Failed to fetch active reservation" });
    }
};

const createReservation = async (req, res) => {

    const customer_id = req.session.customer_id;
    const { product_id, idempotency_key } = req.body || {};

    // Validate customer
    if (!customer_id) {
        return res.status(401).json({
            message: "Select a customer first"
        });
    }

    // Validate product
    if (!Number.isInteger(product_id) || product_id <= 0) {
        return res.status(400).json({
            message: "Valid product ID is required"
        });
    }

    // Validate idempotency key
    if (typeof idempotency_key !== "string" ||
        !idempotency_key.trim() ||
        idempotency_key.length > 100) {
        return res.status(400).json({
            message: "Valid idempotency key is required"
        });
    }

    let client;

    try {
        client = await pool.connect();

        // Start transaction
        await client.query("BEGIN");

        // Lock customer
        await client.query(
            `SELECT customer_id FROM customers
             WHERE customer_id = $1 FOR UPDATE`,
            [customer_id]
        );

        // Check duplicate reservation
        const existing = await client.query(
            `SELECT * FROM reservations
             WHERE customer_id = $1
             AND idempotency_key = $2`,
            [customer_id, idempotency_key]
        );

        if (existing.rows.length > 0) {
            await client.query("COMMIT");

            if (existing.rows[0].product_id !== product_id) {
                return res.status(409).json({
                    message: "Idempotency key already used"
                });
            }

            return res.status(200).json(existing.rows[0]);
        }

        // Lock product
        const product = await client.query(
            `SELECT * FROM products
             WHERE product_id = $1 FOR UPDATE`,
            [product_id]
        );

        // Check product existence
        if (product.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Product not found"
            });
        }

        // Release expired reservations
    const released = await releaseExpiredReservations(
        client,
        product_id
    );

        // Check available stock
        const availableStock = product.rows[0].available_stock + released;    
    
        if (availableStock <= 0) {
            await client.query("ROLLBACK");

            return res.status(409).json({
                message: "Product out of stock"
            });
        }

        // Reduce stock
        await client.query(
            `UPDATE products
             SET available_stock = available_stock - 1
             WHERE product_id = $1`,
            [product_id]
        );

        // Insert reservation
        const reservation = await client.query(
            `INSERT INTO reservations
             (customer_id, product_id, idempotency_key,
              status, created_at, expires_at)
             VALUES ($1, $2, $3, 'active',
                     clock_timestamp(),
                     clock_timestamp() + INTERVAL '2 minutes')
             RETURNING *`,
            [customer_id, product_id, idempotency_key]
        );

        // Save changes
        await client.query("COMMIT");

        return res.status(201).json(reservation.rows[0]);

    } catch (err) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error("Reservation error:", err);

        return res.status(500).json({
            message: "Reservation failed"
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};

const manageReservation = async (req, res, action) => {

    const customer_id = req.session.customer_id;
    const { id } = req.params;

    if (!customer_id) {
        return res.status(401).json({
            message: "Select a customer first"
        });
    }

    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(id)) {
        return res.status(400).json({
            message: "Invalid reservation ID"
        });
    }

    let client;

    try {
        client = await pool.connect();
        await client.query("BEGIN");

        // Find reservation
        const result = await client.query(
            `SELECT * FROM reservations
             WHERE reservation_id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Reservation not found"
            });
        }

        let reservation = result.rows[0];

        // Check reservation ownership
        if (reservation.customer_id !== customer_id) {
            await client.query("ROLLBACK");

            return res.status(403).json({
                message: "Access denied"
            });
        }

        // Lock product
        await client.query(
            `SELECT product_id FROM products
             WHERE product_id = $1 FOR UPDATE`,
            [reservation.product_id]
        );

        // Lock reservation
        const locked = await client.query(
            `SELECT * FROM reservations
             WHERE reservation_id = $1 FOR UPDATE`,
            [id]
        );

        reservation = locked.rows[0];

        // Check expiration using database time
        const expired = await client.query(
            `UPDATE reservations
             SET status = 'expired'
             WHERE reservation_id = $1
             AND status = 'active'
             AND expires_at <= clock_timestamp()
             RETURNING *`,
            [id]
        );

        if (expired.rows.length > 0) {

            await client.query(
                `UPDATE products
                 SET available_stock = available_stock + 1
                 WHERE product_id = $1`,
                [reservation.product_id]
            );

            reservation = expired.rows[0];
        }

        // Get reservation details
        if (action === "get") {
            await client.query("COMMIT");
            return res.status(200).json(reservation);
        }

        // Prevent repeated stock changes
        if (reservation.status === action) {
            await client.query("COMMIT");
            return res.status(200).json(reservation);
        }

        // Reject inactive reservations
        if (reservation.status !== "active") {
            await client.query("COMMIT");

            return res.status(409).json({
                message: `Reservation is ${reservation.status}`
            });
        }

        // Confirm or cancel before expiration
        const updated = await client.query(
            `UPDATE reservations
             SET status = $1
             WHERE reservation_id = $2
             AND status = 'active'
             AND expires_at > clock_timestamp()
             RETURNING *`,
            [action, id]
        );

        // Deadline passed during processing
        if (updated.rows.length === 0) {

            await client.query(
                `UPDATE reservations
                 SET status = 'expired'
                 WHERE reservation_id = $1`,
                [id]
            );

            await client.query(
                `UPDATE products
                 SET available_stock = available_stock + 1
                 WHERE product_id = $1`,
                [reservation.product_id]
            );

            await client.query("COMMIT");

            return res.status(409).json({
                message: "Reservation has expired"
            });
        }

        // Return stock only when cancelled
        if (action === "cancelled") {

            await client.query(
                `UPDATE products
                 SET available_stock = available_stock + 1
                 WHERE product_id = $1`,
                [reservation.product_id]
            );
        }

        await client.query("COMMIT");

        return res.status(200).json(updated.rows[0]);

    } catch (err) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error("Reservation operation error:", err);

        return res.status(500).json({
            message: "Reservation operation failed"
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};

module.exports = {
    createReservation,
    confirmReservation,
    cancelReservation,
    getReservation,
    getActiveReservation
};
