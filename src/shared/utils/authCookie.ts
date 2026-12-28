import { Response } from "express";

export const AUTH_COOKIE_NAME = "dup_token";

export function setAuthCookie(res: Response, token: string) {
  const isProduction = process.env.NODE_ENV === "production";

  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true, // Impede acesso via JavaScript (proteção XSS)
    secure: isProduction, // Apenas HTTPS em produção
    sameSite: "strict", // Proteção contra CSRF
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
    path: "/",
  });
}

export function clearAuthCookie(res: Response) {
  const isProduction = process.env.NODE_ENV === "production";

  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/",
  });
}