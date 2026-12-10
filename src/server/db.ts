import "server-only";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import * as schema from "./schema";

// db-js connects as amplify_admin, which bypasses RLS: every query here MUST filter by user_id.
type DB = ReturnType<typeof drizzle<typeof schema>>;
let _db: Promise<DB> | null = null;

export function db(): Promise<DB> {
  if (!_db) {
    _db = (async () => {
      const connector = createDatabaseConnector();
      const pool = new pg.Pool({ ...(await connector.pgConfig()), max: 4 });
      return drizzle({ client: pool, schema });
    })().catch((e) => {
      _db = null;
      throw e;
    });
  }
  return _db;
}
