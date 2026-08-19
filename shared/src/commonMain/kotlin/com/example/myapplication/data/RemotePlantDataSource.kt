package com.example.myapplication.data

interface RemotePlantDataSource {
    suspend fun searchByScientificName(scientificName: String): Plant?
    suspend fun catalogueVersion(): String
}

data class PlantIdentificationCandidate(
    val scientificName: String,
    val commonNames: List<String>,
    val confidence: Double,
    val toxicity: Toxicity? = null
)

interface PlantIdentificationDataSource {
    suspend fun identify(imageBytes: ByteArray): List<PlantIdentificationCandidate>
}
