/**
 * Preguntas frecuentes de cada rol. Es la única fuente: la usan la página «Ayuda» de la web y
 * la app (GET /api/v1/help). Las respuestas describen lo que hace el sistema, sin suposiciones.
 */
import type { AppRole } from "@/lib/auth-roles";

export type HelpItem = { q: string; a: string };
export type HelpTopic = { title: string; items: HelpItem[] };

export const SUPPORT_EMAIL = "incidencias.diit@uleam.edu.ec";

const student: HelpTopic[] = [
  {
    title: "Empezar",
    items: [
      {
        q: "¿Por dónde empiezo?",
        a: "Completa «Mis datos» (son 6 secciones y aparecen en tu formato oficial). Luego entra a «Registro de tema PAT 2», elige la opción de titulación, la modalidad, escribe tu tema y tu propuesta, firma y envíalo a revisión.",
      },
      {
        q: "Hay datos en «Mis datos» que no puedo cambiar",
        a: "La cédula, el correo institucional, los nombres y apellidos los registra secretaría. Si alguno está mal, pide a secretaría académica que lo corrija.",
      },
      {
        q: "¿Puedo hacer el trabajo en pareja?",
        a: "Sí. En el registro elige «En pareja» e invita a un compañero/a de tu misma carrera. Tu compañero/a acepta la invitación desde su cuenta y cada uno firma su propio formato.",
      },
      {
        q: "¿Cuánto debe medir la propuesta?",
        a: "Hasta 1.200 palabras; se sugieren al menos 800. El contador debajo del campo te indica cuántas llevas.",
      },
    ],
  },
  {
    title: "Firma y envío",
    items: [
      {
        q: "¿Cómo firmo mi formato?",
        a: "Puedes dibujar tu firma con el dedo o el mouse, o subir una foto de tu firma hecha en papel. El sistema quita el fondo y deja solo el trazo. Si prefieres, firma el formato impreso y sube el escaneado.",
      },
      {
        q: "No se reconoce la foto de mi firma",
        a: "Firma en una hoja blanca con tinta oscura (azul o negra), toma la foto con buena luz, sin sombras encima y con la firma centrada. Si aún falla, dibújala en la pantalla.",
      },
      {
        q: "Ya firmé, ¿puedo cambiar la firma?",
        a: "Sí, mientras el registro no esté enviado: toca «Volver a firmar». Si cambias la propuesta o tus datos después de firmar, el sistema te pedirá firmar de nuevo.",
      },
      {
        q: "Envié el registro y quiero corregir algo",
        a: "Si secretaría aún no lo revisa, el líder del registro puede tocar «Retirar de revisión», corregir y volver a enviarlo.",
      },
    ],
  },
  {
    title: "Revisión",
    items: [
      {
        q: "Me devolvieron el registro, ¿qué hago?",
        a: "Lee las observaciones de secretaría en tu registro, corrige lo indicado y envíalo de nuevo. Si cambias la propuesta o los datos, habrá que firmar otra vez.",
      },
      {
        q: "¿Puedo cambiar mi tema ya aprobado?",
        a: "No desde el sistema. Comunícate con secretaría académica.",
      },
      {
        q: "¿Cómo me entero de los cambios?",
        a: "Te avisamos por correo y, si usas la app, con una notificación en tu teléfono. También lo ves en la campana de avisos.",
      },
    ],
  },
  {
    title: "Mi defensa",
    items: [
      {
        q: "¿Cuándo sabré la fecha de mi defensa?",
        a: "Cuando secretaría asigne tu tribunal. Ese momento te llega un correo y una notificación, y en «Mi defensa» ves la fecha, la hora, el lugar y quiénes te evalúan. La defensa dura una hora.",
      },
      {
        q: "¿Cómo la agrego a mi calendario?",
        a: "En «Mi defensa» toca «Agregar a mi calendario». En la app se guarda en el calendario de tu teléfono (te pide permiso la primera vez) y se actualiza sola cuando abres la app. En la web, si eliges Google Calendar u Outlook, también se actualiza sola.",
      },
      {
        q: "¿Y si cambian la fecha o el lugar?",
        a: "Recibes un aviso y en «Mi defensa» aparece cuándo se reprogramó y cómo estaba antes. Si la guardaste desde la app o te suscribiste con Google u Outlook, tu calendario se actualiza solo; si se anula, se borra. Si la agregaste con el archivo, vuelve a agregarla.",
      },
      {
        q: "No puedo asistir o veo un dato incorrecto",
        a: "Comunícate con secretaría académica cuanto antes.",
      },
    ],
  },
  {
    title: "Cuenta y app",
    items: [
      {
        q: "Olvidé mi contraseña",
        a: "Pide a secretaría académica de tu facultad que la restablezca; lleva tu cédula. Luego puedes cambiarla en «Mi cuenta».",
      },
      {
        q: "¿Hay una app para el teléfono?",
        a: "Sí, para Android. Descárgala desde el enlace «App» de la pantalla de inicio de sesión. Con ella firmas con el dedo, ves tu defensa y recibes notificaciones.",
      },
    ],
  },
];

