import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { jsonResponse } from "../_shared/google-search-console.ts";

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") {
      return jsonResponse({ success: false, error: "Method not allowed." }, 405);
    }

    const userId = ctx.userClaims?.sub;
    if (!userId) {
      return jsonResponse({ success: false, error: "Sign in required." }, 401);
    }

    const { data, error } = await ctx.supabaseAdmin
      .from("google_search_console_connections")
      .select("properties, status, connected_at")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      return jsonResponse({
        success: false,
        error: "Unable to load Google Search Console connection.",
      }, 500);
    }

    if (!data) {
      return jsonResponse({
        success: true,
        connected: false,
        properties: [],
      });
    }

    return jsonResponse({
      success: true,
      connected: data.status === "connected",
      properties: Array.isArray(data.properties) ? data.properties : [],
      connected_at: data.connected_at,
    });
  }),
};
