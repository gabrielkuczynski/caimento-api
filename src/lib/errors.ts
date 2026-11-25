export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly detalhes?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string, detalhes?: unknown) => new AppError(400, msg, detalhes);
export const unauthorized = (msg = "Não autenticado.") => new AppError(401, msg);
export const forbidden = (msg = "Acesso negado.") => new AppError(403, msg);
export const notFound = (msg = "Não encontrado.") => new AppError(404, msg);
export const conflict = (msg: string) => new AppError(409, msg);
