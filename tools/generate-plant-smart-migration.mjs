import { writeFile } from "node:fs/promises";

const SOURCE_URL = "https://plantsm.art/api/plants.json";
const OUTPUT = "supabase/migrations/202608190003_import_plant_smart_cat_toxicity.sql";

const response = await fetch(SOURCE_URL);
if (!response.ok) throw new Error(`Plant Smart returned ${response.status}`);
const allPlants = await response.json();
const catToxicPlants = allPlants.filter((plant) => plant.animals?.includes("cats"));

const q = (value) => `'${String(value ?? "").replaceAll("'", "''")}'`;
const array = (values) => `array[${(values ?? []).map(q).join(",")}]::text[]`;

const values = catToxicPlants.map((plant) => {
  const aliases = plant.common?.map((item) => item.name) ?? [];
  const symptoms = plant.symptoms?.map((item) => item.name) ?? [];
  const displayName = aliases[0] ?? plant.name;
  const details = symptoms.length
    ? `Catalogada como tóxica para gatos. Síntomas registrados: ${symptoms.join(", ")}.`
    : "Catalogada como tóxica para gatos.";
  return `  (${q(displayName)}, ${q(plant.name)}, ${array(aliases)}, 'TOXIC', ${q(details)},
    'Plant Smart', 'https://plantsm.art/api/', current_date, ${q(plant.pid)}, ${q(plant.family)},
    ${plant.severity?.level ?? "null"}, ${q(plant.severity?.label ?? "")}, ${array(symptoms)})`;
});

const sql = `-- Generated from ${SOURCE_URL}
-- Plant Smart explicitly permits reuse of this static JSON dataset.
alter table public.plants add column if not exists source_record_id text;
alter table public.plants add column if not exists family text;
alter table public.plants add column if not exists severity_level integer;
alter table public.plants add column if not exists severity_label text;
alter table public.plants add column if not exists symptoms text[] not null default '{}';

create unique index if not exists plants_source_record_unique
  on public.plants (source_name, source_record_id)
  where source_record_id is not null;

insert into public.plants
  (common_name_es, scientific_name, aliases, toxicity, details_es, source_name, source_url,
   reviewed_on, source_record_id, family, severity_level, severity_label, symptoms)
values
${values.join(",\n")}
on conflict (scientific_name) do update set
  toxicity = 'TOXIC',
  aliases = case when cardinality(public.plants.aliases) = 0 then excluded.aliases else public.plants.aliases end,
  source_record_id = excluded.source_record_id,
  family = excluded.family,
  severity_level = excluded.severity_level,
  severity_label = excluded.severity_label,
  symptoms = excluded.symptoms,
  updated_at = now();
`;

await writeFile(OUTPUT, sql);
console.log(`Generated ${OUTPUT} with ${catToxicPlants.length} cat-toxic plants.`);
