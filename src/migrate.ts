// Applies the changes in db/migrations to a database that already exists.
// Every file must be safe to run again.
import { readdir, readFile } from "node:fs/promises";
import { pool } from "./db.js";

const folder = new URL("../db/migrations/", import.meta.url);

try {
  for (const name of (await readdir(folder)).sort()) {
    await pool.query(await readFile(new URL(name, folder), "utf8"));
    console.log(`Applied ${name}`);
  }
} finally {
  await pool.end();
}
