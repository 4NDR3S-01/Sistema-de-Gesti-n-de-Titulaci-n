/**
 * Temas de titulación creíbles para Software y Tecnologías de la Información, y una propuesta de
 * unas 800 palabras armada por secciones (problema, objetivos, justificación, metodología…).
 */

const lugares = [
  { donde: "el Centro de Salud Tipo C de Manta", quien: "los pacientes y el personal de salud" },
  { donde: "el GAD Municipal de Montecristi", quien: "los ciudadanos y los funcionarios municipales" },
  { donde: "la Unidad Educativa Fiscal 5 de Junio de Manta", quien: "los docentes, estudiantes y representantes" },
  { donde: "las asociaciones pesqueras artesanales de Jaramijó", quien: "los pescadores y sus familias" },
  { donde: "los emprendimientos turísticos de Puerto López", quien: "los propietarios y los visitantes" },
  { donde: "una cooperativa de ahorro y crédito de Chone", quien: "los socios y los asesores de crédito" },
  { donde: "los talleres artesanales de paja toquilla de Montecristi", quien: "los artesanos y sus compradores" },
  { donde: "la Facultad de Ciencias de la Vida y Tecnologías de la ULEAM", quien: "los estudiantes, docentes y autoridades" },
  { donde: "las tiendas de barrio de Tarqui", quien: "los tenderos y sus clientes" },
  { donde: "una clínica veterinaria de Portoviejo", quien: "los veterinarios y los dueños de mascotas" },
  { donde: "el mercado municipal de Tarqui", quien: "los comerciantes y los compradores" },
  { donde: "las fincas cacaoteras de Chone", quien: "los productores y los técnicos agrícolas" },
  { donde: "una empresa procesadora de atún de Manta", quien: "los operarios y el área administrativa" },
  { donde: "el Cuerpo de Bomberos de Jaramijó", quien: "el personal operativo y la ciudadanía" },
  { donde: "la biblioteca de la ULEAM", quien: "los lectores y el personal de la biblioteca" },
  { donde: "un laboratorio clínico de Portoviejo", quien: "los pacientes y los laboratoristas" },
  { donde: "las unidades de transporte urbano de Manta", quien: "los usuarios y los operadores" },
  { donde: "una ferretería mayorista de Montecristi", quien: "los vendedores y los clientes" },
  { donde: "los centros de desarrollo infantil de Portoviejo", quien: "las educadoras y los padres de familia" },
  { donde: "una hostería de Pedernales", quien: "los huéspedes y el personal de recepción" },
  { donde: "el Hospital Básico de Jipijapa", quien: "los pacientes y el personal médico" },
  { donde: "las juntas de agua potable rurales de Santa Ana", quien: "los usuarios y los directivos de la junta" },
];

const software = [
  { t: "Sistema web para la gestión de citas médicas en {d}", obj: "agendar y dar seguimiento a las citas médicas", area: "la salud" },
  { t: "Aplicación móvil para el control de inventario en {d}", obj: "registrar entradas, salidas y existencias de productos", area: "el comercio" },
  { t: "Plataforma web para el registro y seguimiento de trámites en {d}", obj: "registrar y consultar el estado de los trámites", area: "la gestión pública" },
  { t: "Modelo de aprendizaje automático para predecir la deserción estudiantil en {d}", obj: "anticipar qué estudiantes podrían abandonar sus estudios", area: "la educación" },
  { t: "Chatbot con inteligencia artificial para la atención de consultas frecuentes en {d}", obj: "responder las consultas frecuentes a cualquier hora", area: "la atención al usuario" },
  { t: "Sistema de facturación electrónica integrado con el SRI para {d}", obj: "emitir comprobantes electrónicos válidos", area: "la tributación" },
  { t: "Aplicación móvil de pedidos a domicilio para {d}", obj: "recibir y despachar pedidos desde el teléfono", area: "el comercio local" },
  { t: "Sistema web de reservas en línea para {d}", obj: "reservar servicios y confirmar la disponibilidad", area: "el turismo" },
  { t: "Plataforma de comercio electrónico para {d}", obj: "vender sus productos en línea", area: "el emprendimiento" },
  { t: "Sistema de gestión de historias clínicas electrónicas para {d}", obj: "registrar y consultar las historias clínicas", area: "la salud" },
  { t: "Aplicación web progresiva para el control de asistencia del personal de {d}", obj: "registrar entradas y salidas del personal", area: "el talento humano" },
  { t: "Sistema de recomendación de productos basado en filtrado colaborativo para {d}", obj: "sugerir productos según las compras anteriores", area: "el comercio" },
  { t: "Dashboard de inteligencia de negocios para la toma de decisiones en {d}", obj: "visualizar indicadores clave de gestión", area: "la administración" },
  { t: "Sistema de trazabilidad de la producción para {d}", obj: "seguir cada lote desde su origen hasta la venta", area: "la producción" },
];

