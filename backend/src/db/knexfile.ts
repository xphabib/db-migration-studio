import type { Knex } from 'knex';
import { config } from '../config/index';
import path from 'path';

const knexConfig: Knex.Config = {
  client: 'pg',
  connection: config.DATABASE_URL,
  pool: { min: 2, max: 10 },
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    tableName: 'knex_migrations',
    extension: 'ts',
    loadExtensions: ['.ts'],
  },
};

export default knexConfig;