const secretary: HelpTopic[] = [
  {
    title: "Aprobación de temas",
    items: [
      {
        q: "¿Cómo reviso un registro?",
        a: "En «Aprobación de PAT 2», pestaña «Por revisar», abre el registro. Arriba de tu decisión, el sistema ya comprobó las palabras de la propuesta, el tutor/a, los datos y las firmas, y avisa si hay un tema parecido. Elige «Aprobar» o «Devolver». Al devolver, escribe observaciones claras (puedes tocar las frecuentes para agregarlas): el estudiante las ve y recibe un aviso.",
      },
      {
        q: "¿Cómo sé qué corrigieron en un registro reenviado?",
        a: "Si lo devolviste antes, el registro muestra arriba tus observaciones de entonces y qué cambiaron los estudiantes desde la devolución.",
      },
      {
        q: "Aprobé un tema por error, ¿puedo deshacerlo?",
        a: "Sí, mientras no tenga tribunal: en el registro, toca «¿Lo aprobaste por error?», escribe el motivo y «Revertir aprobación». Vuelve a «Por revisar» y los estudiantes reciben el motivo. Si ya tiene tribunal, primero anula su convocatoria.",
      },
      {
        q: "¿Puedo ver el formato oficial?",
        a: "Sí, desde el registro puedes abrir el PDF con las firmas tal como se imprimirá.",
      },
    ],
  },
  {
    title: "Tribunales de defensa",
    items: [
      {
        q: "¿Cómo asigno un tribunal?",
        a: "En «Tribunales de defensa», pestaña «Por asignar», toca «Asignar» en el tema. Elige al presidente/a, los dos evaluadores, el tutor/a y el lugar; la semana se pinta de verde donde todos están libres (o toca «Buscar el primer horario libre»). Toca una hora verde y «Publicar convocatoria». La defensa dura una hora, de lunes a viernes, entre 07:00 y 20:00.",
      },
      {
        q: "¿Qué es un borrador de tribunal?",
        a: "Si aún no tienes a todos, toca «Guardar borrador»: aparta la hora para esos docentes y el lugar, pero el estudiante no lo ve ni recibe avisos. Complétalo después desde «Por asignar» o proponiendo docentes en «Disponibilidad docente», y publícalo cuando esté listo.",
      },
      {
        q: "¿Por qué una hora sale ocupada?",
        a: "Porque algún docente tiene clase u otra defensa (también en borrador), o el lugar ya tiene otra defensa a esa hora. Toca la celda y el sistema te dice exactamente quién y por qué.",
      },
      {
        q: "¿Qué pasa con los feriados y los permisos de los docentes?",
        a: "Administración registra en «Docentes» los días sin actividad (ya están los feriados de Ecuador) y los permisos de cada docente (vacaciones, licencia, comisión). Esos días no se pueden agendar defensas ni asignar a ese docente; la semana los muestra ocupados y el sistema dice el motivo.",
      },
      {
        q: "¿Qué es un «choque nuevo»?",
        a: "Una defensa ya agendada que ahora choca: por ejemplo, cargaron una clase a esa hora, el docente pidió permiso o lo desactivaron. Aparece en rojo en el «Calendario» con el motivo; ábrela y reprográmala.",
      },
      {
        q: "¿Por qué me pide confirmar cuando la defensa es pronto?",
        a: "Si faltan menos de 48 horas, el correo puede no leerse a tiempo. Confirma que avisarás también por teléfono a los estudiantes y docentes.",
      },
      {
        q: "¿Los docentes reciben la convocatoria?",
        a: "Sí, si administración registró su correo en «Docentes»: les llega con su rol y el archivo de calendario, y también los cambios y las anulaciones. Al que reemplazas le llega que ya no integra el tribunal.",
      },
      {
        q: "¿Cómo veo cuándo está libre un docente?",
        a: "En «Disponibilidad docente» busca su nombre: ves su semana con clases, defensas, borradores y horas libres, y cuántos tribunales integra. Toca una hora libre para proponerlo en el tribunal de un tema.",
      },
      {
        q: "¿Cómo cambio la fecha, el lugar o un docente?",
        a: "En «Calendario» toca la defensa y luego «Reprogramar». Elige la nueva hora en la semana y guarda: los estudiantes reciben el aviso por correo, en «Mi defensa» ven que se reprogramó y su calendario se actualiza. «Anular» solo si la defensa ya no va.",
      },
    ],
  },
];

