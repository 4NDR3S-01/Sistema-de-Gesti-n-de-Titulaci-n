import { describe, expect, it } from "vitest";
import { beneficiary, findSimilarTopics, sharedWords, similarityTier, splitTitle, terms, worstTier } from "@/lib/topic-similarity";

const filler =
  "La transformación digital es una prioridad para las organizaciones de la provincia. El trabajo seguirá un diseño de investigación aplicada con alcance descriptivo.";

const corpus = [
  {
    id: 1,
    title: "Implementación de un sistema de videovigilancia IP para las tiendas de barrio de Tarqui",
    problem: `${filler} El objetivo es implementar cámaras IP para monitorear en tiempo real las instalaciones y prevenir robos.`,
  },
  {
    id: 2,
    title: "Sistema web de reservas en línea para las tiendas de barrio de Tarqui",
    problem: `${filler} El objetivo es permitir que los clientes reserven productos y confirmen la disponibilidad desde su casa.`,
  },
  {
    id: 3,
    title: "Implementación de un sistema de videovigilancia IP para el GAD Municipal de Montecristi",
    problem: `${filler} El objetivo es implementar cámaras IP para monitorear en tiempo real las instalaciones municipales.`,
  },
  {
    id: 4,
    title: "Dashboard de inteligencia de negocios para la toma de decisiones en una cooperativa de ahorro de Chone",
    problem: `${filler} Se propone un tablero con indicadores para apoyar las decisiones de la gerencia.`,
  },
  {
    id: 5,
    title: "Migración a la nube de los servicios informáticos de una ferretería de Montecristi",
    problem: `${filler} Se busca trasladar los servidores a la nube para reducir costos.`,
  },
];

describe("splitTitle", () => {
  it("separa lo que se hace de para quién", () => {
    expect(splitTitle("Sistema web de reservas para las tiendas de barrio de Tarqui")).toEqual({
      what: "sistema web de reservas",
      who: "tiendas de barrio de tarqui",
    });
  });
  it("usa el último corte cuando hay varios", () => {
    expect(splitTitle("Dashboard para la toma de decisiones en una cooperativa de Chone").who).toBe("cooperativa de chone");
  });
  it("sin institución todo es lo que se hace", () => {
    expect(splitTitle("Migración a la nube").who).toBe("");
  });
});

describe("terms", () => {
  it("unifica sinónimos y quita tildes y plurales", () => {
    expect(terms("Cámaras de seguridad")).toEqual(terms("videovigilancia"));
    expect(terms("aplicación móvil")).toEqual(terms("app para celular"));
  });
  it("quita palabras vacías", () => {
    expect(terms("para el uso de la")).toEqual(["uso"]);
  });
});

describe("beneficiary", () => {
  it("normaliza la institución", () => {
    expect(beneficiary("Monitoreo para los negocios de barrio de Tarqui")).toEqual(
      beneficiary("Cámaras en las tiendas de barrio de Tarqui"),
    );
  });
});

describe("findSimilarTopics", () => {
  it("mismo propósito y misma institución aunque se redacte distinto", () => {
    const twin = {
      id: 99,
      title: "Monitoreo con cámaras de seguridad en los negocios de barrio de Tarqui",
      problem: `${filler} El propósito es instalar cámaras para vigilar en tiempo real los locales y prevenir robos.`,
    };
    const [first] = findSimilarTopics(twin, corpus);
    expect(first).toMatchObject({ id: 1, level: "same", sameBeneficiary: true });
    expect(first.reasons).toContain("videovigilancia");
  });

  it("lo mismo en otra institución solo se marca como parecido", () => {
    const matches = findSimilarTopics(corpus[0], corpus);
    expect(matches.find((match) => match.id === 3)?.level).toBe("similar");
  });

  it("otro trabajo para la misma institución no se marca", () => {
    const matches = findSimilarTopics(corpus[0], corpus);
    expect(matches.find((match) => match.id === 2)).toBeUndefined();
  });

  it("temas distintos no se marcan", () => {
    expect(findSimilarTopics(corpus[4], corpus)).toEqual([]);
  });

  it("temas generales sin institución: mismo tema con otras palabras, tildes y plurales", () => {
    const others = [
      { id: 2, title: "Sistema web para la gestión de inventarios" },
      { id: 3, title: "Efectos de harina de cascara de platano en las galletas artesanales" },
    ];
    const matches = findSimilarTopics({ id: 1, title: "Efecto de la harina de cáscara de plátano en galletas" }, others);
    expect(matches.map((match) => [match.id, match.level])).toEqual([[3, "same"]]);
  });
});

describe("similarityTier", () => {
  it("ordena la gravedad", () => {
    expect(similarityTier("same", 0.5)).toBe("conflict");
    expect(similarityTier("similar", 0.95)).toBe("attention");
    expect(similarityTier("similar", 0.8)).toBe("review");
    expect(similarityTier("similar", 0.62)).toBe("reference");
    expect(worstTier(["reference", "attention", "review"])).toBe("attention");
    expect(worstTier([])).toBeNull();
  });
});

describe("sharedWords", () => {
  it("marca las palabras en común, con sinónimos y sin tildes", () => {
    const pieces = sharedWords("Cámaras para las tiendas de Tarqui", "Videovigilancia en los negocios de Tarqui");
    expect(pieces.filter((piece) => piece.shared).map((piece) => piece.text)).toEqual(["Cámaras", "tiendas", "Tarqui"]);
    expect(pieces.map((piece) => piece.text).join("")).toBe("Cámaras para las tiendas de Tarqui");
  });
});
