import { Request, Response, NextFunction } from "express";
import { ensureAdmin } from "./auth.middleware";

describe("ensureAdmin middleware", () => {
  it("deve bloquear usuário comum (USER) com 403 Forbidden", () => {
    const req = { user: { id: "1", role: "USER" } } as unknown as Request;
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response;
    const next = jest.fn() as NextFunction;

    ensureAdmin(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("deve permitir acesso para ADMIN chamando next()", () => {
    const req = { user: { id: "1", role: "ADMIN" } } as unknown as Request;
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response;
    const next = jest.fn() as NextFunction;

    ensureAdmin(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });
});