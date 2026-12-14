export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** True when the request never reached a server (offline, DNS, CORS, abort). */
export function isNetworkError(err: unknown): boolean {
  return err instanceof ApiError && err.code === "network_error";
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}
