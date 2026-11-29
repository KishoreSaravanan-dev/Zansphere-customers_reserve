const express = require("express");


const {
    createReservation,
    confirmReservation,
    cancelReservation,
    getReservation,
    getActiveReservation
} = require("../controllers/reservationController");

const router = express.Router();

router.post("/", createReservation);
router.get("/active", getActiveReservation);
router.get("/:id", getReservation);
router.post("/:id/confirm", confirmReservation);
router.post("/:id/cancel", cancelReservation);

module.exports = router;
