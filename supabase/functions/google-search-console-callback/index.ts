import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import {
  GOOGLE_SEARCH_CONSOLE_SCOPE,
  getAppRedirect,
  getGoogleRedirectUri,
  jsonResponse,
  parseStoredTokens,
  sha256Hex,
} from "../_shared/google-search-console.ts";

type GoogleTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
};

export default {
  fetch: withSupabase({ auth: "none" }, async (req, ctx) => {
    if (req.method !== "GET") {
      return jsonResponse({ success: false, error: "Method not allowed." }, 405);
    }

    const url = new URL(req.url);
    const state = url.searchParams.get("state") ?? "";
    const code = url.searchParams.get("code") ?? "";
    const googleError = url.searchParams.get("error");

    if (!state || state.length > 256) {
      return jsonResponse({ success: false, error: "Invalid authorization response." }, 400);
    }

    try {
      const stateHash = await sha256Hex(state);
      const { data: consumed, error: consumeError } = await ctx.supabaseAdmin.rpc(
        "google_search_console_consume_oauth_state",
        { p_state_hash: stateHash },
      );

      const stateRecord = Array.isArray(consumed) ? consumed[0] : null;
      const userId = stateRecord?.initiating_user_id;

      if (consumeError || typeof userId !== "string") {
        return Response.redirect(getAppRedirect("invalid_state"), 303);
      }

      if (googleError || !code || code.length > 2048) {
        return Response.redirect(getAppRedirect("cancelled"), 303);
      }

      const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
      const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
      if (!clientId || !clientSecret) {
        return Response.redirect(getAppRedirect("not_configured"), 303);
      }

      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: getGoogleRedirectUri(),
          grant_type: "authorization_code",
        }),
      });

      if (!tokenResponse.ok) {
        return Response.redirect(getAppRedirect("token_exchange_failed"), 303);
      }

      const tokens = await tokenResponse.json() as GoogleTokenResponse;
      const grantedScopes = (tokens.scope ?? "").split(" ").filter(Boolean);
      if (
        !tokens.access_token ||
        !grantedScopes.includes(GOOGLE_SEARCH_CONSOLE_SCOPE)
      ) {
        return Response.redirect(getAppRedirect("scope_not_granted"), 303);
      }

      let refreshToken = tokens.refresh_token;
      if (!refreshToken) {
        const { data: oldPayload } = await ctx.supabaseAdmin.rpc(
          "google_search_console_get_credentials",
          { p_user_id: userId },
        );
        const oldTokens = parseStoredTokens(oldPayload);
        if (typeof oldTokens?.refresh_token === "string") {
          refreshToken = oldTokens.refresh_token;
        }
      }

      if (!refreshToken) {
        return Response.redirect(getAppRedirect("refresh_token_missing"), 303);
      }

      const propertiesResponse = await fetch(
        "https://www.googleapis.com/webmasters/v3/sites",
        { headers: { Authorization: `Bearer ${tokens.access_token}` } },
      );

      if (!propertiesResponse.ok) {
        return Response.redirect(getAppRedirect("property_fetch_failed"), 303);
      }

      const propertyPayload = await propertiesResponse.json() as {
        siteEntry?: Array<{ siteUrl?: string; permissionLevel?: string }>;
      };
      const properties = (propertyPayload.siteEntry ?? [])
        .filter((item) =>
          typeof item.siteUrl === "string" &&
          typeof item.permissionLevel === "string"
        )
        .map((item) => ({
          siteUrl: item.siteUrl,
          permissionLevel: item.permissionLevel,
        }));

      const expiresIn = Number.isFinite(tokens.expires_in)
        ? Number(tokens.expires_in)
        : 3600;
      const tokenPayload = {
        access_token: tokens.access_token,
        refresh_token: refreshToken,
        token_type: tokens.token_type ?? "Bearer",
        scope: grantedScopes,
        expires_in: expiresIn,
        expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
      };

      const { error: storeError } = await ctx.supabaseAdmin.rpc(
        "google_search_console_store_credentials",
        {
          p_user_id: userId,
          p_token_payload: tokenPayload,
          p_granted_scopes: grantedScopes,
          p_properties: properties,
        },
      );

      if (storeError) {
        return Response.redirect(getAppRedirect("secure_storage_failed"), 303);
      }

      return Response.redirect(getAppRedirect("connected"), 303);
    } catch {
      // Never log OAuth codes, tokens, client secrets or provider response bodies.
      try {
        return Response.redirect(getAppRedirect("connection_failed"), 303);
      } catch {
        return jsonResponse({
          success: false,
          error: "Google Search Console connection could not be completed.",
        }, 500);
      }
    }
  }),
};
