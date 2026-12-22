import type { QueryRunner, MigrationInterface } from "typeorm";
import { Table, TableColumn, TableCheck } from "typeorm";
// Fixed snapshot. Older Sweety installations already have some or all tables.
export class Initial1797900000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    const id = {
      name: "id",
      type: "integer",
      isPrimary: true,
      isGenerated: true,
      generationStrategy: "increment" as const,
    };
    const text = (name: string) => ({ name, type: "text" });
    const role = { ...text("role"), default: "'patient'" };
    const userKey = (name: string) => ({
      columnNames: [name],
      referencedTableName: "users",
      referencedColumnNames: ["id"],
      onDelete: "CASCADE",
    });
    const roleCheck = { expression: "role IN ('patient','doctor')" };
    await runner.createTable(
      new Table({
        name: "users",
        columns: [
          id,
          text("name"),
          { ...text("email"), isUnique: true },
          text("password_hash"),
          role,
        ],
        checks: [roleCheck],
      }),
      true,
    );
    if (!(await runner.hasColumn("users", "role"))) {
      await runner.addColumn("users", new TableColumn(role));
      await runner.createCheckConstraint("users", new TableCheck(roleCheck));
    }
    const owner = { name: "user_id", type: "integer" };
    await runner.createTable(
      new Table({
        name: "sessions",
        columns: [
          { ...text("token_hash"), isPrimary: true },
          owner,
          {
            name: "expires",
            type: "timestamptz",
            default: "now() + interval '7 days'",
          },
        ],
        foreignKeys: [userKey("user_id")],
      }),
      true,
    );
    await runner.createTable(
      new Table({
        name: "readings",
        columns: [
          id,
          owner,
          { name: "day", type: "date" },
          { name: "slot", type: "smallint" },
          { name: "value", type: "integer" },
        ],
        foreignKeys: [userKey("user_id")],
        uniques: [{ columnNames: ["user_id", "day", "slot"] }],
        checks: [
          { expression: "slot BETWEEN 0 AND 3" },
          { expression: "value BETWEEN 40 AND 600" },
        ],
      }),
      true,
    );
    const keys = ["doctor_id", "patient_id"];
    await runner.createTable(
      new Table({
        name: "assignments",
        columns: keys.map((name: string) => ({
          name,
          type: "integer",
          isPrimary: true,
        })),
        foreignKeys: keys.map(userKey),
      }),
      true,
    );
  }
  async down() {
    throw Error(
      "The baseline may include existing patient data. Restore a backup to roll back.",
    );
  }
}
