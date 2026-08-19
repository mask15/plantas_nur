# PWA de MichiPlantas

Aplicación web instalable para iPhone y Android. La búsqueda usa el catálogo público de Supabase y guarda una copia local; la identificación fotográfica utiliza la Edge Function `identify-plant`.

## Probar localmente

Un service worker requiere HTTP/HTTPS, por lo que no se debe abrir `index.html` directamente:

```sh
npx serve web
```

Abre la URL indicada. La cámara requiere HTTPS salvo en `localhost`.

## Publicar gratis con GitHub Pages

El workflow `.github/workflows/deploy-pwa.yml` publica esta carpeta al enviar cambios a `main`. En GitHub activa **Settings > Pages > Source > GitHub Actions**. La URL aparecerá al terminar el workflow.

Antes de usar la identificación desde la web, despliega la Edge Function actualizada:

```sh
npx supabase functions deploy identify-plant --project-ref mlvuncjndeyucpkjbtni
```

## Instalar en iPhone

1. Abre la URL HTTPS en Safari.
2. Pulsa **Compartir**.
3. Pulsa **Añadir a pantalla de inicio**.
4. Confirma con **Añadir**.

No existe firma ni caducidad. Las nuevas versiones se descargan automáticamente. Si una versión parece antigua, cierra la app desde el selector y vuelve a abrirla con conexión.

