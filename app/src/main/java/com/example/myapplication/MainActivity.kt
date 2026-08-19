package com.example.myapplication

import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import java.io.ByteArrayOutputStream
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.myapplication.data.Plant
import com.example.myapplication.data.PlantRepository
import com.example.myapplication.data.PlantIdentificationCandidate
import com.example.myapplication.data.SupabasePlantDataSource
import com.example.myapplication.data.Toxicity
import com.example.myapplication.ui.theme.MyApplicationTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { MyApplicationTheme { PlantSafeApp() } }
    }
}

private sealed interface SelectedImage {
    data class Camera(val bitmap: Bitmap) : SelectedImage
    data class Gallery(val uri: Uri) : SelectedImage
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlantSafeApp() {
    var query by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<Plant?>(null) }
    var searched by remember { mutableStateOf(false) }
    var selectedImage by remember { mutableStateOf<SelectedImage?>(null) }
    var candidates by remember { mutableStateOf<List<PlantIdentificationCandidate>>(emptyList()) }
    var analysisError by remember { mutableStateOf<String?>(null) }
    var analysing by remember { mutableStateOf(false) }
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val remoteSource = remember {
        SupabasePlantDataSource(
            context.getString(R.string.supabase_url),
            context.getString(R.string.supabase_publishable_key)
        )
    }
    val focusManager = LocalFocusManager.current

    fun search() {
        result = PlantRepository.find(query)
        searched = query.isNotBlank()
        focusManager.clearFocus()
    }

