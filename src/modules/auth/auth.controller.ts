import { Request, Response, NextFunction } from "express";
import { AuthService } from "./auth.service";
import { registerSchema, loginSchema } from "./auth.schema";

const authService = new AuthService();

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, email, password } = registerSchema.parse(req.body);
      const data = await authService.register(name, email, password);
      return res.status(201).json({
        message: "Conta criada! Verifique seu e-mail para ativar.",
        userId: data.userId,
        confirmUrlPreview: data.confirmUrl,
      });
    } catch (err) {
      return next(err);
    }
  }

  async confirmEmail(req: Request, res: Response, next: NextFunction) {
    try {
      const { token } = req.query;
      if (!token || typeof token !== "string") {
        return res.status(400).json({ error: "Token inválido." });
      }
      await authService.confirmEmail(token);
      return res.json({ message: "E-mail confirmado com sucesso!" });
    } catch (err) {
      return next(err);
    }
  }

  async loginUser(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const result = await authService.login(email, password, "USER");
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  }

  async loginAdmin(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const result = await authService.login(email, password, "ADMIN");
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  }
}