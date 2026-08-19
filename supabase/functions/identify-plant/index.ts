import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

type PlantRow = { scientific_name: string; toxicity: "TOXIC" | "NON_TOXIC" | "UNKNOWN" };
type PlantNetResult = {
  score: number;
  species: {
    scientificNameWithoutAuthor?: string;
    scientificName: string;
    commonNames?: string[];
  };
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};

const identifyPlant = withSupabase({ auth: ["publishable", "secret"] }, async (request, ctx) => {
  if (request.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const plantNetKey = Deno.env.get("PLANTNET_API_KEY");
  if (!plantNetKey) return reply({ error: "Server not configured" }, 503);

  try {
    const incoming = await request.formData();
    const image = incoming.get("image");
    if (!(image instanceof File)) return reply({ error: "Missing image" }, 400);
    if (!["image/jpeg", "image/png"].includes(image.type)) return reply({ error: "Only JPEG or PNG images are accepted" }, 415);
    if (image.size > 12_000_000) return reply({ error: "Image exceeds 12 MB" }, 413);

    const plantNetForm = new FormData();
    plantNetForm.append("images", image, image.name || "plant.jpg");
    plantNetForm.append("organs", "auto");
    const plantNetResponse = await fetch(
      `https://my-api.plantnet.org/v2/identify/all?api-key=${encodeURIComponent(plantNetKey)}&lang=es&nb-results=5`,
      { method: "POST", body: plantNetForm }
    );
    if (!plantNetResponse.ok) return reply({ error: "Plant identification failed" }, 502);

    const plantNet = await plantNetResponse.json();
    const results = (plantNet.results ?? []) as PlantNetResult[];
    const names = results.map((item) => item.species.scientificNameWithoutAuthor ?? item.species.scientificName);
    const lookupNames = [...new Set(names.flatMap((name) => [name, `${name.split(" ")[0]} spp.`]))];
    const filters = lookupNames.map((name) => `scientific_name.ilike.${name}`).join(",");
    let rows: PlantRow[] = [];
    if (filters) {
      const { data, error } = await ctx.supabaseAdmin
        .from("plants")
        .select("scientific_name,toxicity")
        .or(filters);
      if (error) console.error("Database lookup failed", error);
      rows = (data ?? []) as PlantRow[];
    }

    const candidates = results.map((item) => {
      const scientificName = item.species.scientificNameWithoutAuthor ?? item.species.scientificName;
      const genericName = `${scientificName.split(" ")[0]} spp.`;
      const match = rows.find((row) => normalize(row.scientific_name) === normalize(scientificName))
        ?? rows.find((row) => normalize(row.scientific_name) === normalize(genericName));
      return {
        scientific_name: scientificName,
        common_names: item.species.commonNames ?? [],
        confidence: item.score,
        toxicity: match?.toxicity ?? null
      };
    });
    return reply({ candidates });
  } catch (error) {
    console.error(error);
    return reply({ error: "Unexpected identification error" }, 500);
  }
});

export default {
 fetch(request: Request, ctx: Parameters<typeof identifyPlant>[1]) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  return identifyPlant(request, ctx);
 },
};

function normalize(value: string) {
  return value.toLocaleLowerCase().replace(/\s+spp\.$/, "").trim();
}

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}
