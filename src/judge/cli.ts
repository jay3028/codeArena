// Judges a source file against a stored problem, without the queue.
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { pool } from "../db.js";
import { judge } from "./judge.js";
import { loadJudgingData } from "./load.js";

const [id, file] = process.argv.slice(2);
const language = file && ({ ".cpp": "cpp", ".py": "python" } as const)[extname(file) as ".cpp" | ".py"];

try {
  if (!id || !/^[1-9]\d{0,8}$/.test(id) || !file || !language) {
    throw new Error("Usage: npm run judge -- <problem id> <file.cpp | file.py>");
  }
  const data = await loadJudgingData(Number(id));
  if (!data) throw new Error(`No problem with id ${id}`);
  console.log(await judge(language, await readFile(file, "utf8"), data.tests, data.limits));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
