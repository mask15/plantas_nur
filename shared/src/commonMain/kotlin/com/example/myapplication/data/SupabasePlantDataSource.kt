package com.example.myapplication.data

import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.forms.formData
import io.ktor.client.request.forms.submitFormWithBinaryData
import io.ktor.http.Headers
import io.ktor.http.HttpHeaders
import io.ktor.http.isSuccess
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

class SupabasePlantDataSource(
    private val supabaseUrl: String,
    private val publishableKey: String,
    private val client: HttpClient = platformHttpClient()
) : PlantIdentificationDataSource {

    val isConfigured: Boolean get() = supabaseUrl.startsWith("https://") && publishableKey.isNotBlank()

    override suspend fun identify(imageBytes: ByteArray): List<PlantIdentificationCandidate> {
        check(isConfigured) { "Supabase no está configurado" }
        val response = client.submitFormWithBinaryData(
            url = "${supabaseUrl.trimEnd('/')}/functions/v1/identify-plant",
            formData = formData {
                append("image", imageBytes, Headers.build {
                    append(HttpHeaders.ContentType, "image/jpeg")
                    append(HttpHeaders.ContentDisposition, "filename=plant.jpg")
                })
            }
        ) { headers.append("apikey", publishableKey) }
        check(response.status.isSuccess()) { "El servicio respondió ${response.status.value}" }
        return response.body<IdentifyResponse>().candidates.map {
            PlantIdentificationCandidate(it.scientificName, it.commonNames, it.confidence, it.toxicity)
        }
    }
}

@Serializable private data class IdentifyResponse(val candidates: List<CandidateDto>)
@Serializable private data class CandidateDto(
    @SerialName("scientific_name") val scientificName: String,
    @SerialName("common_names") val commonNames: List<String> = emptyList(),
    val confidence: Double,
    val toxicity: Toxicity? = null
)

expect fun platformHttpClient(): HttpClient

fun configuredHttpClient(engine: io.ktor.client.engine.HttpClientEngine): HttpClient = HttpClient(engine) {
    install(ContentNegotiation) { json(Json { ignoreUnknownKeys = true }) }
}
