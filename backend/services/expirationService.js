const pool = require("../config/db");

// Release expired reservations for a locked product
const releaseExpiredReservations = async (client, product_id) => {

    const expired = await client.query(
        `UPDATE reservations
         SET status = 'expired'
         WHERE product_id = $1
         AND status = 'active'
         AND expires_at <= clock_timestamp()
         RETURNING reservation_id`,
        [product_id]
    );

    const count = expired.rowCount;

    if (count > 0) {
        await client.query(
            `UPDATE products
             SET available_stock = available_stock + $1
             WHERE product_id = $2`,
            [count, product_id]
        );
    }

    return count;
};

// Background expiration process
const expireReservations = async () => {

    let client;

    try {
        client = await pool.connect();

        await client.query("BEGIN");

        // Lock products with expired reservations
        const products = await client.query(
            `SELECT product_id FROM products
             WHERE product_id IN (
                 SELECT product_id FROM reservations
                 WHERE status = 'active'
                 AND expires_at <= clock_timestamp()
             )
             ORDER BY product_id
             FOR UPDATE`
        );

        let total = 0;

        for (const product of products.rows) {
            total += await releaseExpiredReservations(
                client,
                product.product_id
            );
        }

        await client.query("COMMIT");

        if (total > 0) {
            console.log(`${total} reservation(s) expired`);
        }

    } catch (err) {

        if (client) {
            await client.query("ROLLBACK").catch(console.error);
        }

        console.error("Expiration error:", err);

    } finally {
        if (client) {
            client.release();
        }
    }
};

module.exports = {
    expireReservations,
    releaseExpiredReservations
};