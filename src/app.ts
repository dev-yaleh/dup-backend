import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import { env } from "./shared/config/env";
import { uploadsDir } from "./shared/config/upload";
import routes from "./routes";
import { errorMiddleware } from "./shared/middlewares/error.middleware";
import { apiLimiter, authLimiter } from "./shared/middlewares/rateLimiter";
import { httpLogger } from "./shared/middlewares/httpLogger.middleware";
import swaggerDocument from "./shared/docs/swagger.json";

const app = express();

// 1. Cabeçalhos de segurança HTTP (permite carregar imagens de /uploads no frontend)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// 2. CORS restrito ao domínio do frontend (credentials: true necessário para cookies)
app.use(
  cors({
    origin: env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);

// 3. Body parser, Cookies e Logger HTTP (precisam vir ANTES das rotas)
app.use(express.json());
app.use(cookieParser());
app.use(httpLogger);

// 4. Rate limiting (proteção contra brute force e abuso)
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/admin/login", authLimiter);
app.use("/api", apiLimiter);

// 5. Arquivos estáticos (fotos dos produtos) com cache HTTP
app.use(
  "/uploads",
  express.static(uploadsDir, {
    maxAge: "30d",
    immutable: true,
  })
);

// 6. Documentação Swagger + Redirecionamento da raiz "/" para "/api/docs"
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get("/", (_req, res) => {
  return res.redirect("/api/docs");
});

// 7. Rotas da API
app.use("/api", routes);

// 8. Tratamento global de erros (deve ser sempre o ÚLTIMO middleware)
app.use(errorMiddleware);

export default app;