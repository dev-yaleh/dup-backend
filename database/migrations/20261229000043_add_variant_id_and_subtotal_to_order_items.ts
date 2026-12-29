import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  const hasVariantId = await knex.schema.hasColumn("order_items", "variant_id");
  const hasSubtotal = await knex.schema.hasColumn("order_items", "subtotal");

  await knex.schema.alterTable("order_items", (table) => {
    if (!hasVariantId) {
      table
        .integer("variant_id")
        .unsigned()
        .nullable()
        .references("id")
        .inTable("product_variants")
        .onDelete("SET NULL");
    }
    if (!hasSubtotal) {
      table.decimal("subtotal", 10, 2).notNullable().defaultTo(0);
    }
  });
}

export async function down(knex: Knex): Promise<void> {
  const hasVariantId = await knex.schema.hasColumn("order_items", "variant_id");
  const hasSubtotal = await knex.schema.hasColumn("order_items", "subtotal");

  await knex.schema.alterTable("order_items", (table) => {
    if (hasVariantId) {
      table.dropForeign(["variant_id"]);
      table.dropColumn("variant_id");
    }
    if (hasSubtotal) {
      table.dropColumn("subtotal");
    }
  });
}