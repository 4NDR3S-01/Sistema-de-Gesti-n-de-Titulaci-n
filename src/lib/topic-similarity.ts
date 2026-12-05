/**
 * Detecta temas de titulación que persiguen el mismo propósito aunque estén redactados distinto
 * («Videovigilancia IP para tiendas de Tarqui» y «Monitoreo con cámaras de seguridad en los
 * negocios de barrio de Tarqui»). Todo local y gratuito: sinónimos del área, raíces de palabras
 * y TF-IDF (las frases de plantilla que repiten todas las propuestas pesan casi nada).
 * Sin base de datos: se prueba sola.
 */

export type TopicText = { id: number; title: string; problem?: string | null; researchLine?: string | null };

/** Palabras que no dicen de qué trata el trabajo. */
const STOPWORDS = new Set(
  (
    "a al ante bajo con contra de del desde durante e el en entre hacia hasta la las lo los mediante o para por que se segun sin " +
    "sobre su sus tras u un una unas uno unos y es son ser como mas muy esta este estos estas ese esa eso cual cuales donde cuando " +
    "tambien asi ya no si le les nos ni sea cada otro otra otros otras todo toda todos todas parte forma manera traves " +
    "caso estudio analisis propuesta proyecto trabajo titulacion universidad uleam manabi ecuador " +
    // Verbos y palabras de plantilla: dicen que se hará algo, no qué.
    "implementacion implementar implementara desarrollo desarrollar desarrollara diseno disenar elaboracion elaborar " +
    "objetivo objetivos proposito finalidad pretende busca buscar permitir permita permite propone plantea general especifico"
  ).split(" "),
);

/**
 * Sinónimos del área: cada grupo se reduce a una sola palabra para que dos redacciones
 * distintas del mismo propósito coincidan. La primera de cada grupo es la que se muestra.
 */
const SYNONYMS: string[][] = [
  ["videovigilancia", "vigilancia", "camara seguridad", "camara ip", "camara", "cctv", "monitoreo video", "seguridad electronica"],
  ["monitoreo", "monitorear", "vigilar", "supervisar", "supervision"],
  ["sistema", "aplicacion", "plataforma", "software", "app", "aplicativo", "herramienta", "solucion"],
  ["web", "linea", "online", "internet", "navegador"],
  ["movil", "celular", "smartphone", "android", "telefono"],
  ["gestion", "administracion", "control", "manejo", "seguimiento", "registro", "automatizacion", "automatizar"],
  ["inventario", "stock", "existencia", "bodega", "almacen"],
  ["reserva", "cita", "turno", "agendamiento", "agenda", "reservacion"],
  ["venta", "facturacion", "factura", "punto venta", "comercio electronico", "tienda virtual"],
  ["negocio", "tienda", "comercio", "local", "emprendimiento", "pyme", "microempresa", "tendero"],
  ["estudiante", "alumno", "discente"],
  ["docente", "profesor", "maestro"],
  ["paciente", "salud", "clinica", "hospital", "medico", "centro salud", "subcentro"],
  ["red", "redes", "networking", "conectividad", "infraestructura red"],
  ["incidente", "mesa servicio", "soporte tecnico", "help desk", "ticket", "itil"],
  ["datos", "informacion", "dato"],
  ["inteligencia negocio", "business intelligence", "tablero", "dashboard", "indicador", "reporte", "reporteria"],
  ["aprendizaje automatico", "machine learning", "inteligencia artificial", "red neuronal", "modelo predictivo", "prediccion"],
  ["iot", "internet cosas", "sensor", "arduino", "raspberry"],
  ["asistencia", "marcacion", "biometrico", "control asistencia"],
  ["municipio", "gad", "municipal", "alcaldia", "gobierno autonomo descentralizado"],
  ["chatbot", "asistente virtual", "bot"],
  ["ciberseguridad", "seguridad informatica", "seguridad informacion", "vulnerabilidad", "pentest", "hacking etico"],
];

const strip = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim();