const ti = [
  { t: "Diseño de una red inalámbrica segura para {d}", obj: "brindar conectividad estable y protegida", area: "la infraestructura de red" },
  { t: "Auditoría de seguridad de la información basada en la norma ISO 27001 para {d}", obj: "identificar y tratar los riesgos de seguridad", area: "la seguridad informática" },
  { t: "Migración a la nube de los servicios informáticos de {d}", obj: "reducir costos y mejorar la disponibilidad de los servicios", area: "la computación en la nube" },
  { t: "Implementación de un sistema de videovigilancia IP para {d}", obj: "monitorear en tiempo real las instalaciones", area: "la seguridad física" },
  { t: "Prototipo IoT para el monitoreo de la calidad del agua en {d}", obj: "medir parámetros del agua y alertar a tiempo", area: "el ambiente" },
  { t: "Plan de continuidad del negocio y recuperación ante desastres para {d}", obj: "mantener los servicios ante fallas o desastres", area: "la gestión de riesgos" },
  { t: "Análisis de vulnerabilidades en la infraestructura tecnológica de {d}", obj: "encontrar y corregir vulnerabilidades", area: "la ciberseguridad" },
  { t: "Implementación de una mesa de servicios basada en ITIL 4 para {d}", obj: "atender y resolver incidentes tecnológicos", area: "la gestión de servicios de TI" },
  { t: "Sistema de monitoreo de red con herramientas de software libre para {d}", obj: "detectar caídas y saturación de la red", area: "la administración de redes" },
  { t: "Modelo de gobierno de TI basado en COBIT 2019 para {d}", obj: "alinear la tecnología con los objetivos institucionales", area: "el gobierno de TI" },
  { t: "Prototipo IoT de riego automatizado para {d}", obj: "regar según la humedad del suelo", area: "la agricultura" },
  { t: "Análisis de datos abiertos para la toma de decisiones en {d}", obj: "convertir datos dispersos en información útil", area: "la analítica de datos" },
];

/** Devuelve `count` temas sin repetir para la carrera (software o ti). */
export function temas(rand, career, count) {
  const base = career === "ti" ? ti : software;
  const all = [];
  for (const tema of base) for (const lugar of lugares) all.push({ ...tema, ...lugar, titulo: tema.t.replace("{d}", lugar.donde) });
  const out = [];
  while (out.length < count && all.length) out.push(all.splice(Math.floor(rand() * all.length), 1)[0]);
  return out;
}

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

