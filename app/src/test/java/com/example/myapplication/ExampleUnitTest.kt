package com.example.myapplication

import com.example.myapplication.data.PlantRepository
import com.example.myapplication.data.Toxicity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ExampleUnitTest {
    @Test fun findsAliasesIgnoringAccentsAndCase() {
        assertEquals("Monstera", PlantRepository.find("COSTILLA DE ADAN")?.commonName)
        assertEquals("Aloe vera", PlantRepository.find("sábila")?.commonName)
    }

    @Test fun distinguishesToxicity() {
        assertEquals(Toxicity.TOXIC, PlantRepository.find("lirio")?.toxicity)
        assertEquals(Toxicity.NON_TOXIC, PlantRepository.find("calathea")?.toxicity)
    }

    @Test fun unknownPlantIsNotAssumedSafe() { assertNull(PlantRepository.find("planta inventada")) }

    @Test fun catalogueContainsThirtyPlantsWithSources() {
        assertEquals(31, PlantRepository.count())
        assertEquals("ASPCA Animal Poison Control", PlantRepository.find("begonia")?.sourceName)
    }
}