    val cameraLauncher = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { bitmap: Bitmap? ->
        bitmap?.let { selectedImage = SelectedImage.Camera(it); candidates = emptyList() }
    }
    val galleryLauncher = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        uri?.let { selectedImage = SelectedImage.Gallery(it); candidates = emptyList() }
    }

    Scaffold(topBar = {
        TopAppBar(
            title = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(42.dp).background(Color.White.copy(alpha = .18f), CircleShape), contentAlignment = Alignment.Center) { Text("🐾", fontSize = 22.sp) }
                    Column(Modifier.padding(start = 12.dp)) {
                        Text("MichiPlantas", fontWeight = FontWeight.Bold)
                        Text("Plantas seguras, gatos felices", fontSize = 12.sp, color = Color.White.copy(.82f))
                    }
                }
            },
            colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.primary, titleContentColor = Color.White)
        )
    }) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            IntroCard()
            Text("Buscar por nombre", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            OutlinedTextField(
                value = query, onValueChange = { query = it; searched = false }, modifier = Modifier.fillMaxWidth(),
                label = { Text("Ej. lirio, aloe vera, monstera…") }, singleLine = true,
                shape = RoundedCornerShape(16.dp), keyboardActions = KeyboardActions(onDone = { search() })
            )
            Button(onClick = { search() }, enabled = query.isNotBlank(), modifier = Modifier.fillMaxWidth().height(52.dp), shape = RoundedCornerShape(16.dp)) {
                Text("Comprobar planta", fontWeight = FontWeight.Bold)
            }
            if (searched) result?.let { PlantResult(it) } ?: UnknownResult(query)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Spacer(Modifier.height(1.dp).weight(1f).background(MaterialTheme.colorScheme.outlineVariant))
                Text("  o usa una imagen  ", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
                Spacer(Modifier.height(1.dp).weight(1f).background(MaterialTheme.colorScheme.outlineVariant))
            }
            PhotoCard(
                selectedImage,
                { cameraLauncher.launch(null) },
                { galleryLauncher.launch("image/*") },
                { selectedImage = null; candidates = emptyList(); analysisError = null },
                remoteSource.isConfigured,
                analysing,
                candidates,
                analysisError,
                onAnalyse = {
                    selectedImage?.let { image ->
                        scope.launch {
                            analysing = true
                            analysisError = null
                            runCatching { remoteSource.identify(readImageBytes(context, image)) }
                                .onSuccess { candidates = it }
                                .onFailure { analysisError = it.message ?: "No se pudo analizar la imagen" }
                            analysing = false
                        }
                    }
                }
            )
            SafetyNotice()
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable private fun IntroCard() {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer), shape = RoundedCornerShape(24.dp)) {
        Row(Modifier.padding(20.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("🌿", fontSize = 48.sp)
            Column(Modifier.padding(start = 16.dp)) {
                Text("¿Es segura para tu gato?", fontWeight = FontWeight.Bold, fontSize = 20.sp)
                Text("Consulta antes de llevar una planta a casa.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable private fun PlantResult(plant: Plant) {
    val uriHandler = LocalUriHandler.current
    val toxic = plant.toxicity == Toxicity.TOXIC
    val color = when (plant.toxicity) {
        Toxicity.TOXIC -> MaterialTheme.colorScheme.error
        Toxicity.NON_TOXIC -> Color(0xFF247A4A)
        Toxicity.UNKNOWN -> MaterialTheme.colorScheme.onSurfaceVariant
    }
    val background = when (plant.toxicity) {
        Toxicity.TOXIC -> MaterialTheme.colorScheme.errorContainer
        Toxicity.NON_TOXIC -> Color(0xFFDDF4E5)
        Toxicity.UNKNOWN -> MaterialTheme.colorScheme.surfaceVariant
    }
    Card(colors = CardDefaults.cardColors(containerColor = background), shape = RoundedCornerShape(20.dp)) {
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(if (toxic) "⚠️" else "✅", fontSize = 30.sp)
                Column(Modifier.padding(start = 12.dp)) {
                    Text(when (plant.toxicity) {
                        Toxicity.TOXIC -> "Tóxica para gatos"
                        Toxicity.NON_TOXIC -> "No tóxica para gatos"
                        Toxicity.UNKNOWN -> "Toxicidad sin verificar"
                    }, color = color, fontWeight = FontWeight.ExtraBold, fontSize = 19.sp)
                    Text(plant.commonName, fontWeight = FontWeight.Bold)
                    Text(plant.scientificName, fontSize = 13.sp)
                }
            }
            Text(plant.details, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (toxic) Text("Si ha habido ingestión, contacta con un veterinario.", color = color, fontWeight = FontWeight.Bold)
            TextButton(onClick = { uriHandler.openUri(plant.sourceUrl) }, contentPadding = PaddingValues(0.dp)) {
                Text("Fuente: ${plant.sourceName} ↗")
            }
            Text("Revisado: ${plant.reviewedOn}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable private fun UnknownResult(query: String) {
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFF2D8)), shape = RoundedCornerShape(20.dp)) {
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("No encontramos “${query.trim()}”", fontWeight = FontWeight.Bold, fontSize = 18.sp)
            Text("Prueba con otro nombre o consulta a un profesional. No asumas que una planta es segura si no aparece.")
        }
    }
}

@Composable private fun PhotoCard(
    image: SelectedImage?,
    onCamera: () -> Unit,
    onGallery: () -> Unit,
    onRemove: () -> Unit,
    backendConfigured: Boolean,
    analysing: Boolean,
    candidates: List<PlantIdentificationCandidate>,
    error: String?,
    onAnalyse: () -> Unit
) {
    val context = LocalContext.current
    Card(shape = RoundedCornerShape(24.dp), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
        Column(Modifier.padding(18.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (image == null) {
                Text("📷", fontSize = 42.sp)
                Text("Identificar con una foto", fontWeight = FontWeight.Bold, fontSize = 19.sp)
                Text("Haz una foto nítida de las hojas y flores.", textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.onSurfaceVariant)
            } else {
                val bitmap = when (image) {
                    is SelectedImage.Camera -> image.bitmap.asImageBitmap()
                    is SelectedImage.Gallery -> loadThumbnail(context, image.uri)
                }
                Image(bitmap, null, Modifier.fillMaxWidth().aspectRatio(16f / 9f).clip(RoundedCornerShape(16.dp)), contentScale = ContentScale.Crop)
                Text("Foto preparada", fontWeight = FontWeight.Bold)
                Text("Pl@ntNet propondrá especies y el catálogo comprobará su toxicidad.", textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(onClick = onCamera, modifier = Modifier.weight(1f)) { Text("Cámara") }
                OutlinedButton(onClick = onGallery, modifier = Modifier.weight(1f)) { Text("Galería") }
            }
            if (image != null) OutlinedButton(onClick = onRemove) { Text("Quitar foto") }
            if (image != null) {
                Button(onClick = onAnalyse, enabled = backendConfigured && !analysing, modifier = Modifier.fillMaxWidth()) {
                    Text(if (analysing) "Analizando…" else "Identificar planta")
                }
                if (!backendConfigured) Text("Configura Supabase en backend.xml para activar el análisis.", style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center)
                error?.let { Text(it, color = MaterialTheme.colorScheme.error, textAlign = TextAlign.Center) }
                candidates.forEach { candidate -> CandidateResult(candidate) }
            }
        }
    }
}

@Composable private fun CandidateResult(candidate: PlantIdentificationCandidate) {
    val status = when (candidate.toxicity) {
        Toxicity.TOXIC -> "⚠️ Tóxica para gatos"
        Toxicity.NON_TOXIC -> "✅ Catalogada como no tóxica"
        Toxicity.UNKNOWN, null -> "❔ Toxicidad sin verificar"
    }
    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(candidate.commonNames.firstOrNull() ?: candidate.scientificName, fontWeight = FontWeight.Bold)
            Text(candidate.scientificName, style = MaterialTheme.typography.bodySmall)
            Text("$status · ${(candidate.confidence * 100).toInt()} % de coincidencia")
        }
    }
}

private fun readImageBytes(context: android.content.Context, image: SelectedImage): ByteArray = when (image) {
    is SelectedImage.Camera -> ByteArrayOutputStream().use { output ->
        image.bitmap.compress(Bitmap.CompressFormat.JPEG, 90, output)
        output.toByteArray()
    }
    is SelectedImage.Gallery -> context.contentResolver.openInputStream(image.uri)?.use { it.readBytes() }
        ?: error("No se pudo leer la imagen")
}

private fun loadThumbnail(context: android.content.Context, uri: Uri): ImageBitmap =
    if (android.os.Build.VERSION.SDK_INT >= 29) context.contentResolver.loadThumbnail(uri, android.util.Size(1200, 800), null).asImageBitmap()
    else { @Suppress("DEPRECATION") android.provider.MediaStore.Images.Media.getBitmap(context.contentResolver, uri).asImageBitmap() }

@Composable private fun SafetyNotice() {
    Text(
        "Información orientativa. La identificación y la toxicidad pueden variar según la especie. Ante ingestión o síntomas, llama a tu veterinario de urgencias.",
        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp)
    )
}
