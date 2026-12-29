import { Request, Response, NextFunction } from "express";
import { AuthService } from "./auth.service";
import { registerSchema, loginSchema } from "./auth.schema";
import { setAuthCookie, clearAuthCookie } from "../../shared/utils/authCookie";

const authService = new AuthService();

export class AuthController {
  // Nova rota de registro:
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

  // Nova rota de confirmação de e-mail:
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

  // Nova rota de login para users:
  async loginUser(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const result = await authService.login(email, password, "USER");

      setAuthCookie(res, result.token);
      return res.json({
        message: "Login realizado com sucesso!",
        user: result.user,
      });
    } catch (err) {
      return next(err);
    }
  }

  // Nova rota de login com Google (Gmail) para clientes:
  async loginGoogle(req: Request, res: Response, next: NextFunction) {
    try {
      const { idToken } = req.body;
      if (!idToken || typeof idToken !== "string") {
        return res.status(400).json({ error: "Token do Google não fornecido." });
      }

      const result = await authService.loginWithGoogle(idToken);

      setAuthCookie(res, result.token);
      return res.json({
        message: "Login com Google realizado com sucesso!",
        user: result.user,
      });
    } catch (err) {
      return next(err);
    }
  }

  // Nova rota de login para administradores:
  async loginAdmin(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const result = await authService.login(email, password, "ADMIN");

      setAuthCookie(res, result.token);
      return res.json({
        message: "Login administrativo realizado com sucesso!",
        user: result.user,
      });
    } catch (err) {
      return next(err);
    }
  }

  // Nova rota de logout:
  async logout(_req: Request, res: Response) {
    clearAuthCookie(res);
    return res.status(200).json({ message: "Sessão encerrada com sucesso." });
  }
}