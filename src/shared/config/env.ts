import dotenv from "dotenv";

dotenv.config();

export const env = {
  PORT: Number(process.env.PORT || 3333),
  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:5173",
  JWT_SECRET: process.env.JWT_SECRET || "dev_secret_change_in_production",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "1d",
  DB: {
    HOST: process.env.DB_HOST || "localhost",
    PORT: Number(process.env.DB_PORT || 3306),
    USER: process.env.DB_USER || "dup_user",
    PASSWORD: process.env.DB_PASSWORD || "dup_password",
    NAME: process.env.DB_NAME || "dup_ecommerce",
  },
};