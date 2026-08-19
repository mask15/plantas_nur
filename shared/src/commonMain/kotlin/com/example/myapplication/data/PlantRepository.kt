package com.example.myapplication.data

enum class Toxicity { TOXIC, NON_TOXIC, UNKNOWN }

data class Plant(
    val commonName: String,
    val scientificName: String,
    val aliases: List<String>,
    val toxicity: Toxicity,
    val details: String,
    val sourceName: String = "ASPCA Animal Poison Control",
    val sourceUrl: String = "https://www.aspca.org/pet-care/animal-poison-control/cats-plant-list",
    val reviewedOn: String = "19/08/2026"
)

object PlantRepository {
    private val plants = listOf(
        Plant("Lirio", "Lilium spp.", listOf("azucena", "lilium"), Toxicity.TOXIC, "Muy peligroso: incluso pequeñas cantidades pueden causar insuficiencia renal grave."),
        Plant("Aloe vera", "Aloe barbadensis", listOf("aloe", "sábila"), Toxicity.TOXIC, "Puede provocar vómitos, diarrea y letargo."),
        Plant("Monstera", "Monstera deliciosa", listOf("costilla de adán"), Toxicity.TOXIC, "Sus cristales de oxalato pueden irritar boca, lengua y labios."),
        Plant("Poto", "Epipremnum aureum", listOf("pothos", "potus"), Toxicity.TOXIC, "Puede causar irritación oral, babeo y dificultad al tragar."),
        Plant("Flor de Pascua", "Euphorbia pulcherrima", listOf("poinsettia", "nochebuena"), Toxicity.TOXIC, "Su savia es irritante y puede causar molestias digestivas."),
        Plant("Adelfa", "Nerium oleander", listOf("oleandro"), Toxicity.TOXIC, "Muy tóxica; puede afectar al corazón y requiere atención veterinaria urgente."),
        Plant("Palmera de sagú", "Cycas revoluta", listOf("cica", "sago palm"), Toxicity.TOXIC, "Toda la planta es tóxica, especialmente las semillas; puede dañar gravemente el hígado."),
        Plant("Hiedra inglesa", "Hedera helix", listOf("hiedra"), Toxicity.TOXIC, "Puede provocar vómitos, dolor abdominal y salivación."),
        Plant("Cinta", "Chlorophytum comosum", listOf("malamadre", "planta araña"), Toxicity.NON_TOXIC, "Se considera no tóxica, aunque ingerir mucha cantidad puede causar malestar digestivo."),
        Plant("Calathea", "Goeppertia spp.", listOf("planta de oración"), Toxicity.NON_TOXIC, "Se considera no tóxica para gatos."),
        Plant("Palmera areca", "Dypsis lutescens", listOf("areca", "palma amarilla"), Toxicity.NON_TOXIC, "Se considera no tóxica para gatos."),
        Plant("Helecho de Boston", "Nephrolepis exaltata", listOf("helecho espada"), Toxicity.NON_TOXIC, "Se considera no tóxico para gatos."),
        Plant("Orquídea mariposa", "Phalaenopsis spp.", listOf("orquidea", "orquídea"), Toxicity.NON_TOXIC, "Se considera no tóxica para gatos."),
        Plant("Violeta africana", "Streptocarpus ionanthus", listOf("saintpaulia"), Toxicity.NON_TOXIC, "Se considera no tóxica para gatos."),
        Plant("Peperomia", "Peperomia spp.", emptyList(), Toxicity.NON_TOXIC, "Se considera no tóxica para gatos."),
        Plant("Amarilis", "Amaryllis spp.", listOf("amaryllis"), Toxicity.TOXIC, "Puede causar vómitos, dolor abdominal, babeo y temblores."),
        Plant("Alocasia", "Alocasia spp.", listOf("oreja de elefante"), Toxicity.TOXIC, "Puede producir irritación oral intensa, babeo y dificultad al tragar."),
        Plant("Begonia", "Begonia spp.", emptyList(), Toxicity.TOXIC, "Puede provocar irritación oral, vómitos y dificultad al tragar."),
        Plant("Crisantemo", "Chrysanthemum spp.", listOf("margarita de otoño"), Toxicity.TOXIC, "Puede causar vómitos, diarrea, babeo y falta de coordinación."),
        Plant("Ciclamen", "Cyclamen spp.", listOf("violeta de los alpes"), Toxicity.TOXIC, "Sus tubérculos son especialmente peligrosos; requiere atención veterinaria."),
        Plant("Diefembaquia", "Dieffenbachia spp.", listOf("dieffenbachia", "caña muda"), Toxicity.TOXIC, "Puede producir dolor e irritación oral, babeo y dificultad al tragar."),
        Plant("Drácena", "Dracaena spp.", listOf("dracaena", "tronco de brasil"), Toxicity.TOXIC, "Puede provocar vómitos, pérdida de apetito y pupilas dilatadas."),
        Plant("Eucalipto", "Eucalyptus spp.", emptyList(), Toxicity.TOXIC, "Puede provocar babeo, vómitos, diarrea, debilidad y depresión."),
        Plant("Ajo", "Allium sativum", emptyList(), Toxicity.TOXIC, "Puede dañar los glóbulos rojos; la aparición de síntomas puede retrasarse."),
        Plant("Hortensia", "Hydrangea spp.", emptyList(), Toxicity.TOXIC, "Puede causar vómitos, diarrea y decaimiento."),
        Plant("Palmera bambú", "Chamaedorea elegans", listOf("palma de salón", "chamaedorea"), Toxicity.NON_TOXIC, "Se considera no tóxica para gatos."),
        Plant("Albahaca", "Ocimum basilicum", emptyList(), Toxicity.NON_TOXIC, "Se considera no tóxica para gatos."),
        Plant("Camelia", "Camellia japonica", emptyList(), Toxicity.NON_TOXIC, "Se considera no tóxica para gatos."),
        Plant("Cactus de Navidad", "Schlumbergera spp.", listOf("cactus de pascua"), Toxicity.NON_TOXIC, "Se considera no tóxico, aunque ingerirlo puede causar molestias digestivas."),
        Plant("Gerbera", "Gerbera jamesonii", listOf("margarita africana"), Toxicity.NON_TOXIC, "Se considera no tóxica para gatos."),
        Plant("Kalanchoe", "Kalanchoe spp.", listOf("madre de millones", "espinazo del diablo"), Toxicity.TOXIC, "Contiene bufadienólidos y puede provocar vómitos, diarrea y, raramente, alteraciones del ritmo cardíaco.", sourceUrl = "https://www.aspca.org/pet-care/aspca-poison-control/toxic-and-non-toxic-plants/kalanchoe")
    )

    fun find(query: String): Plant? {
        val wanted = query.normalized()
        if (wanted.isBlank()) return null
        fun names(plant: Plant) = listOf(plant.commonName, plant.scientificName) + plant.aliases
        return plants.firstOrNull { names(it).any { name -> name.normalized() == wanted } }
            ?: plants.firstOrNull { names(it).any { name -> name.normalized().contains(wanted) } }
    }

    fun count(): Int = plants.size

    private fun String.normalized(): String = lowercase().trim()
        .replace('á', 'a').replace('é', 'e').replace('í', 'i')
        .replace('ó', 'o').replace('ú', 'u').replace('ü', 'u').replace('ñ', 'n')
}
