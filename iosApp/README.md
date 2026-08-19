# MichiPlantas para iOS

La aplicación iPhone está implementada en SwiftUI y reutiliza `MichiShared`, el framework Kotlin Multiplatform que contiene el catálogo, la búsqueda y los modelos. La cámara, la fototeca y la interfaz son nativas de iOS.

## Abrir en un Mac

Requisitos: Xcode 16 o posterior, Java 11 o posterior y [XcodeGen](https://github.com/yonaskolb/XcodeGen).

```sh
brew install xcodegen
cd iosApp
xcodegen generate
open MichiPlantas.xcodeproj
```

Selecciona un equipo de desarrollo en **Signing & Capabilities** y ejecuta el destino `MichiPlantas`. La fase **Build Kotlin framework** compila y enlaza `MichiShared` automáticamente mediante:

```sh
./gradlew :shared:embedAndSignAppleFrameworkForXcode
```

El simulador requiere un Mac Apple Silicon porque el módulo compartido configura `iosSimulatorArm64`. La cámara no existe en el simulador; el botón se desactiva, pero la fototeca sigue disponible.

## Distribución

Antes de publicar, cambia `PRODUCT_BUNDLE_IDENTIFIER` en `project.yml`, añade iconos en un catálogo `Assets.xcassets`, configura la firma de Apple y valida en un iPhone real. La URL y la clave publicable de Supabase están en `BackendConfiguration.swift`; la clave privada de Pl@ntNet continúa únicamente en la Edge Function.
