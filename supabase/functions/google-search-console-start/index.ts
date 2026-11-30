import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import {
  GOOGLE_SEARCH_CONSOLE_SCOPE,
  jsonResponse,
  randomState,
  sha256Hex,
  getGoogleRedirectUri,
} from "../_shared/google-search-console.ts";

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") {
      return jsonResponse({ success: false, error: "Method not allowed." }, 405);
    }

    const userId = ctx.userClaims?.sub;
    const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
    if (!userId || !clientId) {
      return jsonResponse({
        success: false,
        error: "Google Search Console connection is not configured.",
      }, 503);
    }

    try {
      const state = randomState();
      const stateHash = await sha256Hex(state);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

      const { error } = await ctx.supabaseAdmin.rpc(
        "google_search_console_create_oauth_state",
        {
          p_user_id: userId,
          p_state_hash: stateHash,
          p_expires_at: expiresAt,
        },
      );

      if (error) {
        return jsonResponse({
          success: false,
          error: "Unable to start Google authorization. Please try again.",
        }, 500);
      }

      const authorization = new URL(
        "https://accounts.google.com/o/oauth2/v2/auth",
      );
      authorization.searchParams.set("client_id", clientId);
      authorization.searchParams.set("redirect_uri", getGoogleRedirectUri());
      authorization.searchParams.set("response_type", "code");
      authorization.searchParams.set("scope", GOOGLE_SEARCH_CONSOLE_SCOPE);
      authorization.searchParams.set("access_type", "offline");
      authorization.searchParams.set("prompt", "consent");
      authorization.searchParams.set("include_granted_scopes", "true");
      authorization.searchParams.set("state", state);

      return jsonResponse({
        success: true,
        authorization_url: authorization.toString(),
      });
    } catch {
      return jsonResponse({
        success: false,
        error: "Unable to start Google authorization. Please try again.",
      }, 500);
    }
  }),
};
