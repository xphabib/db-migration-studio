import knex from 'knex';
import path from 'path';
import { config } from '../config/index';

export const appDb = knex({
  client: 'pg',
  connection: config.DATABASE_URL,
  pool: { min: 2, max: 10 },
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    tableName: 'knex_migrations',
    loadExtensions: ['.js', '.ts'],
  },
});