/** Propuesta de unas 800 palabras (el formato admite hasta 1.200). */
export function propuesta(rand, tema) {
  const { donde, quien, obj, area } = tema;
  const secciones = [
    pick(rand, [
      `En la provincia de Manabí, ${area} ha cambiado de forma acelerada durante los últimos años, sobre todo después del terremoto de 2016 y de la pandemia, que obligaron a muchas instituciones a replantear la manera en que atienden a sus usuarios. En ${donde}, los procesos que permiten ${obj} todavía se realizan en buena parte de forma manual, con hojas de cálculo, cuadernos de registro y mensajes enviados por aplicaciones de mensajería. Esta forma de trabajo funcionó mientras el volumen de información era pequeño, pero hoy provoca demoras, errores de digitación y pérdida de datos que afectan directamente a ${quien}.`,
      `La transformación digital es una prioridad para las organizaciones de Manabí que buscan ser más eficientes y cercanas a sus usuarios. Sin embargo, en ${donde} la información necesaria para ${obj} se encuentra dispersa entre documentos físicos, archivos personales de los funcionarios y conversaciones informales. Esta dispersión dificulta conocer la situación real en un momento dado y obliga a repetir tareas que podrían automatizarse, lo que genera malestar en ${quien} y retrasa la atención.`,
    ]),
    pick(rand, [
      `Durante las visitas de diagnóstico realizadas se identificó que el personal dedica varias horas a la semana a consolidar información que ya existe en otros registros, y que no se cuenta con reportes confiables para la toma de decisiones. Además, ${quien} no disponen de un canal formal para consultar el estado de sus solicitudes, por lo que deben acudir de manera presencial o llamar por teléfono en repetidas ocasiones. Esta situación aumenta los tiempos de espera, genera reclamos y limita la capacidad de la institución para planificar sus recursos. El problema central puede formularse así: ¿de qué manera una solución tecnológica puede ${obj} en ${donde}, reduciendo los tiempos y los errores del proceso actual?`,
      `En las entrevistas realizadas con ${quien} se evidenció que los principales inconvenientes son la falta de información oportuna, la duplicidad de registros y la ausencia de indicadores que permitan evaluar el servicio. Las decisiones se toman a partir de la experiencia y no de datos verificables, lo que provoca que los recursos no siempre se asignen donde más se necesitan. Por ello, el problema de investigación se plantea en los siguientes términos: la ausencia de una herramienta tecnológica adecuada para ${obj} en ${donde} ocasiona demoras, errores y una baja satisfacción de los usuarios.`,
    ]),
    `El objetivo general de este trabajo es desarrollar e implementar una solución tecnológica que permita ${obj} en ${donde}, aplicando buenas prácticas de ingeniería y estándares de calidad reconocidos. Para alcanzarlo se plantean los siguientes objetivos específicos: diagnosticar la situación actual del proceso mediante entrevistas, encuestas y observación directa; definir los requisitos funcionales y no funcionales junto con los usuarios clave; diseñar la arquitectura de la solución y su modelo de datos; construir la solución de forma incremental, validando cada entrega con los interesados; y evaluar los resultados obtenidos comparando los indicadores del proceso antes y después de la implementación.`,
    pick(rand, [
      `La justificación de esta propuesta se sustenta en tres aspectos. En lo social, beneficia directamente a ${quien}, que contarán con un servicio más rápido, transparente y disponible desde cualquier lugar. En lo institucional, permite a ${donde} disponer de información confiable para planificar, rendir cuentas y cumplir con la normativa vigente, incluida la Ley Orgánica de Protección de Datos Personales. En lo académico, el trabajo integra los conocimientos adquiridos durante la carrera en programación, bases de datos, redes, gestión de proyectos y metodología de la investigación, y aporta un caso aplicado que puede servir de referencia para otras instituciones de la provincia con necesidades similares.`,
      `Este trabajo es pertinente porque responde a una necesidad concreta del entorno y se alinea con el Plan de Creación de Oportunidades y con los objetivos de desarrollo sostenible relacionados con la innovación y la reducción de desigualdades. Su impacto se refleja en ${quien}, que verán reducidos los tiempos de atención, y en ${donde}, que podrá tomar decisiones basadas en datos. Desde la universidad, fortalece la vinculación con la sociedad y demuestra que las soluciones tecnológicas desarrolladas por estudiantes pueden resolver problemas reales con recursos limitados y herramientas de software libre.`,
    ]),
    pick(rand, [
      `La investigación tendrá un enfoque mixto. En la fase cuantitativa se aplicarán encuestas a una muestra representativa de ${quien} para medir los tiempos actuales del proceso y su nivel de satisfacción; en la fase cualitativa se realizarán entrevistas semiestructuradas a los responsables del área. Para el desarrollo se utilizará la metodología ágil Scrum, organizada en iteraciones de dos semanas con entregas funcionales revisadas por los usuarios. La solución se construirá con tecnologías de código abierto, una base de datos relacional y una arquitectura por capas que facilite su mantenimiento. La calidad se evaluará con base en la norma ISO/IEC 25010, considerando la adecuación funcional, la usabilidad, la seguridad y la eficiencia de desempeño.`,
      `El trabajo seguirá un diseño de investigación aplicada con alcance descriptivo y propositivo. Se empleará la metodología de desarrollo incremental, iniciando con el levantamiento de requisitos mediante historias de usuario y prototipos de baja fidelidad validados por ${quien}. Cada incremento incluirá pruebas unitarias, pruebas de integración y pruebas de aceptación con usuarios reales. Para la recolección de datos se utilizarán cuestionarios, fichas de observación y los registros históricos disponibles. Los resultados se analizarán con estadística descriptiva y se compararán con la línea base levantada al inicio, de modo que se pueda demostrar objetivamente la mejora alcanzada.`,
    ]),
    `Como resultados esperados se plantea contar con una solución en funcionamiento, documentada y entregada a ${donde}, junto con un manual de usuario, un manual técnico y una capacitación al personal encargado. Se espera reducir en al menos un cuarenta por ciento el tiempo que hoy toma el proceso, eliminar la duplicidad de registros y disponer de reportes actualizados en tiempo real. Asimismo, se prevé que ${quien} puedan consultar la información que les corresponde sin necesidad de acudir de forma presencial, lo que mejorará su percepción del servicio y la imagen de la institución.`,
    `Finalmente, el proyecto considera su sostenibilidad en el tiempo. Se elegirán herramientas sin costo de licencias, se documentará el código fuente y se acordará con ${donde} un responsable que administre la solución una vez concluido el trabajo de titulación. Los riesgos identificados, como la resistencia al cambio, la conectividad limitada en algunos sectores o la disponibilidad del personal para las pruebas, se atenderán con capacitaciones cortas, un funcionamiento que tolere conexiones lentas y un cronograma flexible acordado desde el inicio. Con ello se busca que la solución no quede solo como un prototipo académico, sino que aporte de forma real y duradera a la comunidad manabita.`,
  ];
  return secciones.join("\n\n");
}

