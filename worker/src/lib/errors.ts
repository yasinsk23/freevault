/** API error type and small helpers mirroring FastAPI's JSON error format. */

export class ApiError extends Error {
  status: number;
  headers: Record<string, string>;
  payload: Record<string, unknown>;

  constructor(
    status: number,
    detail: unknown,
    headers: Record<string, string> = {},
    payload: Record<string, unknown> = {},
  ) {
    super(typeof detail === "string" ? detail : JSON.stringify(detail));
    this.name = "ApiError";
    this.status = status;
    this.headers = headers;
    this.payload = payload;
  }
}

export function jsonResponse(
  data: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  const response = new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
  return response;
}

export function errorResponse(error: ApiError): Response {
  return jsonResponse({ detail: error.message, ...error.payload }, error.status, error.headers);
}
