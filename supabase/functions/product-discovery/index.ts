import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const SUPPORTED_MARKETPLACES = [
  "Amazon",
  "eBay",
  "Etsy",
  "Shopify",
  "Google Search",
  "Google Shopping",
  "Walmart",
  "USDA FoodData Central (US food products)",
];

const SUPPORTED_COUNTRIES = ["GB", "US", "DE", "FR", "IT", "ES", "CA", "AU", "IN"];
const USDA_SOURCE = "USDA FoodData Central (CC0 1.0)";

function jsonError(message: string, status: number) {
  return Response.json({ success: false, error: message }, { status });
}

async function searchUsdaFoods(keyword: string, limit: number) {
  const apiKey = Deno.env.get("USDA_FDC_API_KEY");
  if (!apiKey) {
    return {
      success: true,
      marketplace: "USDA FoodData Central (US food products)",
      targetCountry: "US",
      keyword,
      limit,
      provider_connected: false,
      data_status: "unavailable",
      results: [],
      message: "USDA FoodData Central is not configured yet. Add a free USDA FoodData Central API key as the Supabase secret USDA_FDC_API_KEY. No key is exposed to the browser.",
    };
  }

  const response = await fetch(
    `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: keyword,
        dataType: ["Branded"],
        pageSize: limit,
        pageNumber: 1,
      }),
      signal: AbortSignal.timeout(12000),
    },
  );

  if (response.status === 429) {
    throw new Error("USDA FoodData Central rate limit reached. Please wait before searching again.");
  }
  if (!response.ok) {
    throw new Error(`USDA FoodData Central returned HTTP ${response.status}. Please try again later.`);
  }

  const payload = await response.json();
  const foods = Array.isArray(payload.foods) ? payload.foods : [];
  const results = foods
    .filter((food: Record<string, unknown>) =>
      typeof food.fdcId === "number" &&
      typeof food.description === "string" &&
      food.description.trim().length > 0
    )
    .map((food: Record<string, unknown>) => {
      const brand = typeof food.brandName === "string" ? food.brandName : null;
      const brandOwner = typeof food.brandOwner === "string" ? food.brandOwner : null;
      const gtin = typeof food.gtinUpc === "string" ? food.gtinUpc : null;
      return {
        id: String(food.fdcId),
        title: String(food.description),
        subtitle: [brand, gtin ? `GTIN/UPC: ${gtin}` : null].filter(Boolean).join(" · ") || null,
        seller_name: brandOwner,
        product_url: `https://fdc.nal.usda.gov/food/${food.fdcId}`,
        marketplace: "USDA Branded Foods",
        data_status: "public_source",
        data_source: USDA_SOURCE,
        price: null,
        currency: null,
      };
    });

  return {
    success: true,
    marketplace: "USDA FoodData Central (US food products)",
    targetCountry: "US",
    keyword,
    limit,
    provider_connected: true,
    data_status: "public_source",
    results,
    message: "Results are USDA branded food catalogue records. They are not marketplace offers, selling prices, sales volume, demand or competition metrics.",
  };
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req) => {
    if (req.method !== "POST") return jsonError("Only POST requests are supported.", 405);

    let payload: Record<string, unknown>;
    try {
      payload = await req.json();
    } catch {
      return jsonError("Invalid JSON request.", 400);
    }

    const marketplace = typeof payload.marketplace === "string" ? payload.marketplace.trim() : "";
    const keyword = typeof payload.keyword === "string" ? payload.keyword.trim() : "";
    const targetCountry = typeof payload.targetCountry === "string"
      ? payload.targetCountry.trim().toUpperCase()
      : "GB";

    if (!SUPPORTED_MARKETPLACES.includes(marketplace)) {
      return jsonError("Please select a supported marketplace or research source.", 400);
    }
    if (!SUPPORTED_COUNTRIES.includes(targetCountry)) {
      return jsonError("Please select a supported target country.", 400);
    }
    if (!keyword || keyword.length > 120) {
      return jsonError("Enter a keyword between 1 and 120 characters.", 400);
    }

    const requestedLimit = typeof payload.limit === "number" && Number.isInteger(payload.limit)
      ? payload.limit
      : 10;
    const limit = Math.min(Math.max(requestedLimit, 1), 25);

    if (marketplace === "USDA FoodData Central (US food products)") {
      if (targetCountry !== "US") {
        return jsonError("USDA FoodData Central branded food search is limited to the United States dataset.", 400);
      }
      try {
        return Response.json(await searchUsdaFoods(keyword, limit));
      } catch (error) {
        return jsonError(
          error instanceof Error ? error.message : "USDA FoodData Central search failed.",
          502,
        );
      }
    }

    return Response.json({
      success: true,
      marketplace,
      targetCountry,
      keyword,
      limit,
      provider_connected: false,
      data_status: "unavailable",
      results: [],
      message: "A live data provider for this marketplace has not been connected. No product listings or sales figures have been fetched.",
    });
  }),
};
