import express from "express";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { env } from "./shared/config/env";
import { uploadsDir } from "./shared/config/upload";
import routes from "./routes";
import { errorMiddleware } from "./shared/middlewares/error.middleware";
import { apiLimiter, authLimiter } from "./shared/middlewares/rateLimiter";
import swaggerDocument from "./shared/docs/swagger.json";
import { httpLogger } from "./shared/middlewares/httpLogger.middleware";

const app = express();

// 1. Cabeçalhos de segurança HTTP (permite carregar imagens de /uploads no frontend)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// 2. CORS restrito ao domínio do frontend
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);

app.use(express.json());

// 3. Rate limiting (proteção contra brute force e abuso)
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/admin/login", authLimiter);
app.use("/api", apiLimiter);

// 4. Arquivos estáticos (fotos dos produtos)
app.use("/uploads", express.static(uploadsDir));

// 5. Documentação Swagger
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// 6. Rotas da API
app.use("/api", routes);

// 7. Tratamento global de erros
app.use(errorMiddleware);

//8. Configuração de cache para arquivos estáticos (fotos dos produtos)
app.use(
  "/uploads",
  express.static(uploadsDir, {
    maxAge: "30d",
    immutable: true,
  })
);

// 9. Logger HTTP
app.use(httpLogger);

export default app;