// Read-only check that DATABASE_URL in .env.local reaches the database. Run: node scripts/check-db.mjs
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const url = env.match(/^DATABASE_URL=(.+)$/m)?.[1]?.trim();
if (!url) throw new Error("DATABASE_URL missing in .env.local");
const sql = neon(url);
const rows = await sql.query("select version() as v, now() as t");
console.log("Connected:", rows[0].v.split(" ").slice(0, 2).join(" "), rows[0].t);
