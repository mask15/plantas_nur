const CONFIG = Object.freeze({
  supabaseUrl: "https://mlvuncjndeyucpkjbtni.supabase.co",
  publishableKey: "sb_publishable_nByV7bKALdHKmivjy-rPqQ_oJHD-bK2",
});

const FALLBACK_PLANTS = [
  ["Lirio", "Lilium spp.", ["azucena", "lilium"], "TOXIC", "Muy peligroso: incluso pequeñas cantidades pueden causar insuficiencia renal grave."],
  ["Aloe vera", "Aloe vera", ["aloe", "sábila"], "TOXIC", "Puede provocar vómitos, diarrea y letargo."],
  ["Monstera", "Monstera deliciosa", ["costilla de adán"], "TOXIC", "Puede producir irritación oral, babeo y dificultad al tragar."],
  ["Poto", "Epipremnum aureum", ["pothos", "potus"], "TOXIC", "Puede producir irritación oral, babeo y dificultad al tragar."],
  ["Adelfa", "Nerium oleander", ["oleandro"], "TOXIC", "Muy tóxica; requiere atención veterinaria urgente."],
  ["Palmera de sagú", "Cycas revoluta", ["cica", "sago palm"], "TOXIC", "Toda la planta es tóxica, especialmente las semillas."],
  ["Cinta", "Chlorophytum comosum", ["malamadre", "planta araña"], "NON_TOXIC", "Se considera no tóxica para gatos."],
  ["Helecho de Boston", "Nephrolepis exaltata", ["helecho espada"], "NON_TOXIC", "Se considera no tóxico para gatos."],
  ["Orquídea mariposa", "Phalaenopsis spp.", ["orquídea"], "NON_TOXIC", "Se considera no tóxica para gatos."],
  ["Violeta africana", "Saintpaulia spp.", ["saintpaulia"], "NON_TOXIC", "Se considera no tóxica para gatos."],
  ["Peperomia", "Peperomia spp.", [], "NON_TOXIC", "Se considera no tóxica para gatos."],
  ["Albahaca", "Ocimum basilicum", [], "NON_TOXIC", "Se considera no tóxica para gatos."],
  ["Camelia", "Camellia japonica", [], "NON_TOXIC", "Se considera no tóxica para gatos."],
  ["Gerbera", "Gerbera jamesonii", ["margarita africana"], "NON_TOXIC", "Se considera no tóxica para gatos."],
].map(([common_name_es, scientific_name, aliases, toxicity, details_es]) => ({
  common_name_es, scientific_name, aliases, toxicity, details_es,
  source_name: "ASPCA Animal Poison Control",
  source_url: "https://www.aspca.org/pet-care/animal-poison-control/cats-plant-list",
  reviewed_on: "2026-08-19",
}));

const elements = {
  form: document.querySelector("#search-form"),
  query: document.querySelector("#plant-query"),
  catalogueState: document.querySelector("#catalogue-state"),
  searchResult: document.querySelector("#search-result"),
  camera: document.querySelector("#camera-input"),
  gallery: document.querySelector("#gallery-input"),
  preview: document.querySelector("#photo-preview"),
  emptyPhoto: document.querySelector("#empty-photo"),
  removePhoto: document.querySelector("#remove-photo"),
  analysePhoto: document.querySelector("#analyse-photo"),
  analysisState: document.querySelector("#analysis-state"),
  candidates: document.querySelector("#candidate-results"),
  network: document.querySelector("#network-state"),
  installHint: document.querySelector("#install-hint"),
  dismissInstall: document.querySelector("#dismiss-install"),
};

let catalogue = readCachedCatalogue() ?? FALLBACK_PLANTS;
let selectedFile = null;
let previewUrl = null;

