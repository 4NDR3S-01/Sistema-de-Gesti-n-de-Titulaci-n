/**
 * Catálogos para generar personas y lugares creíbles de Manabí (datos de prueba del prototipo).
 * Nada de esto es de personas reales: los nombres se combinan al azar.
 */

export const nombresMujer = [
  "María José", "Gabriela", "Daniela", "Valeria", "Andrea", "Carolina", "Paola", "Jessica", "Karla", "Lisbeth",
  "Mayra", "Nathaly", "Dayana", "Michelle", "Génesis", "Melany", "Ariana", "Doménica", "Fernanda", "Juliana",
  "Katherine", "Mariuxi", "Narcisa", "Roxana", "Stefany", "Tatiana", "Viviana", "Kerly", "Joselyn", "Anahí",
  "Cinthya", "Diana", "Evelyn", "Gissella", "Ingrid", "Johanna", "Leonela", "Mónica", "Camila", "Allison",
];
export const segundosMujer = [
  "Alejandra", "Estefanía", "Belén", "Lisseth", "Monserrate", "Mercedes", "Elizabeth", "Isabel", "Nicole", "Lucía",
  "Margarita", "Vanessa", "Cecilia", "Patricia", "Jazmín", "Dolores", "Abigail", "Rocío",
];
export const nombresHombre = [
  "Andrés", "Bryan", "Carlos", "Cristhian", "Darwin", "Eduardo", "Fabricio", "Fernando", "Gabriel", "Héctor",
  "Iván", "Jefferson", "Jhon", "Jorge", "José Luis", "Juan Carlos", "Kevin", "Leonardo", "Luis", "Marcos",
  "Mario", "Miguel", "Néstor", "Óscar", "Patricio", "Ricardo", "Roberto", "Sebastián", "Steven", "Wilmer",
  "Wellington", "Xavier", "Byron", "Danny", "Jairo", "Joel", "Josué", "Holger", "Erick", "Alexander",
];
export const segundosHombre = [
  "Alberto", "Javier", "Antonio", "Fernando", "Gregorio", "Ramón", "Vicente", "David", "Israel", "Enrique",
  "Andrés", "Manuel", "Alfonso", "Rafael", "Daniel", "Ignacio", "Esteban", "Paúl",
];
export const apellidos = [
  "Zambrano", "Mendoza", "Cedeño", "Vélez", "Macías", "Loor", "Intriago", "Moreira", "Delgado", "Alcívar",
  "Pinargote", "Bravo", "Chávez", "García", "Mero", "Ponce", "Palma", "Anchundia", "Quiroz", "Vera",
  "Muentes", "Cevallos", "Briones", "Solórzano", "Pico", "Santana", "Rivera", "Rodríguez", "Villacreses", "Arteaga",
  "Andrade", "Barcia", "Saltos", "Farías", "Reyes", "Lucas", "Mantuano", "Ganchozo", "Holguín", "Figueroa",
  "Valencia", "Toala", "Murillo", "Chica", "Ávila", "Espinales", "Zamora", "Párraga", "Castro", "Burgos",
  "Lino", "Sornoza", "Rezabala", "Tuárez", "Pazmiño", "Molina", "Demera", "Cantos", "Calderón", "Ormaza",
  "Mieles", "Bermello", "Basurto", "Guillén", "Cobeña", "Montesdeoca", "Navarrete", "Ortiz", "Quijije", "Rosado",
];

