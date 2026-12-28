import bcrypt from "bcrypt";
import { pool } from "../config/database";
import { env } from "../config/env";

async function seed() {
  console.log("🌱 Iniciando seed do banco D'Up...");

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);

  await pool.execute(
    `
    INSERT INTO users (name, email, password_hash, role, email_verified)
    VALUES (?, ?, ?, 'ADMIN', TRUE)
    ON DUPLICATE KEY UPDATE
      name = VALUES(name),
      password_hash = VALUES(password_hash),
      role = 'ADMIN',
      email_verified = TRUE
    `,
    [env.ADMIN_NAME, env.ADMIN_EMAIL, passwordHash]
  );

  console.log(`✅ ADMIN garantido no banco: ${env.ADMIN_EMAIL}`);
}

seed()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error("❌ Erro ao executar seed:", error);
    await pool.end();
    process.exit(1);
  });