// Password hashing and the signed token that keeps a user signed in.
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import type { RequestHandler, Response } from "express";
import { pool } from "./db.js";

export interface User {
  id: number;
  username: string;
}

const COOKIE = "codearena_token";
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const HEADER = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");

/** JWT_SECRET, or else a random secret kept in a file that git ignores. */
function loadSecret(): string {
  const set = process.env.JWT_SECRET;
  if (set) {
    if (set.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
    return set;
  }
  try {
    // "wx" fails if the file exists, so two servers starting together agree.
    writeFileSync(".jwt-secret", randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  const saved = readFileSync(".jwt-secret", "utf8").trim();
  if (saved.length < 32) throw new Error(".jwt-secret is too short; delete it and start again");
  return saved;
}

const secret = loadSecret();

const derive = (password: string, salt: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) =>
    scrypt(password, salt, 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("base64url")}.${(await derive(password, salt)).toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt = "", hash = ""] = stored.split(".");
  const expected = Buffer.from(hash, "base64url");
  const actual = await derive(password, Buffer.from(salt, "base64url"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const sign = (data: string) => createHmac("sha256", secret).update(data).digest("base64url");

export function createToken(user: User): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: user.id, name: user.username, iat: now, exp: now + SESSION_SECONDS };
  const data = `${HEADER}.${Buffer.from(JSON.stringify(claims)).toString("base64url")}`;
  return `${data}.${sign(data)}`;
}

/** The user a token names, or null if it was not signed here or has expired. */
export function readToken(token: string): User | null {
  const [header, payload, signature, ...rest] = token.split(".");
  // Only our own header is accepted, so a token cannot choose another algorithm.
  if (header !== HEADER || !payload || !signature || rest.length) return null;
  const expected = Buffer.from(sign(`${header}.${payload}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const { sub, name, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
    sub: number; name: string; exp: number;
  };
  return exp > Date.now() / 1000 ? { id: sub, username: name } : null;
}

// HttpOnly keeps the token from page scripts; SameSite from other sites. Not
// Secure, because the server is only reached over plain HTTP on localhost.
const cookieOptions = { httpOnly: true, sameSite: "strict", path: "/" } as const;

export function startSession(res: Response, user: User): void {
  res.cookie(COOKIE, createToken(user), { ...cookieOptions, maxAge: SESSION_SECONDS * 1000 });
}

export function endSession(res: Response): void {
  res.clearCookie(COOKIE, cookieOptions);
}

/** The signed-in user of a request, or null. */
export async function userOf(cookies: string | undefined): Promise<User | null> {
  const prefix = `${COOKIE}=`;
  const token = cookies?.split(";").map((c) => c.trim()).find((c) => c.startsWith(prefix))?.slice(prefix.length);
  const user = token ? readToken(token) : null;
  if (!user) return null;
  // The account must still be there: the database may have been recreated.
  const { rows } = await pool.query<User>(
    "SELECT id, username FROM users WHERE id = $1 AND username = $2",
    [user.id, user.username],
  );
  return rows[0] ?? null;
}

/** Refuses the request unless signed in; the user is then `res.locals.user`. */
export const requireUser: RequestHandler = async (req, res, next) => {
  const user = await userOf(req.headers.cookie);
  if (!user) {
    res.status(401).json({ error: "Sign in first" });
    return;
  }
  res.locals.user = user;
  next();
};
