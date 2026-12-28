import express from "express";
import cors from "cors";
import { env } from "./shared/config/env";
import { uploadsDir } from "./shared/config/upload";
import routes from "./routes";
import { errorHandler } from "./shared/middlewares/error.middleware";
import swaggerUi from "swagger-ui-express";
import swaggerDocument from "./shared/docs/swagger.json";
import swaggerDocument from "./shared/docs/swagger.json";


const app = express();

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);
app.use(express.json());
app.use("/uploads", express.static(uploadsDir));

app.use("/api", routes);

app.use(errorHandler);

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.use("/api", routes);

export default app;