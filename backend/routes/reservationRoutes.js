const express = require("express");


const {
    createReservation,
    confirmReservation,
    cancelReservation,
    getReservation
} = require("../controllers/reservationController");

const router = express.Router();

router.post("/", createReservation);
router.get("/:id", getReservation);
router.post("/:id/confirm", confirmReservation);
router.post("/:id/cancel", cancelReservation);

module.exports = router;