elements.form.addEventListener("submit", event => { event.preventDefault(); search(); });
elements.camera.addEventListener("change", selectPhoto);
elements.gallery.addEventListener("change", selectPhoto);
elements.removePhoto.addEventListener("click", clearPhoto);
elements.analysePhoto.addEventListener("click", analysePhoto);
elements.dismissInstall.addEventListener("click", () => {
  elements.installHint.hidden = true;
  try { localStorage.setItem("michiplantas-install-hint-dismissed", "1"); } catch {}
});
window.addEventListener("online", updateNetworkState);
window.addEventListener("offline", updateNetworkState);

updateNetworkState();
showInstallHint();
loadCatalogue();
registerServiceWorker();

async function loadCatalogue() {
  if (!navigator.onLine) {
    elements.catalogueState.textContent = `Catálogo sin conexión: ${catalogue.length} plantas guardadas`;
    return;
  }
  try {
    const fields = "common_name_es,scientific_name,aliases,toxicity,details_es,source_name,source_url,reviewed_on";
    const response = await fetch(`${CONFIG.supabaseUrl}/rest/v1/plants?select=${fields}&order=common_name_es&limit=1000`, {
      headers: { apikey: CONFIG.publishableKey },
    });
    if (!response.ok) throw new Error(`Catálogo: ${response.status}`);
    const remoteCatalogue = await response.json();
    if (!Array.isArray(remoteCatalogue) || !remoteCatalogue.length) throw new Error("Catálogo vacío");
    catalogue = remoteCatalogue;
    try { localStorage.setItem("michiplantas-catalogue-v1", JSON.stringify(catalogue)); } catch {}
    elements.catalogueState.textContent = `${catalogue.length} plantas disponibles`;
  } catch {
    elements.catalogueState.textContent = `Usando ${catalogue.length} plantas guardadas`;
  }
}

function readCachedCatalogue() {
  try {
    const value = JSON.parse(localStorage.getItem("michiplantas-catalogue-v1"));
    return Array.isArray(value) && value.length ? value : null;
  } catch { return null; }
}

function search() {
  const wanted = normalize(elements.query.value);
  if (!wanted) return;
  const exact = catalogue.find(plant => namesOf(plant).some(name => normalize(name) === wanted));
  const partial = catalogue.find(plant => namesOf(plant).some(name => normalize(name).includes(wanted)));
  renderPlant(exact ?? partial, elements.query.value.trim());
}

function namesOf(plant) { return [plant.common_name_es, plant.scientific_name, ...(plant.aliases ?? [])]; }
function normalize(value) { return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim(); }

function renderPlant(plant, query) {
  elements.searchResult.replaceChildren();
  const card = el("article", `result ${plant ? toxicityClass(plant.toxicity) : "unknown"}`);
  if (!plant) {
    card.append(el("h3", "", `No encontramos “${query}”`), el("p", "details", "Prueba con otro nombre o consulta a un profesional. No asumas que una planta es segura si no aparece."));
    elements.searchResult.append(card);
    return;
  }
  const status = toxicityStatus(plant.toxicity);
  const heading = el("div", "result-heading");
  heading.append(el("span", "result-icon", status.icon));
  const names = el("div");
  names.append(el("h3", "", status.label), el("strong", "", plant.common_name_es), el("div", "scientific", plant.scientific_name));
  heading.append(names);
  card.append(heading, el("p", "details", plant.details_es || "Sin detalles adicionales."));
  if (plant.toxicity === "TOXIC") card.append(el("strong", "", "Si ha habido ingestión, contacta con un veterinario."));
  if (safeHttpUrl(plant.source_url)) {
    const link = el("a", "", `Fuente: ${plant.source_name || "Consultar fuente"} ↗`);
    link.href = plant.source_url; link.target = "_blank"; link.rel = "noopener noreferrer";
    card.append(el("div", "details", link));
  }
  card.append(el("p", "reviewed", `Revisado: ${formatDate(plant.reviewed_on)}`));
  elements.searchResult.append(card);
}

