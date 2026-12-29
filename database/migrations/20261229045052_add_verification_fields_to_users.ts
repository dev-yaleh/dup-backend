import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  const hasEmailVerified = await knex.schema.hasColumn("users", "email_verified");
  const hasVerificationToken = await knex.schema.hasColumn("users", "verification_token");

  await knex.schema.alterTable("users", (table) => {
    if (!hasEmailVerified) {
      table.boolean("email_verified").notNullable().defaultTo(false);
    }
    if (!hasVerificationToken) {
      table.string("verification_token", 255).nullable();
    }
  });
}

export async function down(knex: Knex): Promise<void> {
  const hasEmailVerified = await knex.schema.hasColumn("users", "email_verified");
  const hasVerificationToken = await knex.schema.hasColumn("users", "verification_token");

  await knex.schema.alterTable("users", (table) => {
    if (hasEmailVerified) table.dropColumn("email_verified");
    if (hasVerificationToken) table.dropColumn("verification_token");
  });
}