const pool = require("../config/db");


const getCustomers = async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM customers"
        );

        res.status(200).json(result.rows);
    } catch (err) {
        res.status(500).json({
            message: "Failed to fetch customers"
        });
    }
};

const selectCustomer = async (req, res) => {
    const { customer_id } = req.body || {};
    

    if (!Number.isInteger(customer_id) || customer_id <= 0) {
        return res.status(400).json({
            message: "Customer ID is required"
        });
    }

    try {
        const result = await pool.query(
            "SELECT * FROM customers WHERE customer_id = $1",
            [customer_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Customer not found"
            });
        }

        req.session.customer_id = result.rows[0].customer_id;

        res.status(200).json({
            message: "Customer selected successfully",
            customer: result.rows[0]
        });

    } catch (err) {
        console.error("Customer selection error:", err);
        
        res.status(500).json({
            message: "Customer selection failed"
        });
    }
    
};

const getCurrentCustomer = async (req, res) => {
    const customerId = req.session.customer_id;
    if (!customerId) return res.status(401).json({ message: "Select a customer first" });
    try {
        const result = await pool.query("SELECT customer_id, customer_name FROM customers WHERE customer_id = $1", [customerId]);
        if (!result.rows.length) {
            delete req.session.customer_id;
            return res.status(401).json({ message: "Customer session is no longer valid" });
        }
        return res.status(200).json(result.rows[0]);
    } catch (err) {
        return res.status(500).json({ message: "Failed to fetch current customer" });
    }
};

module.exports = { getCustomers, selectCustomer, getCurrentCustomer };
