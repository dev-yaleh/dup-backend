import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("orders", (table) => {
    table.string("payment_id", 100).nullable().index("idx_orders_payment_id");
    table.string("payment_method", 30).nullable().defaultTo("PIX");
    table.text("pix_qr_code").nullable();
    table.text("pix_qr_code_base64").nullable();
    table.timestamp("pix_expires_at").nullable().index("idx_orders_pix_expires_at");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("orders", (table) => {
    table.dropIndex(["payment_id"], "idx_orders_payment_id");
    table.dropIndex(["pix_expires_at"], "idx_orders_pix_expires_at");
    table.dropColumn("payment_id");
    table.dropColumn("payment_method");
    table.dropColumn("pix_qr_code");
    table.dropColumn("pix_qr_code_base64");
    table.dropColumn("pix_expires_at");
  });
}