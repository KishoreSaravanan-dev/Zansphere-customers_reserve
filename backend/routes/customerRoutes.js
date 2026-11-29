const express = require("express");
// const { getCustomers } = require("../controllers/customerController");

const {
    getCustomers,
    selectCustomer,
    getCurrentCustomer
} = require("../controllers/customerController");

const router = express.Router();

router.post("/select", selectCustomer);
router.get("/me", getCurrentCustomer);
router.get("/", getCustomers);



module.exports = router;
