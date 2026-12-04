export class ApiError extends Error {
  status: 400 | 401 | 403 | 404 | 405 | 413;
  code: string;
  constructor(status: ApiError['status'], code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function invalid(message: string): never { throw new ApiError(400, 'INVALID_INPUT', message); }
