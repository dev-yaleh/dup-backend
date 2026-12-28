import { rateLimit } from "express-rate-limit";

// Limite geral para toda a API (100 requisições por IP a cada 15 min)
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Muitas requisições. Tente novamente em alguns minutos." },
});

// Limite mais rígido para rotas de autenticação (10 tentativas por IP a cada 15 min)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Muitas tentativas de login. Aguarde 15 minutos e tente novamente.",
  },
});