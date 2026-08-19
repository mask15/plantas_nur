import SwiftUI
import PhotosUI
import MichiShared

struct ContentView: View {
    @State private var query = ""
    @State private var searched = false
    @State private var plant: Plant?
    @State private var selectedPhoto: PhotosPickerItem?
    @State private var image: UIImage?
    @State private var showCamera = false
    @State private var analysing = false
    @State private var candidates: [IdentificationCandidate] = []
    @State private var analysisError: String?

    private let identifier = PlantIdentificationService()

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 18) {
                    introCard
                    searchSection
                    if searched { searchResult }
                    divider
                    photoCard
                    safetyNotice
                }
                .padding(20)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("MichiPlantas")
            .navigationBarTitleDisplayMode(.inline)
            .sheet(isPresented: $showCamera) {
                CameraPicker { setImage($0) }
                    .ignoresSafeArea()
            }
            .onChange(of: selectedPhoto) { _, item in
                guard let item else { return }
                Task {
                    guard let data = try? await item.loadTransferable(type: Data.self),
                          let loadedImage = UIImage(data: data) else { return }
                    setImage(loadedImage)
                }
            }
        }
        .tint(Color(red: 0.13, green: 0.45, blue: 0.28))
    }

    private var introCard: some View {
        HStack(spacing: 16) {
            Text("🌿").font(.system(size: 48))
            VStack(alignment: .leading, spacing: 4) {
                Text("¿Es segura para tu gato?").font(.title3.bold())
                Text("Consulta antes de llevar una planta a casa.")
                    .foregroundStyle(.secondary)
            }
            Spacer()
        }
        .padding(20)
        .background(Color.green.opacity(0.13), in: RoundedRectangle(cornerRadius: 24))
    }

    private var searchSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Buscar por nombre").font(.title2.bold())
            TextField("Ej. lirio, aloe vera, monstera…", text: $query)
                .textFieldStyle(.roundedBorder)
                .submitLabel(.search)
                .onSubmit(search)
            Button(action: search) {
                Text("Comprobar planta").bold().frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .disabled(query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
    }

    @ViewBuilder private var searchResult: some View {
        if let plant {
            PlantResultView(plant: plant)
        } else {
            VStack(alignment: .leading, spacing: 6) {
                Text("No encontramos “\(query.trimmingCharacters(in: .whitespacesAndNewlines))”")
                    .font(.headline)
                Text("Prueba con otro nombre o consulta a un profesional. No asumas que una planta es segura si no aparece.")
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(20)
            .background(Color.orange.opacity(0.15), in: RoundedRectangle(cornerRadius: 20))
        }
    }

    private var divider: some View {
        HStack {
            Rectangle().frame(height: 1).foregroundStyle(.quaternary)
            Text("o usa una imagen").font(.caption).foregroundStyle(.secondary)
            Rectangle().frame(height: 1).foregroundStyle(.quaternary)
        }
    }

    private var photoCard: some View {
        VStack(spacing: 12) {
            if let image {
                Image(uiImage: image)
                    .resizable().scaledToFill()
                    .frame(maxWidth: .infinity).frame(height: 190)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
                Text("Foto preparada").font(.headline)
            } else {
                Text("📷").font(.system(size: 42))
                Text("Identificar con una foto").font(.title3.bold())
                Text("Haz una foto nítida de las hojas y flores.").foregroundStyle(.secondary)
            }

            HStack {
                Button("Cámara") { showCamera = true }
                    .buttonStyle(.borderedProminent)
                    .disabled(!UIImagePickerController.isSourceTypeAvailable(.camera))
                PhotosPicker("Galería", selection: $selectedPhoto, matching: .images)
                    .buttonStyle(.bordered)
            }

            if image != nil {
                Button("Quitar foto", role: .destructive) { clearImage() }
                Button(analysing ? "Analizando…" : "Identificar planta") {
                    Task { await analyse() }
                }
                .buttonStyle(.borderedProminent)
                .disabled(analysing)
            }

            if let analysisError {
                Text(analysisError).foregroundStyle(.red).multilineTextAlignment(.center)
            }
            ForEach(candidates) { CandidateView(candidate: $0) }
        }
        .frame(maxWidth: .infinity)
        .padding(18)
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 24))
    }

    private var safetyNotice: some View {
        Text("Información orientativa. La identificación y la toxicidad pueden variar según la especie. Ante ingestión o síntomas, llama a tu veterinario de urgencias.")
            .font(.caption).foregroundStyle(.secondary).multilineTextAlignment(.center)
    }

    private func search() {
        plant = PlantRepository.shared.find(query: query)
        searched = !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private func setImage(_ newImage: UIImage) {
        image = newImage
        candidates = []
        analysisError = nil
    }

    private func clearImage() {
        image = nil
        selectedPhoto = nil
        candidates = []
        analysisError = nil
    }

    @MainActor private func analyse() async {
        guard let data = image?.jpegData(compressionQuality: 0.9) else { return }
        analysing = true
        analysisError = nil
        defer { analysing = false }
        do {
            candidates = try await identifier.identify(jpegData: data)
        } catch {
            analysisError = error.localizedDescription
        }
    }
}

private struct PlantResultView: View {
    let plant: Plant

    private var isToxic: Bool { plant.toxicity == .toxic }
    private var isSafe: Bool { plant.toxicity == .nonToxic }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .top) {
                Text(isToxic ? "⚠️" : isSafe ? "✅" : "❔").font(.title)
                VStack(alignment: .leading) {
                    Text(isToxic ? "Tóxica para gatos" : isSafe ? "No tóxica para gatos" : "Toxicidad sin verificar")
                        .font(.headline).foregroundStyle(isToxic ? .red : isSafe ? .green : .secondary)
                    Text(plant.commonName).bold()
                    Text(plant.scientificName).font(.caption)
                }
            }
            Text(plant.details).foregroundStyle(.secondary)
            if isToxic {
                Text("Si ha habido ingestión, contacta con un veterinario.").bold().foregroundStyle(.red)
            }
            if let url = URL(string: plant.sourceUrl) {
                Link("Fuente: \(plant.sourceName) ↗", destination: url)
            }
            Text("Revisado: \(plant.reviewedOn)").font(.caption2).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(20)
        .background((isToxic ? Color.red : Color.green).opacity(0.12), in: RoundedRectangle(cornerRadius: 20))
    }
}

private struct CandidateView: View {
    let candidate: IdentificationCandidate

    private var status: String {
        switch candidate.toxicity {
        case "TOXIC": "⚠️ Tóxica para gatos"
        case "NON_TOXIC": "✅ Catalogada como no tóxica"
        default: "❔ Toxicidad sin verificar"
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(candidate.commonNames.first ?? candidate.scientificName).bold()
            Text(candidate.scientificName).font(.caption)
            Text("\(status) · \(Int(candidate.confidence * 100)) % de coincidencia")
                .font(.subheadline)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(Color(.systemBackground), in: RoundedRectangle(cornerRadius: 12))
    }
}

#Preview { ContentView() }

