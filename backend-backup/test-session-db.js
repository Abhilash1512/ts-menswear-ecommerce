
require("dotenv").config();

const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

const connection = new URL(process.env.DATABASE_URL);

// Prevent URI SSL options from overriding our certificate.
connection.searchParams.delete("sslmode");
connection.searchParams.delete("sslcert");
connection.searchParams.delete("sslkey");
connection.searchParams.delete("sslrootcert");

const pool = new Pool({
    connectionString: connection.toString(),

    ssl: {
        rejectUnauthorized: true,
        ca: fs.readFileSync(
            path.join(__dirname, "supabase-ca.crt"),
            "utf8"
        )
    },

    connectionTimeoutMillis: 10000
});

async function testConnection() {
    try {
        await pool.query("SELECT 1");

        console.log("Supabase database connected successfully!");
        console.log("Ready for customer session setup.");

    } catch (error) {
        console.error("Database connection failed.");
        console.error("Error code:", error.code || "Unknown");

        process.exitCode = 1;

    } finally {
        await pool.end();
    }
}

testConnection();