/** Cantones de Manabí con parroquias y barrios o calles reales para armar direcciones. */
export const cantones = [
  {
    canton: "Manta",
    peso: 34,
    parroquias: ["Manta", "Tarqui", "Los Esteros", "Eloy Alfaro", "San Mateo"],
    lugares: [
      "Barrio Santa Martha, calle 112 y avenida 109",
      "Ciudadela Universitaria, calle 8 de Enero",
      "Urbanización Ciudad del Mar, manzana C, villa 14",
      "Barrio Jocay, calle J-5 y avenida J-2",
      "Los Esteros, calle 113 y avenida 105",
      "Barrio La Aurora, avenida 4 de Noviembre",
      "Altagracia, calle 304 y avenida 207",
      "Barrio Córdova, calle 13 y avenida 24",
      "Ciudadela El Murciélago, calle M-2",
      "Barrio Miraflores, avenida 30 y calle 22",
    ],
  },
  {
    canton: "Portoviejo",
    peso: 22,
    parroquias: ["Portoviejo", "12 de Marzo", "Andrés de Vera", "Picoazá", "San Pablo", "Colón"],
    lugares: [
      "Ciudadela Los Tamarindos, calle Los Ceibos",
      "Avenida Manabí y calle Pedro Gual",
      "Barrio San José, calle Ricaurte",
      "Urbanización Ciudad Nueva, manzana 8",
      "Calle Olmedo y Chile, centro",
      "Ciudadela La Paz, calle 3",
    ],
  },
  { canton: "Montecristi", peso: 10, parroquias: ["Montecristi", "Aníbal San Andrés", "La Pila"], lugares: ["Calle 23 de Octubre y Bolívar", "Barrio El Chorrillo", "Vía a Manta, sector Colorado", "Barrio San Agustín"] },
  { canton: "Jaramijó", peso: 6, parroquias: ["Jaramijó"], lugares: ["Barrio Las Peñas", "Avenida Pacífico, sector Bellavista", "Barrio Pueblo Nuevo"] },
  { canton: "Rocafuerte", peso: 4, parroquias: ["Rocafuerte"], lugares: ["Calle 9 de Octubre y Sucre", "Sitio Las Jaguas"] },
  { canton: "Chone", peso: 6, parroquias: ["Chone", "Santa Rita"], lugares: ["Barrio Los Naranjos, calle Atahualpa", "Avenida Amazonas y Bolívar", "Ciudadela Tarqui"] },
  { canton: "Jipijapa", peso: 5, parroquias: ["Jipijapa", "San Lorenzo de Jipijapa"], lugares: ["Barrio Parrales y Guale", "Calle Sucre y Montalvo"] },
  { canton: "Sucre", peso: 4, parroquias: ["Bahía de Caráquez", "Leónidas Plaza"], lugares: ["Malecón Alberto Santos", "Barrio Bellavista, calle Ascázubi"] },
  { canton: "Santa Ana", peso: 3, parroquias: ["Santa Ana de Vuelta Larga"], lugares: ["Calle Vicente Macías", "Barrio San Antonio"] },
  { canton: "Pedernales", peso: 3, parroquias: ["Pedernales"], lugares: ["Avenida Plaza Acosta", "Barrio Los Laureles"] },
  { canton: "El Carmen", peso: 3, parroquias: ["El Carmen"], lugares: ["Avenida Chone, kilómetro 1", "Barrio 24 de Mayo"] },
];

export const dominiosPersonales = ["gmail.com", "gmail.com", "gmail.com", "hotmail.com", "outlook.com", "yahoo.com"];

/** Docentes: grado, título y materias que dicta. */
export const titulosDocente = [
  { grado: "Ing.", titulo: "Magíster en Software", materias: ["Ingeniería de Software", "Programación Web", "Arquitectura de Software"] },
  { grado: "Ing.", titulo: "Magíster en Sistemas de Información", materias: ["Sistemas de Información", "Bases de Datos", "Gestión de Proyectos"] },
  { grado: "Ing.", titulo: "Magíster en Gestión de Tecnologías de la Información", materias: ["Gobierno de TI", "Auditoría Informática", "Gestión de Servicios"] },
  { grado: "Ing.", titulo: "Magíster en Seguridad Informática", materias: ["Seguridad Informática", "Criptografía", "Redes"] },
  { grado: "Ing.", titulo: "Magíster en Redes y Telecomunicaciones", materias: ["Redes de Computadoras", "Telecomunicaciones", "Sistemas Operativos"] },
  { grado: "Ing.", titulo: "Magíster en Ciencia de Datos", materias: ["Minería de Datos", "Estadística", "Inteligencia de Negocios"] },
  { grado: "Ing.", titulo: "Magíster en Inteligencia Artificial", materias: ["Inteligencia Artificial", "Aprendizaje Automático", "Programación"] },
  { grado: "PhD.", titulo: "Doctor en Ciencias Informáticas", materias: ["Metodología de la Investigación", "Algoritmos", "Computación Paralela"] },
  { grado: "Lic.", titulo: "Magíster en Educación", materias: ["Comunicación Oral y Escrita", "Ética Profesional", "Metodología de la Investigación"] },
  { grado: "Econ.", titulo: "Magíster en Administración de Empresas", materias: ["Emprendimiento", "Gestión Empresarial", "Formulación de Proyectos"] },
  { grado: "Mat.", titulo: "Magíster en Matemática Aplicada", materias: ["Cálculo", "Álgebra Lineal", "Matemáticas Discretas"] },
];

/** Lugares de defensa dentro del campus. */
export const lugares = [
  "Auditorio de la Facultad, edificio FACCI",
  "Sala de Grados, edificio central",
  "Aula 301, edificio FACCI",
  "Aula 204, edificio FACCI",
  "Laboratorio de Software 2",
  "Laboratorio de Redes",
  "Sala de Sesiones del Decanato",
  "Aula Magna, bloque B",
];

export const motivosPermiso = ["Vacaciones", "Permiso médico", "Capacitación en Quito", "Comisión de servicios", "Congreso internacional"];
