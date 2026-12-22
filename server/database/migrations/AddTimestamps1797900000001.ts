import type { QueryRunner, MigrationInterface } from 'typeorm';
import { TableColumn } from 'typeorm';

export class AddTimestamps1797900000001 implements MigrationInterface {
  private readonly tables = ['users', 'sessions', 'readings', 'assignments'];

  async up(runner: QueryRunner) {
    for (const table of this.tables) {
      if (!(await runner.hasTable(table))) continue;

      if (!(await runner.hasColumn(table, 'created_at'))) {
        await runner.addColumn(
          table,
          new TableColumn({
            name: 'created_at',
            type: 'timestamptz',
            default: 'now()',
          }),
        );
      }

      if (!(await runner.hasColumn(table, 'updated_at'))) {
        await runner.addColumn(
          table,
          new TableColumn({
            name: 'updated_at',
            type: 'timestamptz',
            default: 'now()',
          }),
        );
      }
    }
  }

  async down(runner: QueryRunner) {
    for (const table of this.tables) {
      if (!(await runner.hasTable(table))) continue;

      if (await runner.hasColumn(table, 'updated_at')) {
        await runner.dropColumn(table, 'updated_at');
      }
      if (await runner.hasColumn(table, 'created_at')) {
        await runner.dropColumn(table, 'created_at');
      }
    }
  }
}
