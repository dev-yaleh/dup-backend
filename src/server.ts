import "./shared/config/env";

import dotenv from "dotenv";
dotenv.config();

import app  from "./app";
import { logger } from "./shared/config/logger";
import { pool } from "./shared/config/database";
import { startPixExpirationJob } from "./shared/jobs/pixExpiration.job";

const PORT = Number(process.env.PORT || 3333);

const server = app.listen(PORT, () => {
  logger.info(
    { port: PORT, env: process.env.NODE_ENV || "development" },
    "D'Up Backend rodando"
  );

  // Inicia o job em background que cancela Pix expirados e devolve o estoque
  startPixExpirationJob();
});

// Desligamento gracioso (importante para Docker / produção)
async function shutdown(signal: string) {
  logger.info({ signal }, "Encerrando servidor D'Up Backend...");

  server.close(async () => {
    try {
      await pool.end();
      logger.info("Conexão com o MySQL encerrada.");
      process.exit(0);
    } catch (err) {
      logger.error({ err }, "Erro ao encerrar conexão com o MySQL.");
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));