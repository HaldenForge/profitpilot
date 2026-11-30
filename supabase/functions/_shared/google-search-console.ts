export const GOOGLE_SEARCH_CONSOLE_SCOPE =
  "https://www.googleapis.com/auth/webmasters.readonly";

export function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function randomState(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function getGoogleRedirectUri(): string {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  if (!supabaseUrl) throw new Error("Supabase URL is not configured.");
  return new URL(
    "/functions/v1/google-search-console-callback",
    supabaseUrl,
  ).toString();
}

export function getAppRedirect(status: string): URL {
  const appUrl = Deno.env.get("PROFITPILOT_APP_URL");
  if (!appUrl) throw new Error("ProfitPilot app URL is not configured.");

  const target = new URL(appUrl);
  if (
    target.protocol !== "https:" &&
    target.hostname !== "localhost" &&
    target.hostname !== "127.0.0.1"
  ) {
    throw new Error("ProfitPilot app URL must use HTTPS.");
  }

  target.pathname = "/";
  target.search = "";
  target.hash = "";
  target.searchParams.set("gsc", status);
  return target;
}

export function parseStoredTokens(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}