/** Proyectos a los que se articula el trabajo. */
export const articulaciones = {
  investigacion: [
    "Proyecto de investigación «Transformación digital de las MiPymes de Manabí»",
    "Programa de investigación «Tecnologías emergentes para el desarrollo sostenible»",
    "Proyecto de investigación «Ciberseguridad en instituciones públicas de la zona 4»",
  ],
  vinculacion: [
    "Proyecto de vinculación «Alfabetización digital para comunidades de Manta»",
    "Proyecto de vinculación «Soluciones tecnológicas para emprendimientos de la economía popular»",
    "Programa de vinculación «ULEAM conectada con su comunidad»",
  ],
  docencia: [
    "Asignatura Ingeniería de Requisitos, octavo semestre",
    "Asignatura Gestión de Proyectos de Software, noveno semestre",
    "Asignatura Seguridad de la Información, noveno semestre",
  ],
};

/** Observaciones de una devolución, como las escribe secretaría. */
export const observacionesDevolucion = [
  "El título debe ser una oración enunciativa, clara y sin abreviaturas.",
  "La propuesta no alcanza las 800 palabras sugeridas: amplía el problema, los objetivos y la justificación.",
  "Revisa la ortografía y la redacción de la propuesta.",
  "La modalidad elegida no corresponde con la propuesta: revísala.",
  "El objetivo general no guarda relación con el problema planteado. Reformúlalo.",
  "La metodología es muy general: indica cómo vas a recolectar y analizar los datos.",
  "El tutor sugerido ya tiene el cupo completo este periodo; sugiere otro docente de tu línea.",
  "La firma no coincide con la de tu cédula. Vuelve a firmar el formato.",
];
