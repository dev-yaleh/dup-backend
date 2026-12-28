import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  const hasColumn = await knex.schema.hasColumn("products", "deleted_at");
  if (!hasColumn) {
    await knex.schema.alterTable("products", (table) => {
      table.timestamp("deleted_at").nullable().defaultTo(null);
      table.index(["deleted_at"], "idx_products_deleted_at");
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasColumn = await knex.schema.hasColumn("products", "deleted_at");
  if (hasColumn) {
    await knex.schema.alterTable("products", (table) => {
      table.dropIndex(["deleted_at"], "idx_products_deleted_at");
      table.dropColumn("deleted_at");
    });
  }
}