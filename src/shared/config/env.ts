import "dotenv/config";
import { z } from "zod";
import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3333),
  FRONTEND_URL: z.string().url().default("http://localhost:5173"),

  DB_HOST: z.string().min(1, "DB_HOST é obrigatório"),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().min(1, "DB_USER é obrigatório"),
  DB_PASSWORD: z.string().min(1, "DB_PASSWORD é obrigatório"),
  DB_NAME: z.string().min(1, "DB_NAME é obrigatório"),

  JWT_SECRET: z
    .string()
    .min(16, "JWT_SECRET deve ter pelo menos 16 caracteres"),
  JWT_EXPIRES_IN: z.string().default("1d"),

  ADMIN_NAME: z.string().default("Admin D'Up"),
  ADMIN_EMAIL: z.string().email().default("admin@dup.com"),
  ADMIN_PASSWORD: z
    .string()
    .min(8, "ADMIN_PASSWORD deve ter pelo menos 8 caracteres")
    .default("Dup1302@dmin"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Variáveis de ambiente inválidas no .env:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;