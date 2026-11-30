import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const isDatabaseConfigured = Boolean(
  process.env.SQL_HOST || process.env.DATABASE_URL
);

export const createPool = (): Pool | null => {
  if (!isDatabaseConfigured) {
    return null;
  }
  if (!global._postgresPool) {
    try {
      global._postgresPool = process.env.DATABASE_URL
        ? new Pool({
            connectionString: process.env.DATABASE_URL,
            max: 10,
            connectionTimeoutMillis: 15000,
          })
        : new Pool({
            host: process.env.SQL_HOST,
            user: process.env.SQL_USER,
            password: process.env.SQL_PASSWORD,
            database: process.env.SQL_DB_NAME,
            max: 10,
            connectionTimeoutMillis: 15000,
          });

      global._postgresPool.on('error', (err) => {
        console.error('Unexpected error on idle SQL pool client:', err);
      });
    } catch (err) {
      console.warn('[AI Studio] Database pool initialization failed — using in-memory store:', err);
      return null;
    }
  }
  return global._postgresPool;
};

const pool = createPool();

if (!pool) {
  console.warn('[AI Studio] Cloud SQL not configured — running with in-memory pilot & governance store');
}

const noOpQuery = {
  findMany: async () => [],
  findFirst: async () => null,
};

export const db: NodePgDatabase<typeof schema> = pool
  ? drizzle(pool, { schema })
  : (new Proxy(
      {},
      {
        get: (_, prop) =>
          prop === 'query'
            ? new Proxy({}, { get: () => noOpQuery })
            : async () => [],
      }
    ) as unknown as NodePgDatabase<typeof schema>);

