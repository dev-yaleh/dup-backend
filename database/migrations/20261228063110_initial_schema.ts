import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  // 1. Categorias
  await knex.schema.createTable("categories", (table) => {
    table.increments("id").primary();
    table.string("name", 120).notNullable().unique();
    table.string("slug", 140).notNullable().unique();
    table.timestamps(true, true);
  });

  // 2. Produtos
  await knex.schema.createTable("products", (table) => {
    table.increments("id").primary();
    table.string("name", 180).notNullable();
    table.text("description").nullable();
    table.decimal("price", 10, 2).notNullable();
    table.integer("discount_percent").notNullable().defaultTo(0);
    table.integer("stock").notNullable().defaultTo(0);
    table
      .integer("category_id")
      .unsigned()
      .nullable()
      .references("id")
      .inTable("categories")
      .onDelete("SET NULL");
    table.json("colors").notNullable();
    table.json("sizes").notNullable();
    table.json("images").notNullable();
    table.timestamps(true, true);
  });

  // 3. Usuários (USER / ADMIN)
  await knex.schema.createTable("users", (table) => {
    table.increments("id").primary();
    table.string("name", 150).notNullable();
    table.string("email", 180).notNullable().unique();
    table.string("password_hash", 255).nullable();
    table.enum("role", ["USER", "ADMIN"]).notNullable().defaultTo("USER");
    table.boolean("email_verified").notNullable().defaultTo(false);
    table.string("google_id", 180).nullable();
    table.timestamps(true, true);
  });

  // 4. Pedidos
  await knex.schema.createTable("orders", (table) => {
    table.increments("id").primary();
    table
      .integer("user_id")
      .unsigned()
      .notNullable()
      .references("id")
      .inTable("users")
      .onDelete("RESTRICT");
    table.decimal("total", 10, 2).notNullable();
    table
      .enum("status", [
        "AGUARDANDO_PAGAMENTO",
        "PAGO",
        "ENVIADO",
        "ENTREGUE",
        "CANCELADO",
      ])
      .notNullable()
      .defaultTo("AGUARDANDO_PAGAMENTO");
    table.json("shipping_address").nullable();
    table.timestamps(true, true);
  });

  // 5. Itens do Pedido
  await knex.schema.createTable("order_items", (table) => {
    table.increments("id").primary();
    table
      .integer("order_id")
      .unsigned()
      .notNullable()
      .references("id")
      .inTable("orders")
      .onDelete("CASCADE");
    table
      .integer("product_id")
      .unsigned()
      .notNullable()
      .references("id")
      .inTable("products")
      .onDelete("RESTRICT");
    table.integer("quantity").notNullable();
    table.decimal("unit_price", 10, 2).notNullable();
    table.string("color", 60).nullable();
    table.string("size", 20).nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("order_items");
  await knex.schema.dropTableIfExists("orders");
  await knex.schema.dropTableIfExists("users");
  await knex.schema.dropTableIfExists("products");
  await knex.schema.dropTableIfExists("categories");
}