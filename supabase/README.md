# Puesta en marcha de Supabase + Pl@ntNet

1. Crea un proyecto en Supabase y copia su referencia.
2. Crea una cuenta en `https://my.plantnet.org/` y obtén una API key.
3. Instala e inicia sesión en Supabase CLI.
4. Desde la raíz del proyecto ejecuta:

```sh
supabase link --project-ref TU_REFERENCIA
supabase db push
supabase secrets set PLANTNET_API_KEY=TU_CLAVE
supabase functions deploy identify-plant --no-verify-jwt
```

5. Copia la URL del proyecto y su **Publishable key** en `app/src/main/res/values/backend.xml`.

La clave de Pl@ntNet no debe copiarse nunca al proyecto Android/iOS. La función devuelve hasta cinco candidatos y cruza el nombre científico con la tabla `plants`. Si no encuentra una coincidencia, devuelve toxicidad `null` (desconocida), nunca “no tóxica”.
