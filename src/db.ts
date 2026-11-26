import pg from "pg";
import { config } from "./config.js";

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: 5000,
});

// Without a listener, an error on an idle connection would crash the process.
pool.on("error", (err) => {
  console.error("Idle PostgreSQL connection failed:", err.message);
});
