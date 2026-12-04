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
        a: "En «Tribunales de defensa» elige un tema aprobado y completa la fecha, la hora, el lugar, el presidente/a, los dos docentes evaluadores y el tutor/a. La defensa dura una hora. Los estudiantes reciben la convocatoria por correo, con el archivo para su calendario, y una notificación.",
      },
      {
        q: "¿Cómo cambio la fecha o el lugar?",
        a: "Elimina la convocatoria y asígnala de nuevo con los datos correctos. Los estudiantes reciben el aviso y en «Mi defensa» ven que se reprogramó; si se suscribieron con Google u Outlook, su calendario se actualiza solo.",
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
      a: "Los docentes no inician sesión: se eligen como tutores y como integrantes de los tribunales.",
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
