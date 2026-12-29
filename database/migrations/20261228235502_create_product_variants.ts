import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  const exists = await knex.schema.hasTable("product_variants");
  if (!exists) {
    await knex.schema.createTable("product_variants", (table) => {
      table.increments("id").primary();
      table
        .integer("product_id")
        .unsigned()
        .notNullable()
        .references("id")
        .inTable("products")
        .onDelete("CASCADE");
      table.string("sku", 64).notNullable().unique();
      table.string("color", 50).notNullable();
      table.string("size", 20).notNullable();
      table.integer("stock").notNullable().defaultTo(0);
      table.timestamp("created_at").defaultTo(knex.fn.now());
      table.timestamp("updated_at").defaultTo(knex.fn.now());
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("product_variants");
}