/** Raíz sencilla en español: quita plurales y terminaciones frecuentes. */
function stem(word: string): string {
  if (word.length <= 4) return word;
  return word
    .replace(/(aciones|iciones)$/, "acion")
    .replace(/(ces)$/, "z")
    .replace(/(es|s)$/, "")
    .replace(/(mente)$/, "");
}

/** Frases de sinónimos (ya normalizadas) ordenadas de la más larga a la más corta. */
const PHRASES: { from: string[]; to: string }[] = SYNONYMS.flatMap((group) => {
  const to = strip(group[0]).replace(/ /g, "_");
  return group.map((phrase) => ({ from: strip(phrase).split(" ").map(stem), to }));
}).sort((a, b) => b.from.length - a.from.length);

/** Frases agrupadas por su primera palabra: así cada palabra revisa solo sus candidatas. */
const BY_FIRST = new Map<string, typeof PHRASES>();
for (const phrase of PHRASES) BY_FIRST.set(phrase.from[0], [...(BY_FIRST.get(phrase.from[0]) ?? []), phrase]);

const LABELS = new Map(SYNONYMS.map((group) => [strip(group[0]).replace(/ /g, "_"), group[0]]));

const GENERIC = new Set(["sistema"]);

/** Palabras con significado, con los sinónimos ya unificados. */
/** Cómo se escribe cada raíz en el texto (con tildes), para mostrarla a secretaría. */
const SURFACE = new Map<string, string>();

export function terms(text: string | null | undefined): string[] {
  if (!text) return [];
  const words: string[] = [];
  for (const raw of text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    const word = strip(raw);
    if (word.length <= 2 || STOPWORDS.has(word)) continue;
    const root = stem(word);
    // Se guarda la forma con tildes si aparece alguna vez (los títulos se procesan ya sin tildes).
    const known = SURFACE.get(root);
    if ((!known && SURFACE.size < 50_000) || (known && known === word && raw !== word)) SURFACE.set(root, raw);
    words.push(root);
  }
  const out: string[] = [];
  for (let i = 0; i < words.length;) {
    const match = BY_FIRST.get(words[i])?.find((phrase) => phrase.from.every((word, k) => words[i + k] === word));
    if (match) {
      out.push(match.to);
      i += match.from.length;
    } else {
      out.push(words[i]);
      i++;
    }
  }
  // «sistema», «plataforma», «aplicación»… dicen el formato, no el propósito.
  return out.filter((term) => !GENERIC.has(term));
}

/** Frases que dicen para qué es el trabajo (objetivo, finalidad, lo que se propone). */
const PURPOSE_MARKERS =
  /\b(objetivo|proposito|finalidad|se propone|propone|pretende|busca|permit|desarroll|implement|disen|automatiz|optimiz|mejorar|resultado)/;

export function purposeText(problem: string | null | undefined): string {
  if (!problem) return "";
  return problem
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => PURPOSE_MARKERS.test(strip(sentence)))
    .join(" ");
}

const ARTICLES = new Set(["el", "la", "los", "las", "un", "una", "unos", "unas"]);

/** Sustantivos con los que suele empezar la institución o el grupo al que va dirigido el trabajo. */
const ORGANIZATIONS = new Set(
  (
    "empresa tienda negocio comercio local junta centro cooperativa unidad hospital clinica laboratorio facultad carrera " +
    "escuela colegio universidad instituto ferreteria hosteria hotel restaurante mercado finca hacienda emprendimiento " +
    "cuerpo gad municipio gobierno asociacion fundacion comunidad parroquia canton barrio ministerio direccion departamento " +
    "pyme microempresa organizacion institucion compania farmacia consultorio camaronera granja planta fabrica cadena " +
    "biblioteca museo iglesia club federacion sindicato distribuidora libreria panaderia taller transporte estudiante docente"
  )
    .split(" ")
    .map((word) => stem(word)),
);

/**
 * Separa el título en lo que se hace y para quién: «Videovigilancia IP | para las tiendas de
 * barrio de Tarqui». La institución empieza en el primer «para/en/de» + artículo (o «del/al»)
 * cuyo sustantivo es un nombre propio o una organización: así «para la toma de decisiones»
 * o «de la harina de cáscara» no se toman como institución.
 */
