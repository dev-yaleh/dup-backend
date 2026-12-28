import "dotenv/config";
import  app  from "./app";
import { logger } from "./shared/config/logger";

const PORT = Number(process.env.PORT) || 3333;

app.listen(PORT, () => {
  logger.info(
    { port: PORT, env: process.env.NODE_ENV || "development" },
    "D'Up Backend rodando"
  );
});