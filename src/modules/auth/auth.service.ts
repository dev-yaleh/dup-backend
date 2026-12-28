import bcrypt from "bcrypt";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import mysql from "mysql2/promise";
import { pool } from "../../shared/config/database";
import { env } from "../../shared/config/env";
import { AppError } from "../../shared/middlewares/error.middleware";
import { UserRole } from "../../shared/middlewares/auth.middleware";

export class AuthService {
  async register(name: string, email: string, password: string) {
    const passwordHash = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(32).toString("hex");

    try {
      const [result] = await pool.query<mysql.ResultSetHeader>(
        `INSERT INTO users (name, email, password_hash, role, email_verified, verification_token)
         VALUES (?, ?, ?, 'USER', FALSE, ?)`,
        [name, email, passwordHash, verificationToken]
      );

      const confirmUrl = `${env.FRONTEND_URL}/confirm-email?token=${verificationToken}`;
      return { userId: result.insertId, confirmUrl };
    } catch (err: any) {
      if (err?.code === "ER_DUP_ENTRY") {
        throw new AppError("E-mail já cadastrado.", 409);
      }
      throw err;
    }
  }

  async confirmEmail(token: string) {
    const [result] = await pool.query<mysql.ResultSetHeader>(
      `UPDATE users SET email_verified = TRUE, verification_token = NULL WHERE verification_token = ?`,
      [token]
    );
    if (result.affectedRows === 0) {
      throw new AppError("Token expirado ou não encontrado.", 404);
    }
  }

  async login(email: string, password: string, expectedRole: UserRole) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, name, email, password_hash, role FROM users WHERE email = ? AND role = ?`,
      [email, expectedRole]
    );

    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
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
}