export function splitTitle(title: string): { what: string; who: string } {
  const words = title.trim().split(/\s+/);
  const norm = words.map(strip);
  for (let i = 1; i < words.length - 1; i++) {
    const article = ["para", "en", "de", "a"].includes(norm[i]) && ARTICLES.has(norm[i + 1]);
    const contracted = norm[i] === "del" || norm[i] === "al";
    const head = article ? i + 2 : contracted ? i + 1 : -1;
    if (head < 0 || head >= words.length) continue;
    if (/^[A-ZÁÉÍÓÚÑ]/.test(words[head]) || ORGANIZATIONS.has(stem(norm[head]))) {
      return { what: strip(words.slice(0, i).join(" ")), who: strip(words.slice(head).join(" ")) };
    }
  }
  return { what: strip(title), who: "" };
}

export function beneficiary(title: string): string[] {
  return [...new Set(terms(splitTitle(title).who))];
}

type Vector = Map<string, number>;

function vectorize(list: string[], idf: Map<string, number>): Vector {
  const counts = new Map<string, number>();
  for (const term of list) counts.set(term, (counts.get(term) ?? 0) + 1);
  const vector: Vector = new Map();
  let norm = 0;
  for (const [term, count] of counts) {
    const weight = (1 + Math.log(count)) * (idf.get(term) ?? 0);
    if (weight > 0) {
      vector.set(term, weight);
      norm += weight * weight;
    }
  }
  norm = Math.sqrt(norm) || 1;
  for (const [term, weight] of vector) vector.set(term, weight / norm);
  return vector;
}

function cosine(a: Vector, b: Vector): { score: number; shared: [string, number][] } {
  let score = 0;
  const shared: [string, number][] = [];
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  for (const [term, weight] of small) {
    const other = big.get(term);
    if (other) {
      score += weight * other;
      shared.push([term, weight * other]);
    }
  }
  return { score, shared: shared.sort((x, y) => y[1] - x[1]) };
}

export type SimilarityLevel = "same" | "similar";

export type TopicMatch = {
  id: number;
  /** «same»: hacen lo mismo para la misma institución; «similar»: conviene mirarlo. */
  level: SimilarityLevel;
  /** 0 a 1: cuánto se parece lo que se propone hacer. */
  score: number;
  /** Ideas en común, para que secretaría vea por qué se marcó. */
  reasons: string[];
  sameBeneficiary: boolean;
};

/** Umbrales calibrados con los temas de la base de demostración y casos reales de redacción distinta. */
export const SAME_PURPOSE = 0.5;
export const SIMILAR = 0.6;

const label = (term: string) => LABELS.get(term) ?? SURFACE.get(term) ?? term.replace(/_/g, " ");

type IndexedTopic = { id: number; who: string[]; title: Vector; goals: Vector };
export type TopicIndex = Map<number, IndexedTopic>;

/** Peso del título frente a las frases de objetivo de la propuesta. */
const TITLE_WEIGHT = 0.65;
/** Mínimo de coincidencia en el título para hablar de «mismo propósito». */
const MIN_TITLE = 0.25;

function idfOf(lists: string[][]): Map<string, number> {
  const df = new Map<string, number>();
  for (const list of lists) for (const term of new Set(list)) df.set(term, (df.get(term) ?? 0) + 1);
  const n = lists.length;
  return new Map([...df].map(([term, count]) => [term, Math.log((n + 1) / (count + 0.5))]));
}

/** Prepara todos los temas una sola vez (pesos TF-IDF de todo el conjunto). */
export function buildTopicIndex(topics: TopicText[]): TopicIndex {
  const docs = topics.map((topic) => {
    // Registra cómo se escribe cada palabra del título (con tildes) antes de partirlo sin ellas.
    terms(topic.title);
    const { what, who } = splitTitle(topic.title);
    const whoTerms = new Set(terms(who));
    // De la propuesta solo las frases de objetivo, sin la institución.
    const goals = terms(purposeText(topic.problem)).filter((term) => !whoTerms.has(term));
    return { id: topic.id, who: [...whoTerms], title: terms(what), goals };
  });
  const titleIdf = idfOf(docs.map((doc) => doc.title));
  const goalsIdf = idfOf(docs.map((doc) => doc.goals));
  return new Map(
    docs.map((doc) => [doc.id, { id: doc.id, who: doc.who, title: vectorize(doc.title, titleIdf), goals: vectorize(doc.goals, goalsIdf) }]),
  );
}

