// Error objects from Google/Drizzle can contain OAuth headers, SQL parameters,
// filenames or MIME mail bodies. Log only short machine codes, never the object.
function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
}
function machineCode(value: unknown): string | undefined {
  const code = typeof value === "number" ? String(value) : value;
  return typeof code === "string" && /^[a-zA-Z0-9_.-]{1,80}$/.test(code) ? code : undefined;
}
const oauthErrorCodes = new Set([
  "invalid_grant",
  "invalid_client",
  "invalid_request",
  "invalid_scope",
  "unauthorized_client",
  "access_denied",
  "unsupported_grant_type",
  "temporarily_unavailable",
]);
export function safeErrorDetails(error: unknown) {
  const details: { stage?: string; code?: string; status?: number; reason?: string } = {};
  let current = record(error);
  for (let depth = 0; current && depth < 6; depth++) {
    details.stage ??= machineCode(current.stage);
    details.code ??= machineCode(current.code) ?? machineCode(record(current.body)?.code);
    if (
      !details.code &&
      ["ConfigurationError", "TypeError", "AbortError", "TimeoutError"].includes(String(current.name))
    )
      details.code = String(current.name);
    const response = record(current.response);
    const status = response?.status ?? current.statusCode ?? current.status ?? current.code;
    if (typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599)
      details.status ??= status;
    const providerError = record(response?.data)?.error;
    if (typeof providerError === "string" && oauthErrorCodes.has(providerError)) {
      details.reason ??= providerError;
      details.stage ??= "google.oauth.token";
    }
    const apiError = record(providerError);
    if (Array.isArray(apiError?.errors)) {
      for (const item of apiError.errors) details.reason ??= machineCode(record(item)?.reason);
    }
    current = record(current.cause ?? current.sourceError);
  }
  return details;
}
export function reportServerError(operation: string, error: unknown) {
  console.error(`[${operation}]`, safeErrorDetails(error));
}
