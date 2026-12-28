import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  // Se estiver criando do zero, cria product_variants com hasTable
  const hasVariants = await knex.schema.hasTable("product_variants");
  if (!hasVariants) {
    await knex.schema.createTable("product_variants", (table) => {
      table.increments("id").primary();
      table.integer("product_id").unsigned().notNullable();
      table.string("sku", 80).notNullable().unique();
      table.string("color", 50).notNullable();
      table.string("size", 20).notNullable();
      table.integer("stock").notNullable().defaultTo(0);
      table.timestamps(true, true);
    });
  }

  // Garante a coluna variant_id em order_items de forma segura e idempotente
  const hasVariantId = await knex.schema.hasColumn("order_items", "variant_id");
  if (!hasVariantId) {
    await knex.schema.alterTable("order_items", (table) => {
      table.integer("variant_id").unsigned().nullable().after("product_id");
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasVariantId = await knex.schema.hasColumn("order_items", "variant_id");
  if (hasVariantId) {
    await knex.schema.alterTable("order_items", (table) => {
      table.dropColumn("variant_id");
    });
  }
}