const people: HelpTopic = {
  title: "Estudiantes y docentes",
  items: [
    {
      q: "Un estudiante olvidó su contraseña",
      a: "En «Estudiantes» búscalo por su cédula, ábrelo y usa «Restablecer contraseña» con una contraseña temporal. Verifica su cédula antes. Se cierran sus sesiones abiertas; pídele que la cambie en «Mi cuenta».",
    },
    {
      q: "¿Puedo corregir los datos de un estudiante?",
      a: "Sí. En «Estudiantes» ábrelo y corrige sus datos personales o académicos, por ejemplo la cédula o la carrera. Registrar estudiantes nuevos lo hace administración.",
    },
    {
      q: "¿Para qué sirven los docentes?",
      a: "Los docentes no inician sesión: se eligen como tutores y como integrantes de los tribunales. Administración los agrega en «Docentes» con su horario de clases; secretaría ve su disponibilidad en «Tribunales de defensa»."
    },
  ],
};

const admin: HelpTopic[] = [
  {
    title: "Administración",
    items: [
      {
        q: "¿Cómo registro a un estudiante?",
        a: "En «Nuevo estudiante» completa sus datos y una contraseña inicial. El estudiante entra con su correo institucional o su cédula y completa el resto en «Mis datos».",
      },
      {
        q: "¿Cómo restablezco una contraseña?",
        a: "En «Usuarios» edita a la persona y escribe una nueva contraseña. Pídele que la cambie en «Mi cuenta» al entrar.",
      },
      {
        q: "¿Dónde cambio carreras, facultades y opciones de titulación?",
        a: "En «Carreras y facultades» y en «Opciones de titulación». Los cambios se reflejan en los formularios de los estudiantes.",
      },
      {
        q: "¿Cómo pruebo que los correos salen?",
        a: "En «Correo y notificaciones» envía un correo de prueba. Si no llega, revisa la configuración del servidor de correo.",
      },
    ],
  },
];

export function helpFor(role: AppRole): HelpTopic[] {
  if (role === "STUDENT") return student;
  if (role === "SECRETARY") return [...secretary, people];
  return [...admin, ...secretary, people];
}
