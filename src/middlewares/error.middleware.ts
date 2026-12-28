import { Request, Response, NextFunction } from "express";
import multer from "multer";
import { ZodError } from "zod";

export class AppError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Dados de entrada inválidos.",
      details: err.flatten().fieldErrors,
    });
  }

  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: `Erro no upload: ${err.message}` });
  }

  console.error(err);
  return res.status(500).json({ error: err.message || "Erro interno do servidor." });
}