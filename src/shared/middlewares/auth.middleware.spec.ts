import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AUTH_COOKIE_NAME } from "../utils/authCookie";
import { AppError } from "./error.middleware";

export function ensureAuth(req: Request, _res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : undefined;

  const token = cookieToken || bearerToken;

  if (!token) {
    return next(new AppError("Token não fornecido.", 401));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string);
    (req as any).user = decoded;
    return next();
  } catch {
    return next(new AppError("Token inválido ou expirado.", 401));
  }
}