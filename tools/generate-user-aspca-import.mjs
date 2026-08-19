import { readFile, writeFile } from "node:fs/promises";

const TOXIC_FILE = "toxic_cat_plants.txt";
const SAFE_FILE = "non_toxic_cat_plants.txt";
const OUTPUT = "supabase/migrations/202608190005_import_user_aspca_cat_lists.sql";
const REPORT = "build/reports/aspca-user-import.json";
const SOURCE_NAME = "ASPCA (user-provided list)";
const SOURCE_URL = "https://www.aspca.org/pet-care/animal-poison-control/cats-plant-list";

function canonicalScientificName(raw) {
  return raw.trim()
    .replace(/\s+species\.?$/i, " spp.")
    .replace(/\s+spp\.?$/i, " spp.")
    .replace(/\s+sp\.?$/i, " sp.")
    .replace(/\s+/g, " ");
}

function parse(text, classification) {
  const accepted = new Map();
  const rejected = [];
  for (const [index, original] of text.split(/\r?\n/).entries()) {
    const line = original.trim();
    if (!line) continue;
    const match = line.match(/^(.*?)\s*\((.*?)\)\s*\|\s*Scientific Names:\s*(.*?)\s*\|\s*Family:\s*(.*)$/i);
    if (!match) { rejected.push({ line: index + 1, reason: "unrecognized_format", text: line }); continue; }
    const [, commonName, aliasesRaw, scientificRaw, family] = match;
    if (!scientificRaw.trim()) { rejected.push({ line: index + 1, reason: "missing_scientific_name", text: line }); continue; }
    if (/\s+or\s+|,|\s+and\s+/i.test(scientificRaw)) {
      rejected.push({ line: index + 1, reason: "multiple_or_ambiguous_taxa", text: line }); continue;
    }
    const scientificName = canonicalScientificName(scientificRaw);
    const key = scientificName.toLocaleLowerCase("en");
    const aliases = aliasesRaw.split(",").map((it) => it.trim()).filter(Boolean);
    const current = accepted.get(key);
    if (current) {
      current.aliases = [...new Set([...current.aliases, commonName.trim(), ...aliases])];
      if (!current.family && family.trim()) current.family = family.trim();
    } else {
      accepted.set(key, { commonName: commonName.trim(), scientificName, aliases, family: family.trim(), classification });
    }
  }
  return { accepted, rejected };
}

const toxic = parse(await readFile(TOXIC_FILE, "utf8"), "TOXIC");
const safe = parse(await readFile(SAFE_FILE, "utf8"), "NON_TOXIC");
const conflicts = [...toxic.accepted.keys()].filter((key) => safe.accepted.has(key));
for (const key of conflicts) { toxic.accepted.delete(key); safe.accepted.delete(key); }

const q = (value) => `'${String(value ?? "").replaceAll("'", "''")}'`;
const array = (values) => `array[${[...new Set(values)].map(q).join(",")}]::text[]`;
function values(records) {
  return [...records.values()].map((plant) => `  (${q(plant.commonName)}, ${q(plant.scientificName)}, ${array(plant.aliases)}, '${plant.classification}',
    ${q(plant.classification === "TOXIC" ? "ASPCA la incluye en su listado de plantas tóxicas para gatos." : "ASPCA la incluye en su listado de plantas no tóxicas para gatos.")},
    ${q(SOURCE_NAME)}, ${q(SOURCE_URL)}, current_date, ${q(plant.family)})`).join(",\n");
}

const sql = `-- Generated only from the two lists supplied manually by the user.
insert into public.plants
  (common_name_es, scientific_name, aliases, toxicity, details_es, source_name, source_url, reviewed_on, family)
values
${values(toxic.accepted)}
on conflict (scientific_name) do update set
  toxicity = 'TOXIC', aliases = excluded.aliases, family = coalesce(nullif(excluded.family, ''), public.plants.family),
  details_es = excluded.details_es, source_name = excluded.source_name, source_url = excluded.source_url,
  reviewed_on = excluded.reviewed_on, updated_at = now();

insert into public.plants
  (common_name_es, scientific_name, aliases, toxicity, details_es, source_name, source_url, reviewed_on, family)
values
${values(safe.accepted)}
on conflict (scientific_name) do update set
  toxicity = 'NON_TOXIC', aliases = excluded.aliases, family = coalesce(nullif(excluded.family, ''), public.plants.family),
  details_es = excluded.details_es, source_name = excluded.source_name, source_url = excluded.source_url,
  reviewed_on = excluded.reviewed_on, updated_at = now()
where public.plants.toxicity <> 'TOXIC';
`;

await writeFile(OUTPUT, sql);
await writeFile(REPORT, JSON.stringify({
  toxic: toxic.accepted.size, nonToxic: safe.accepted.size,
  toxicNames: [...toxic.accepted.values()].map((item) => item.scientificName),
  nonToxicNames: [...safe.accepted.values()].map((item) => item.scientificName),
  rejectedToxic: toxic.rejected, rejectedNonToxic: safe.rejected, conflicts
}, null, 2));
console.log(JSON.stringify({ toxic: toxic.accepted.size, nonToxic: safe.accepted.size, rejected: toxic.rejected.length + safe.rejected.length, conflicts: conflicts.length }));
