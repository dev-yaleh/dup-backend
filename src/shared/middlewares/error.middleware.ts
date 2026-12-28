import { Request, Response, NextFunction } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { logger } from "../config/logger";

export class AppError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function errorMiddleware(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  // 1. Erros controlados da aplicação (inclui MIME inválido do fileFilter se usar AppError)
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      requestId: req.id,
    });
  }

  // 2. Erros nativos do Multer (tamanho, quantidade ou campo inesperado)
  if (err instanceof multer.MulterError) {
    switch (err.code) {
      case "LIMIT_FILE_SIZE":
        return res.status(413).json({
          error: "Arquivo muito grande. O limite máximo é de 5MB por foto.",
          code: err.code,
          requestId: req.id,
        });

      case "LIMIT_FILE_COUNT":
      case "LIMIT_UNEXPECTED_FILE":
        return res.status(400).json({
          error: "Limite de arquivos excedido. Envie no máximo 10 fotos no campo 'images'.",
          code: err.code,
          requestId: req.id,
        });

      default:
        return res.status(400).json({
          error: `Erro no upload de arquivo: ${err.message}`,
          code: err.code,
          requestId: req.id,
        });
    }
  }

  // 3. Erros de validação do Zod
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Dados inválidos.",
      issues: err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
      requestId: req.id,
    });
  }

  // 4. Fallback para erros realmente inesperados (log estruturado com req.id)
  logger.error(
    {
      err,
      requestId: req.id,
      method: req.method,
      url: req.originalUrl,
    },
    "Erro interno não tratado"
  );

  return res.status(500).json({
    error: "Erro interno do servidor.",
    requestId: req.id,
  });
}