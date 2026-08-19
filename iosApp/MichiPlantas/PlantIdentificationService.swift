import Foundation

struct IdentificationCandidate: Identifiable, Decodable {
    let scientificName: String
    let commonNames: [String]
    let confidence: Double
    let toxicity: String?

    var id: String { scientificName }

    enum CodingKeys: String, CodingKey {
        case scientificName = "scientific_name"
        case commonNames = "common_names"
        case confidence
        case toxicity
    }
}

private struct IdentificationResponse: Decodable {
    let candidates: [IdentificationCandidate]
}

enum IdentificationError: LocalizedError {
    case invalidImage
    case invalidResponse
    case server(Int)

    var errorDescription: String? {
        switch self {
        case .invalidImage: "No se pudo preparar la imagen."
        case .invalidResponse: "El servicio devolvió una respuesta no válida."
        case .server(let status): "El servicio respondió \(status)."
        }
    }
}

struct PlantIdentificationService {
    func identify(jpegData: Data) async throws -> [IdentificationCandidate] {
        guard !jpegData.isEmpty else { throw IdentificationError.invalidImage }

        let boundary = "MichiPlantas-\(UUID().uuidString)"
        var request = URLRequest(
            url: BackendConfiguration.supabaseURL
                .appending(path: "functions/v1/identify-plant")
        )
        request.httpMethod = "POST"
        request.setValue(BackendConfiguration.publishableKey, forHTTPHeaderField: "apikey")
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")

        var body = Data()
        body.appendUTF8("--\(boundary)\r\n")
        body.appendUTF8("Content-Disposition: form-data; name=\"image\"; filename=\"plant.jpg\"\r\n")
        body.appendUTF8("Content-Type: image/jpeg\r\n\r\n")
        body.append(jpegData)
        body.appendUTF8("\r\n--\(boundary)--\r\n")
        request.httpBody = body

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw IdentificationError.invalidResponse
        }
        guard (200..<300).contains(http.statusCode) else {
            throw IdentificationError.server(http.statusCode)
        }
        return try JSONDecoder().decode(IdentificationResponse.self, from: data).candidates
    }
}

private extension Data {
    mutating func appendUTF8(_ value: String) {
        append(value.data(using: .utf8)!)
    }
}

