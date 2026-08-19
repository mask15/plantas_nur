insert into public.plants
  (common_name_es, scientific_name, aliases, toxicity, details_es, source_name, source_url, reviewed_on)
values
  (
    'Kalanchoe',
    'Kalanchoe spp.',
    array['madre de millones', 'espinazo del diablo'],
    'TOXIC',
    'Contiene bufadienólidos y puede provocar vómitos, diarrea y, raramente, alteraciones del ritmo cardíaco.',
    'ASPCA Animal Poison Control',
    'https://www.aspca.org/pet-care/aspca-poison-control/toxic-and-non-toxic-plants/kalanchoe',
    '2026-08-19'
  )
on conflict (scientific_name) do update set
  common_name_es = excluded.common_name_es,
  aliases = excluded.aliases,
  toxicity = excluded.toxicity,
  details_es = excluded.details_es,
  source_name = excluded.source_name,
  source_url = excluded.source_url,
  reviewed_on = excluded.reviewed_on,
  updated_at = now();
