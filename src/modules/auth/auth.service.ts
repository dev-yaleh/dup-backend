import bcrypt from "bcrypt";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { pool } from "../../shared/config/database";
import { env } from "../../shared/config/env";
import { AppError } from "../../shared/middlewares/error.middleware";
import type { UserRole } from "../../shared/middlewares/auth.middleware";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

export class AuthService {
  async register(name: string, email: string, password: string) {
    const passwordHash = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(32).toString("hex");

    try {
      const { rows } = await pool.query(
        `INSERT INTO users (name, email, password_hash, role, email_verified, verification_token)
         VALUES ($1, $2, $3, 'USER', FALSE, $4)
         RETURNING id`,
        [name, email, passwordHash, verificationToken]
      );

      const confirmUrl = `${env.FRONTEND_URL}/confirm-email?token=${verificationToken}`;
      return { userId: rows[0].id, confirmUrl };
    } catch (err: any) {
      // No PostgreSQL, erro de chave única (e-mail duplicado) é o código "23505"
      if (err?.code === "23505") {
        throw new AppError("E-mail já cadastrado.", 409);
      }
      throw err;
    }
  }

  async confirmEmail(token: string) {
    const { rowCount } = await pool.query(
      `UPDATE users SET email_verified = TRUE, verification_token = NULL WHERE verification_token = $1`,
      [token]
    );
    if (rowCount === 0) {
      throw new AppError("Token expirado ou não encontrado.", 404);
    }
  }

  async login(email: string, password: string, expectedRole: UserRole) {
    const { rows } = await pool.query(
      `SELECT id, name, email, password_hash, role FROM users WHERE email = $1 AND role = $2`,
      [email, expectedRole]
    );

    const user = rows[0];
    if (!user || !user.password_hash || !(await bcrypt.compare(password, user.password_hash))) {
      throw new AppError(
        expectedRole === "ADMIN"
          ? "Credenciais administrativas inválidas."
          : "Credenciais inválidas.",
        401
      );
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: expectedRole },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions
    );

    return {
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }

  async loginWithGoogle(idToken: string) {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      throw new AppError("Token do Google inválido.", 401);
    }

    const { email, name, sub: googleId } = payload;

    const { rows } = await pool.query(
      `SELECT id, name, email, role FROM users WHERE email = $1 AND role = 'USER'`,
      [email]
    );

    let user = rows[0];

    if (!user) {
      const inserted = await pool.query(
        `INSERT INTO users (name, email, google_id, role, email_verified)
         VALUES ($1, $2, $3, 'USER', TRUE)
         RETURNING id, name, email, role`,
        [name || email.split("@")[0], email, googleId]
      );
      user = inserted.rows[0];
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: "USER" },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions
    );

    return {
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }
}