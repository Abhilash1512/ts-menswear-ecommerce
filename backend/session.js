require("dotenv").config();

const session = require("express-session");
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

if (
    !process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 64
) {
    throw new Error("SESSION_SECRET missing or too short");
}

const url = new URL(process.env.DATABASE_URL);

for (const k of [
    "sslmode",
    "sslcert",
    "sslkey",
    "sslrootcert"
]) {
    url.searchParams.delete(k);
}

const pool = new Pool({
    connectionString: url.href,
    ssl: {
        rejectUnauthorized: true,
        ca: fs.readFileSync(
            path.join(__dirname, "supabase-ca.crt"),
            "utf8"
        )
    },
    max: 5,
    connectionTimeoutMillis: 10000
});

pool.on("error", e =>
    console.error("Session DB error", e.code)
);

const Store = require("connect-pg-simple")(session);

module.exports = session({
    store: new Store({
        pool,
        schemaName: "public",
        tableName: "customer_sessions",
        createTableIfMissing: false
    }),

    name: "ts_customer_session",
    secret: process.env.SESSION_SECRET,

    resave: false,
    saveUninitialized: false,

    cookie: {
        httpOnly: true,
        secure: "auto",
        sameSite: "strict",
        maxAge: 86400000,
        path: "/"
    }
});