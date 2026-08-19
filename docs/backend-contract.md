# Backend de MichiPlantas

La aplicación separa deliberadamente la identificación botánica de la toxicidad veterinaria.

## Flujo previsto

1. Android envía una imagen al backend propio mediante `POST /v1/identify`.
2. El backend guarda la clave privada y consulta Pl@ntNet.
3. Devuelve hasta cinco candidatos con nombre científico y confianza.
4. El usuario confirma la especie cuando la confianza no sea suficiente.
5. Android consulta `GET /v1/plants?scientificName=...`.
6. El backend responde con toxicidad, síntomas, fuente y fecha de revisión.

Una ausencia de datos siempre debe responder como `UNKNOWN`, nunca como `NON_TOXIC`.

## Tabla recomendada en PostgreSQL/Supabase

```sql
create type cat_toxicity as enum ('TOXIC', 'NON_TOXIC', 'UNKNOWN');

create table plants (
  id uuid primary key default gen_random_uuid(),
  common_name_es text not null,
  scientific_name text not null unique,
  aliases text[] not null default '{}',
  toxicity cat_toxicity not null,
  details_es text not null,
  source_name text not null,
  source_url text not null,
  reviewed_on date not null,
  reviewed_by text,
  updated_at timestamptz not null default now()
);
```

La clave de Pl@ntNet debe existir únicamente como secreto del backend o de una Edge Function. No debe añadirse a `local.properties`, `BuildConfig` ni al APK.