function selectPhoto(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) return setAnalysisMessage("Selecciona una imagen válida.", true);
  if (file.size > 12_000_000) return setAnalysisMessage("La imagen supera el límite de 12 MB.", true);
  selectedFile = file;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  elements.preview.src = previewUrl;
  elements.preview.hidden = false;
  elements.emptyPhoto.hidden = true;
  elements.removePhoto.hidden = false;
  elements.analysePhoto.hidden = false;
  elements.candidates.replaceChildren();
  setAnalysisMessage("");
}

function clearPhoto() {
  selectedFile = null;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  elements.preview.removeAttribute("src");
  elements.preview.hidden = true;
  elements.emptyPhoto.hidden = false;
  elements.removePhoto.hidden = true;
  elements.analysePhoto.hidden = true;
  elements.camera.value = "";
  elements.gallery.value = "";
  elements.candidates.replaceChildren();
  setAnalysisMessage("");
}

async function analysePhoto() {
  if (!selectedFile || !navigator.onLine) return setAnalysisMessage("Necesitas conexión para identificar la planta.", true);
  elements.analysePhoto.disabled = true;
  elements.analysePhoto.textContent = "Analizando…";
  elements.candidates.replaceChildren();
  setAnalysisMessage("Enviando la imagen de forma segura…");
  try {
    const image = await prepareImage(selectedFile);
    const form = new FormData();
    form.append("image", image, "plant.jpg");
    const response = await fetch(`${CONFIG.supabaseUrl}/functions/v1/identify-plant`, {
      method: "POST",
      headers: { apikey: CONFIG.publishableKey },
      body: form,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `El servicio respondió ${response.status}`);
    renderCandidates(payload.candidates ?? []);
    setAnalysisMessage(payload.candidates?.length ? "" : "No se encontraron coincidencias.");
  } catch (error) {
    setAnalysisMessage(error instanceof Error ? error.message : "No se pudo analizar la imagen.", true);
  } finally {
    elements.analysePhoto.disabled = false;
    elements.analysePhoto.textContent = "Identificar planta";
  }
}

async function prepareImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("No se pudo preparar la imagen.")), "image/jpeg", .88));
}

function renderCandidates(candidates) {
  elements.candidates.replaceChildren();
  for (const candidate of candidates) {
    const status = toxicityStatus(candidate.toxicity);
    const card = el("article", "candidate");
    card.append(
      el("strong", "", candidate.common_names?.[0] || candidate.scientific_name),
      el("small", "", candidate.scientific_name),
      el("small", "", `${status.icon} ${status.label} · ${Math.round(candidate.confidence * 100)} % de coincidencia`),
    );
    elements.candidates.append(card);
  }
}

function toxicityStatus(value) {
  if (value === "TOXIC") return { icon: "⚠️", label: "Tóxica para gatos" };
  if (value === "NON_TOXIC") return { icon: "✅", label: "Catalogada como no tóxica" };
  return { icon: "❔", label: "Toxicidad sin verificar" };
}
function toxicityClass(value) { return value === "TOXIC" ? "toxic" : value === "NON_TOXIC" ? "safe" : "unknown"; }
function safeHttpUrl(value) { try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; } }
function formatDate(value) { if (!value) return "sin fecha"; const [y,m,d] = value.split("-"); return y && m && d ? `${d}/${m}/${y}` : value; }
function setAnalysisMessage(text, error = false) { elements.analysisState.textContent = text; elements.analysisState.classList.toggle("error", error); }
function updateNetworkState() { elements.network.textContent = navigator.onLine ? "En línea" : "Sin conexión"; }
function showInstallHint() {
  const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  let dismissed = false;
  try { dismissed = localStorage.getItem("michiplantas-install-hint-dismissed") === "1"; } catch {}
  elements.installHint.hidden = !isAppleMobile || isStandalone || dismissed;
}
function el(tag, className = "", content) { const node = document.createElement(tag); if (className) node.className = className; if (content instanceof Node) node.append(content); else if (content !== undefined) node.textContent = content; return node; }

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try { await navigator.serviceWorker.register("./service-worker.js"); } catch (error) { console.warn("Service worker no disponible", error); }
}
