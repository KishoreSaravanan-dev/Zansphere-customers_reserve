
require("dotenv").config();
const path = require("path");
const express = require("express");
const pool = require("./config/db.js");
const cors = require("cors");
const session = require("express-session");
const app = express();
const customerRoutes = require("./routes/customerRoutes");
const productRoutes = require("./routes/productRoutes");
const reservationRoutes = require("./routes/reservationRoutes");

const {
    expireReservations
} = require("./services/expirationService");

app.use(express.json());

const frontendOrigins = (process.env.FRONTEND_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173").split(",").map(value => value.trim()).filter(Boolean);
app.use(cors({
    origin(origin, callback) {
        return callback(origin && !frontendOrigins.includes(origin) ? new Error("Origin is not allowed by CORS") : null, true);
    },
    credentials: true
}));

if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET must be configured");
const secureCookie = process.env.COOKIE_SECURE === "true";
if (secureCookie) app.set("trust proxy", 1);
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: secureCookie,
        sameSite: "lax",
        maxAge: 60 * 60 * 1000
    }
}));

pool.query("SELECT NOW()")
    .then(() => console.log("PostgreSQL connected successfully"))
    .catch(err => console.error("Connection failed:", err.message));


app.get("/", (req, res) => {
    res.send("Zansphere Backend is running!");
});

app.use("/api/customers", customerRoutes);
app.use("/api/products", productRoutes);
app.use("/api/reservations", reservationRoutes);

app.get("/api/health", async (req, res) => {
    try {
        await pool.query("SELECT NOW()");

        res.json({
            server: "Running",
            database: "Connected"
        });
    } catch (err) {
        res.status(500).json({
            database: "Connection failed"
        });
    }
});

app.use(express.static(path.join(__dirname, "..", "dist")));
app.get("/{*splat}", (req, res) => res.sendFile(path.join(__dirname, "..", "dist", "index.html")));

const port = Number(process.env.PORT || 5000);
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    const runExpiration = async () => {
        await expireReservations();
        setTimeout(runExpiration, 1000);
    };

    runExpiration();
});