/** Compara un tema ya indexado con todos los demás del índice. */
export function matchesFor(index: TopicIndex, id: number, limit = 5): TopicMatch[] {
  const me = index.get(id);
  if (!me) return [];
  return [...index.values()]
    .filter((other) => other.id !== id)
    .map((other) => {
      const title = cosine(me.title, other.title);
      const goals = cosine(me.goals, other.goals);
      // Si alguno no tiene propuesta escrita (o no dice su objetivo), se juzga solo por el título.
      const score = me.goals.size && other.goals.size ? TITLE_WEIGHT * title.score + (1 - TITLE_WEIGHT) * goals.score : title.score;
      // Sin institución en ninguno de los dos (temas generales): se comparan solo por lo que hacen.
      const sameBeneficiary =
        (!me.who.length && !other.who.length) || (me.who.length > 0 && other.who.length > 0 && overlap(me.who, other.who) >= 0.6);
      // Mismo propósito: hacen lo mismo y para la misma institución. Lo mismo en otro lugar solo se avisa.
      const level: SimilarityLevel | null =
        sameBeneficiary && score >= SAME_PURPOSE && title.score >= MIN_TITLE ? "same" : score >= SIMILAR ? "similar" : null;
      const reasons = [...new Set([...title.shared, ...goals.shared].map(([term]) => label(term)))].slice(0, 4);
      return { id: other.id, level, score: Math.round(score * 100) / 100, reasons, sameBeneficiary };
    })
    .filter((match): match is TopicMatch => match.level !== null)
    .sort((a, b) => (a.level === b.level ? b.score - a.score : a.level === "same" ? -1 : 1))
    .slice(0, limit);
}

/** Compara un tema con todos los demás (arma el índice en el momento). */
export function findSimilarTopics(target: TopicText, others: TopicText[], limit = 5): TopicMatch[] {
  const index = buildTopicIndex([target, ...others.filter((other) => other.id !== target.id)]);
  return matchesFor(index, target.id, limit);
}

function overlap(a: string[], b: string[]): number {
  const set = new Set(b);
  const common = a.filter((term) => set.has(term)).length;
  return common / Math.min(a.length, b.length);
}

/** Qué tan en serio tomar un parecido: guía el color, el ícono y el orden en la revisión. */
export type SimilarityTier = "conflict" | "attention" | "review" | "reference";

export const TIER_LABELS: Record<SimilarityTier, string> = {
  conflict: "Conflicto",
  attention: "Tomar en cuenta",
  review: "Revisar",
  reference: "Referencia",
};

/** Mismo propósito → conflicto; desde 90 % → tomar en cuenta; desde 75 % → revisar; el resto, referencia. */
export function similarityTier(level: SimilarityLevel, score: number): SimilarityTier {
  if (level === "same") return "conflict";
  if (score >= 0.9) return "attention";
  if (score >= 0.75) return "review";
  return "reference";
}

const TIER_ORDER: SimilarityTier[] = ["conflict", "attention", "review", "reference"];
/** El nivel más grave de una lista (o null si está vacía). */
export function worstTier(tiers: SimilarityTier[]): SimilarityTier | null {
  return TIER_ORDER.find((tier) => tiers.includes(tier)) ?? null;
}

/**
 * Parte un título en trozos marcando las palabras que comparte (por su raíz o sinónimo) con otro,
 * para resaltarlas al comparar.
 */
export function sharedWords(text: string, other: string): { text: string; shared: boolean }[] {
  const otherTerms = new Set(terms(other));
  return text
    .split(/(\s+)/)
    .filter(Boolean)
    .map((piece) => {
      const [term] = terms(piece);
      return { text: piece, shared: Boolean(term && otherTerms.has(term)) };
    });
}
