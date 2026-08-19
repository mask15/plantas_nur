package com.example.myapplication.data

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class PlantRepositoryTest {
    @Test fun searchWorksOnEveryPlatform() {
        assertEquals(Toxicity.TOXIC, PlantRepository.find("COSTILLA DE ADAN")?.toxicity)
        assertEquals(Toxicity.NON_TOXIC, PlantRepository.find("orquídea")?.toxicity)
        assertNull(PlantRepository.find("planta inventada"))
    }
}
