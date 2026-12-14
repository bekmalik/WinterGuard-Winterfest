export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

export function databaseError(error: { code?: string } | null) {
  if (!error) return;
  if (error.code === "42501") throw new ApiError(403, "forbidden", "This action is restricted.");
  if (error.code === "WG404") throw new ApiError(404, "not_found", "Incident or resource unavailable.");
  if (error.code === "WG409" || error.code === "23505") throw new ApiError(409, "conflict", "The request conflicts with the current record. Refresh before retrying.");
  throw new ApiError(503, "database_unavailable", "The database is unavailable. Retry with the same request identifier.");
}
