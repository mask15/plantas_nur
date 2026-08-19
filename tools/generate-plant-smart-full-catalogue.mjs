import { writeFile } from "node:fs/promises";

const SOURCE_URL = "https://plantsm.art/api/plants.json";
const OUTPUT = "supabase/migrations/202608190004_import_plant_smart_full_catalogue.sql";
const response = await fetch(SOURCE_URL);
if (!response.ok) throw new Error(`Plant Smart returned ${response.status}`);
const plants = await response.json();

const q = (value) => `'${String(value ?? "").replaceAll("'", "''")}'`;
const array = (values) => `array[${(values ?? []).map(q).join(",")}]::text[]`;
const values = plants.map((plant) => {
  const aliases = plant.common?.map((item) => item.name) ?? [];
  const symptoms = plant.symptoms?.map((item) => item.name) ?? [];
  const affectsCats = plant.animals?.includes("cats") ?? false;
  const toxicity = affectsCats ? "TOXIC" : "UNKNOWN";
  const details = affectsCats
    ? `Catalogada como tóxica para gatos. Síntomas registrados: ${symptoms.join(", ")}.`
    : "La fuente no aporta una clasificación concluyente para gatos.";
  return `  (${q(aliases[0] ?? plant.name)}, ${q(plant.name)}, ${array(aliases)}, '${toxicity}', ${q(details)},
    'Plant Smart', 'https://plantsm.art/api/', current_date, ${q(plant.pid)}, ${q(plant.family)},
    ${plant.severity?.level ?? "null"}, ${q(plant.severity?.label ?? "")}, ${array(symptoms)})`;
});

const sql = `-- Generated from ${SOURCE_URL}; absence of "cats" is UNKNOWN, never NON_TOXIC.
insert into public.plants
  (common_name_es, scientific_name, aliases, toxicity, details_es, source_name, source_url,
   reviewed_on, source_record_id, family, severity_level, severity_label, symptoms)
values
${values.join(",\n")}
on conflict (scientific_name) do update set
  toxicity = case
    when public.plants.toxicity in ('TOXIC', 'NON_TOXIC') then public.plants.toxicity
    else excluded.toxicity
  end,
  aliases = case when cardinality(public.plants.aliases) = 0 then excluded.aliases else public.plants.aliases end,
  family = coalesce(public.plants.family, excluded.family),
  severity_level = coalesce(public.plants.severity_level, excluded.severity_level),
  severity_label = coalesce(public.plants.severity_label, excluded.severity_label),
  symptoms = case when cardinality(public.plants.symptoms) = 0 then excluded.symptoms else public.plants.symptoms end,
  updated_at = now();
`;
await writeFile(OUTPUT, sql);
console.log(`Generated ${OUTPUT} with ${plants.length} plants.`);
