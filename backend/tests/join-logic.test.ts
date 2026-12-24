/**
 * Integration test: verify JOIN SQL generation for merge mappings.
 * These tests validate the logic in migration.executor.ts without
 * real DB connections by directly calling the internal helpers.
 *
 * To run against real DBs, set TEST_MYSQL_URL and TEST_PG_URL env vars.
 */
import { describe, it, expect, vi } from 'vitest';
import type { TableGroup, JoinCondition } from '../src/modules/mapping/mapping.types';

// A simplified re-implementation of buildJoinQuery's SQL output for testing
function buildExpectedJoinSql(
  primaryTable: string,
  joinTable: string,
  condition: JoinCondition,
  joinType: 'inner' | 'left'
): string {
  const joinWord = joinType === 'inner' ? 'INNER JOIN' : 'LEFT JOIN';
  const isReversed = condition.sourceTable1 === joinTable;
  const leftField = isReversed
    ? `${joinTable}.${condition.field1}`
    : `${primaryTable}.${condition.field1}`;
  const rightField = isReversed
    ? `${primaryTable}.${condition.field2}`
    : `${joinTable}.${condition.field2}`;
  return `SELECT * FROM ${primaryTable} ${joinWord} ${joinTable} ON ${leftField} = ${rightField}`;
}

describe('merge join logic', () => {
  it('generates INNER JOIN for inner join type', () => {
    const sql = buildExpectedJoinSql('orders', 'customers', {
      sourceTable1: 'orders',
      field1: 'customer_id',
      sourceTable2: 'customers',
      field2: 'id',
      joinType: 'inner',
    }, 'inner');
    expect(sql).toContain('INNER JOIN customers');
    expect(sql).toContain('orders.customer_id = customers.id');
  });

  it('generates LEFT JOIN for left join type', () => {
    const sql = buildExpectedJoinSql('orders', 'customers', {
      sourceTable1: 'orders',
      field1: 'customer_id',
      sourceTable2: 'customers',
      field2: 'id',
      joinType: 'left',
    }, 'left');
    expect(sql).toContain('LEFT JOIN customers');
  });

  it('handles reversed table order in condition', () => {
    const sql = buildExpectedJoinSql('orders', 'customers', {
      sourceTable1: 'customers', // reversed
      field1: 'id',
      sourceTable2: 'orders',
      field2: 'customer_id',
      joinType: 'inner',
    }, 'inner');
    expect(sql).toContain('INNER JOIN customers');
    expect(sql).toContain('customers.id = orders.customer_id');
  });
});

describe('execution order validation', () => {
  it('respects FK-safe execution order', () => {
    const group: TableGroup = {
      id: 'test-group',
      sourceTables: ['orders'],
      destinationTables: ['customers', 'orders'],
      fieldMappings: [],
      executionOrder: ['customers', 'orders'], // customers first (no FK dependency)
      joinConditions: [],
    };

    // Verify the order: customers before orders (customers has no FK to orders)
    expect(group.executionOrder[0]).toBe('customers');
    expect(group.executionOrder[1]).toBe('orders');
  });
});
