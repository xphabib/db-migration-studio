import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('connections', table => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name').notNullable();
    table.enum('type', ['mysql', 'postgresql']).notNullable();
    table.string('host').notNullable();
    table.integer('port').notNullable();
    table.string('database').notNullable();
    table.string('username').notNullable();
    table.text('password_encrypted').notNullable();
    table.string('password_iv').notNullable();
    table.string('password_tag').notNullable(); // GCM auth tag
    table.boolean('ssl').defaultTo(false);
    table.enum('status', ['connected', 'failed', 'untested']).defaultTo('untested');
    table.timestamps(true, true);
  });

  await knex.schema.createTable('mappings', table => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name').notNullable();
    table.uuid('source_connection_id').notNullable().references('id').inTable('connections').onDelete('RESTRICT');
    table.uuid('destination_connection_id').notNullable().references('id').inTable('connections').onDelete('RESTRICT');
    table.jsonb('table_groups').notNullable().defaultTo('[]');
    table.timestamps(true, true);
  });

  await knex.schema.createTable('migration_jobs', table => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('mapping_id').notNullable().references('id').inTable('mappings').onDelete('RESTRICT');
    table.enum('status', ['pending', 'running', 'completed', 'failed', 'paused', 'cancelled']).defaultTo('pending');
    table.jsonb('options').notNullable();
    table.jsonb('progress').notNullable().defaultTo('{}');
    table.string('bull_job_id').nullable();
    table.timestamp('started_at').nullable();
    table.timestamp('completed_at').nullable();
    table.timestamps(true, true);
  });

  await knex.schema.createTable('migration_errors', table => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('job_id').notNullable().references('id').inTable('migration_jobs').onDelete('CASCADE');
    table.integer('row_index').notNullable();
    table.string('source_table').notNullable();
    table.jsonb('raw_data').notNullable();
    table.text('error').notNullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('migration_errors');
  await knex.schema.dropTableIfExists('migration_jobs');
  await knex.schema.dropTableIfExists('mappings');
  await knex.schema.dropTableIfExists('connections');
}
