import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AUTH_COOKIE_NAME } from "../utils/authCookie";

export type UserRole = "ADMIN" | "USER";

export interface AuthPayload {
  id: number;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function ensureAuth(req: Request, res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : undefined;

  const token =
    cookieToken ||
    (bearerToken && bearerToken !== "undefined" && bearerToken !== "null"
      ? bearerToken
      : undefined);

  if (!token) {
    return res.status(401).json({ error: "Token não fornecido." });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as unknown as AuthPayload;
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: "Token inválido ou expirado." });
  }
}

export function ensureAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== "ADMIN") {
    return res
      .status(403)
      .json({ error: "Acesso negado. Exclusivo para administradores." });
  }
  return next();
}

export function ensureUser(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== "USER") {
    return res
      .status(403)
      .json({ error: "Acesso negado. Exclusivo para clientes." });
  }
  return next();
}