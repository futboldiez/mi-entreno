import { db, type Exercise, type PlanItem, type Routine } from './db'
import { applyFixes } from './lib/fixes'
import { nowIso } from './lib/dates'
import { BUILTIN_RECIPES } from './recipes'

const C = (e: Omit<Exercise, 'kind' | 'restSec' | 'unit'> & Partial<Pick<Exercise, 'restSec' | 'unit'>>): Exercise =>
  ({ kind: 'compound', restSec: 180, unit: 'reps', ...e })
const I = (e: Omit<Exercise, 'kind' | 'restSec' | 'unit'> & Partial<Pick<Exercise, 'restSec' | 'unit'>>): Exercise =>
  ({ kind: 'isolation', restSec: 75, unit: 'reps', ...e })
const S = (e: Omit<Exercise, 'kind' | 'restSec' | 'unit'> & Partial<Pick<Exercise, 'restSec' | 'unit'>>): Exercise =>
  ({ kind: 'stability', restSec: 45, unit: 'reps', ...e })

const LUMBAR = 'Si reproduce la molestia lumbar, para y sustitúyelo. Registra la molestia.'
/** Placas de 10 libras. */
const PLACA = 4.5
const RODILLA = 'Si notas crujidos con dolor o sensación extraña en la rodilla, reduce el recorrido o sustitúyelo.'

export const BUILTIN_EXERCISES: Exercise[] = [
  // ——— Pecho ———
  C({
    id: 'press-inclinado-mancuernas', name: 'Press inclinado con mancuernas',
    primary: ['Pecho'], secondary: ['Deltoide anterior', 'Tríceps'],
    cues: ['Banco a 30° aprox.; más inclinación carga más el hombro.', 'Escápulas juntas y hacia abajo, pies firmes.', 'Baja controlado hasta notar estiramiento del pecho; codos a unos 45–60° del tronco.', 'Sube sin chocar las mancuernas arriba.'],
    mistakes: ['Abrir los codos a 90° (estrés en el hombro).', 'Rebotar abajo o acortar el recorrido al subir peso.', 'Despegar los glúteos del banco.'],
    warnings: ['Va primero en el día porque es la prioridad de pecho.'],
    alternatives: ['press-inclinado-maquina', 'press-plano-mancuernas'],
  }),
  C({
    id: 'press-plano-mancuernas', name: 'Press plano con mancuernas',
    primary: ['Pecho'], secondary: ['Deltoide anterior', 'Tríceps'],
    cues: ['Escápulas retraídas, ligero arco natural, pies en el suelo.', 'Baja hasta la altura del pecho con control.', 'Antebrazos verticales durante todo el recorrido.'],
    mistakes: ['Bajar demasiado rápido y rebotar.', 'Perder la tensión de las escápulas al final de la serie.'],
    warnings: ['Si los brazos limitan antes que el pecho, revisa el volumen total de empuje.'],
    alternatives: ['press-pecho-maquina', 'press-inclinado-mancuernas'],
  }),
  C({
    id: 'press-inclinado-maquina', name: 'Press inclinado en máquina', restSec: 150,
    primary: ['Pecho'], secondary: ['Deltoide anterior', 'Tríceps'],
    cues: ['Ajusta el asiento para que las asas queden a la altura del pecho alto.', 'Escápulas pegadas al respaldo.'],
    mistakes: ['Asiento demasiado bajo: carga el hombro.'], warnings: [],
    alternatives: ['press-inclinado-mancuernas', 'press-pecho-maquina'],
  }),
  C({
    id: 'press-inclinado-smith', name: 'Press inclinado en Smith', restSec: 150,
    primary: ['Pecho'], secondary: ['Deltoide anterior', 'Tríceps'],
    cues: ['Banco a unos 30° y la barra bajando a la parte alta del pecho.', 'Apunta siempre igual: solo los discos o discos más barra.', 'Baja con control y sube sin despegar los hombros del banco.'],
    mistakes: ['Banco demasiado vertical: el trabajo se va al hombro.', 'Rebotar en el pecho.'],
    warnings: ['Coloca los topes de seguridad antes de empezar.'],
    alternatives: ['press-inclinado-mancuernas', 'press-inclinado-maquina'],
  }),
  C({
    id: 'press-pecho-maquina', name: 'Press de pecho en máquina', restSec: 150,
    primary: ['Pecho'], secondary: ['Deltoide anterior', 'Tríceps'],
    cues: ['Asas a la altura media del pecho.', 'Empuja sin despegar la espalda.'],
    mistakes: ['Bloquear los codos de golpe.'], warnings: [],
    alternatives: ['press-plano-mancuernas', 'press-inclinado-maquina'],
  }),
  C({
    id: 'press-banca', name: 'Press de banca con barra',
    primary: ['Pecho'], secondary: ['Deltoide anterior', 'Tríceps'],
    cues: ['Escápulas juntas y hacia abajo, pies firmes.', 'Baja la barra a la parte media del pecho, con los codos a unos 45–60° del tronco.', 'Apunta el peso total, con la barra incluida.'],
    mistakes: ['Rebotar la barra en el pecho.', 'Abrir los codos a 90°.', 'Despegar los glúteos del banco.'],
    warnings: ['Usa los topes de seguridad o ten a alguien contigo.'],
    alternatives: ['press-plano-mancuernas', 'press-pecho-maquina'],
  }),
  I({
    id: 'aperturas-pec-deck', name: 'Aperturas en pec deck', step: PLACA,
    primary: ['Pecho'], secondary: ['Deltoide anterior'],
    cues: ['Codos ligeramente flexionados y fijos.', 'Abre hasta notar estiramiento sin forzar el hombro.'],
    mistakes: ['Convertirlo en un press doblando los codos.'], warnings: [],
    alternatives: ['press-pecho-maquina'],
  }),
  C({
    id: 'fondos', name: 'Fondos en paralelas', restSec: 150,
    primary: ['Pecho', 'Tríceps'], secondary: ['Deltoide anterior'],
    cues: ['El peso es lastre opcional (déjalo vacío si no usas).', 'Tronco algo inclinado hacia delante para cargar más el pecho.', 'Baja hasta que el brazo quede paralelo al suelo, sin forzar más.'],
    mistakes: ['Hundir los hombros hacia las orejas.', 'Bajar de golpe.'],
    warnings: ['Si molesta la parte delantera del hombro, cambia al press declinado.'],
    alternatives: ['fondos-asistidos', 'press-declinado', 'press-pecho-maquina'],
  }),
  C({
    id: 'fondos-asistidos', name: 'Fondos asistidos', step: PLACA, restSec: 150, assisted: true,
    primary: ['Pecho', 'Tríceps'], secondary: ['Deltoide anterior'],
    cues: ['El peso que apuntas es la asistencia: menos asistencia = más progreso.', 'Tronco algo inclinado hacia delante para cargar más el pecho.', 'Baja hasta que el brazo quede paralelo al suelo, sin forzar más.'],
    mistakes: ['Hundir los hombros hacia las orejas.', 'Bajar de golpe.'],
    warnings: ['Si molesta la parte delantera del hombro, cambia al press declinado.'],
    alternatives: ['fondos', 'press-declinado', 'press-pecho-maquina'],
  }),
  C({
    id: 'press-declinado', name: 'Press declinado', restSec: 150,
    primary: ['Pecho'], secondary: ['Tríceps', 'Deltoide anterior'],
    cues: ['Mancuernas, barra o máquina: usa siempre lo mismo para poder comparar.', 'Baja hacia la parte baja del pecho con control.'],
    mistakes: ['Rebotar en el pecho.'], warnings: [],
    alternatives: ['fondos', 'press-plano-mancuernas'],
  }),
  // ——— Espalda ———
  C({
    id: 'jalon-neutro', name: 'Jalón al pecho con agarre neutro', step: PLACA, restSec: 150,
    primary: ['Dorsal'], secondary: ['Bíceps', 'Espalda media'],
    cues: ['Agarre neutro o algo cerrado (te ayudaba a notar el dorsal).', 'Antes de tirar, baja los hombros alejándolos de las orejas.', 'Lleva los codos hacia los bolsillos, no hacia atrás.', 'Sube controlado hasta estirar del todo.'],
    mistakes: ['Echar el tronco muy atrás y tirar con impulso.', 'Tirar solo con los brazos sin deprimir la escápula.', 'Usar tanto peso que no completas el recorrido.'],
    warnings: ['Si no notas la espalda, baja la carga y mejora el control; el progreso se mide por ejecución y rendimiento.'],
    alternatives: ['jalon-unilateral', 'dominadas-asistidas'],
  }),
  I({
    id: 'jalon-unilateral', name: 'Jalón unilateral en polea', restSec: 90, perSide: true,
    primary: ['Dorsal'], secondary: ['Bíceps'],
    cues: ['Tira el codo hacia la cadera.', 'Útil para corregir diferencias entre lados.'],
    mistakes: ['Girar el tronco para ganar recorrido.'], warnings: [],
    alternatives: ['jalon-neutro'],
  }),
  C({
    id: 'dominadas-asistidas', name: 'Dominadas asistidas', step: PLACA, assisted: true,
    primary: ['Dorsal'], secondary: ['Bíceps', 'Espalda media', 'Core'],
    cues: ['El peso que apuntas es la asistencia: menos asistencia = más progreso.', 'Empieza desde brazos estirados y hombros activos.', 'Sube hasta que la barbilla pase la barra sin balanceo.'],
    mistakes: ['Medio recorrido.', 'Balancear las piernas para subir.'],
    warnings: ['No fuerces repeticiones al fallo durante la readaptación.'],
    alternatives: ['jalon-neutro', 'dominadas'],
  }),
  C({
    id: 'dominadas', name: 'Dominadas',
    primary: ['Dorsal'], secondary: ['Bíceps', 'Espalda media', 'Core'],
    cues: ['El peso es lastre opcional (déjalo vacío si no usas).', 'Recorrido completo y controlado.'],
    mistakes: ['Kipping o balanceo.'], warnings: ['Si haces menos de 5 limpias, usa asistencia o rangos más bajos.'],
    alternatives: ['dominadas-asistidas', 'jalon-neutro'],
  }),
  C({
    id: 'remo-pecho-apoyado', name: 'Remo en T con pecho apoyado', restSec: 150,
    primary: ['Espalda media', 'Dorsal'], secondary: ['Deltoide posterior', 'Bíceps'],
    cues: ['Máquina o banco inclinado con el pecho apoyado todo el tiempo.', 'Inicia el movimiento juntando escápulas, luego tira con los codos.', 'Pausa de 1 s arriba.'],
    mistakes: ['Despegar el pecho para ayudarte.', 'Encoger los hombros hacia las orejas.'],
    warnings: ['Opción preferente mientras haya molestia lumbar: el apoyo descarga la zona.'],
    alternatives: ['remo-mancuerna-banco', 'remo-sentado-polea'],
  }),
  C({
    id: 'remo-dorian', name: 'Remo Dorian en máquina', restSec: 150,
    primary: ['Espalda media', 'Dorsal'], secondary: ['Bíceps', 'Deltoide posterior'],
    cues: ['Pecho apoyado todo el tiempo, agarre neutro como en martillo.', 'Codos pegados al cuerpo, tirando hacia la cadera.', 'Apunta el peso siempre igual: por lado o en total.'],
    mistakes: ['Despegar el pecho para ayudarte.', 'Encoger los hombros hacia las orejas.'],
    warnings: [],
    alternatives: ['remo-pecho-apoyado', 'remo-sentado-polea'],
  }),
  C({
    id: 'remo-mancuerna-banco', name: 'Remo con mancuerna apoyado en banco', restSec: 120, perSide: true,
    primary: ['Dorsal', 'Espalda media'], secondary: ['Bíceps', 'Deltoide posterior'],
    cues: ['Mano y rodilla en el banco, espalda neutra.', 'Lleva la mancuerna hacia la cadera.'],
    mistakes: ['Rotar el tronco para subir más peso.'], warnings: [LUMBAR],
    alternatives: ['remo-pecho-apoyado'],
  }),
  C({
    id: 'remo-sentado-polea', name: 'Remo gironda en polea (agarre neutro)', step: PLACA, restSec: 150,
    primary: ['Espalda media', 'Dorsal'], secondary: ['Bíceps', 'Deltoide posterior'],
    cues: ['Tronco quieto y erguido.', 'Tira hacia el abdomen juntando escápulas.'],
    mistakes: ['Balancear el tronco adelante y atrás.'],
    warnings: ['Si notas la zona lumbar, mejor el remo con pecho apoyado.'],
    alternatives: ['remo-pecho-apoyado'],
  }),
  I({
    id: 'pullover-polea', name: 'Pullover en polea', step: PLACA,
    primary: ['Dorsal'], secondary: ['Tríceps'],
    cues: ['Polea alta, brazos casi estirados y codos fijos.', 'Lleva las manos a los muslos tirando desde el dorsal.', 'Sube hasta notar estiramiento sin arquear la espalda.'],
    mistakes: ['Doblar los codos y convertirlo en una extensión de tríceps.'], warnings: [],
    alternatives: ['jalon-unilateral', 'jalon-neutro'],
  }),
  // ——— Hombro ———
  I({
    id: 'elevaciones-laterales', name: 'Elevaciones laterales con mancuernas',
    primary: ['Deltoide lateral'], secondary: [],
    cues: ['Codos ligeramente flexionados, sube hasta la altura de los hombros.', 'Piensa en llevar las manos hacia las paredes, no hacia arriba.', 'Baja en 2–3 segundos.'],
    mistakes: ['Usar impulso con el tronco.', 'Encoger los trapecios.', 'Subir más allá de la horizontal sin control.'],
    warnings: ['Prioridad del plan: progresa con repeticiones antes que con peso.'],
    alternatives: ['elevaciones-laterales-maquina', 'elevaciones-laterales-polea'],
  }),
  I({
    id: 'elevaciones-laterales-polea', name: 'Elevaciones laterales en polea', perSide: true,
    primary: ['Deltoide lateral'], secondary: [],
    cues: ['Polea baja, cable por delante o detrás del cuerpo.', 'Tensión constante durante todo el recorrido.'],
    mistakes: ['Inclinarse para ayudarse.'], warnings: [],
    alternatives: ['elevaciones-laterales', 'elevaciones-laterales-maquina'],
  }),
  I({
    id: 'elevaciones-laterales-maquina', name: 'Elevaciones laterales en máquina', step: PLACA,
    primary: ['Deltoide lateral'], secondary: [],
    cues: ['Ajusta el asiento para que el eje de la máquina quede a la altura del hombro.', 'Empuja con los codos contra las almohadillas, no con las manos.', 'Sube hasta la altura de los hombros y baja en 2–3 segundos.'],
    mistakes: ['Encoger los trapecios.', 'Dejar caer el peso o rebotar abajo.'],
    warnings: ['El peso cambia mucho de una máquina a otra: compara solo con la misma.'],
    alternatives: ['elevaciones-laterales', 'elevaciones-laterales-polea'],
  }),
  I({
    id: 'reverse-pec-deck', name: 'Reverse pec deck', step: PLACA,
    primary: ['Deltoide posterior'], secondary: ['Espalda media'],
    cues: ['Brazos casi estirados, abre en arco.', 'No juntes escápulas en exceso: el objetivo es el deltoide posterior.'],
    mistakes: ['Demasiado peso y recorrido corto.'], warnings: [],
    alternatives: ['pajaros-mancuernas', 'face-pull'],
  }),
  I({
    id: 'pajaros-mancuernas', name: 'Pájaros con pecho apoyado',
    primary: ['Deltoide posterior'], secondary: ['Espalda media'],
    cues: ['Pecho apoyado en banco inclinado.', 'Abre los brazos en arco con codos ligeramente flexionados.'],
    mistakes: ['Tirar con impulso.'], warnings: [],
    alternatives: ['reverse-pec-deck', 'face-pull'],
  }),
  I({
    id: 'face-pull', name: 'Face pull en polea', step: PLACA,
    primary: ['Deltoide posterior'], secondary: ['Espalda media'],
    cues: ['Polea a la altura de la cara, cuerda.', 'Tira hacia la frente separando las manos.'],
    mistakes: ['Echar el cuerpo atrás.'], warnings: [],
    alternatives: ['reverse-pec-deck'],
  }),
  C({
    id: 'press-militar', name: 'Press militar', restSec: 150,
    primary: ['Deltoide anterior'], secondary: ['Deltoide lateral', 'Tríceps'],
    cues: ['Barra o mancuernas: usa siempre lo mismo para poder comparar.', 'Glúteos y abdomen firmes, costillas abajo.', 'Empuja en vertical hasta estirar los brazos.'],
    mistakes: ['Arquear la zona lumbar para empujar.', 'Empujar hacia delante en vez de hacia arriba.'],
    warnings: ['Si notas la zona lumbar, hazlo sentado con respaldo.', LUMBAR],
    alternatives: ['press-inclinado-mancuernas', 'press-inclinado-maquina'],
  }),
  I({
    id: 'posterior-polea', name: 'Deltoide posterior en polea', step: PLACA,
    primary: ['Deltoide posterior'], secondary: ['Espalda media'],
    cues: ['Poleas cruzadas a la altura de los hombros, o un brazo cada vez.', 'Abre en arco con el codo casi estirado.'],
    mistakes: ['Tirar con la espalda en vez de con el hombro.'], warnings: [],
    alternatives: ['reverse-pec-deck', 'pajaros-mancuernas'],
  }),
  // ——— Brazos ———
  I({
    id: 'curl-bayesiano', name: 'Curl bayesiano en polea', step: PLACA, restSec: 90, perSide: true,
    primary: ['Bíceps'], secondary: ['Antebrazo'],
    cues: ['De espaldas a la polea baja, brazo ligeramente por detrás del cuerpo.', 'El codo no se adelanta durante el curl.', 'Estira del todo abajo.'],
    mistakes: ['Mover el hombro para completar el curl.'], warnings: [],
    alternatives: ['curl-inclinado-mancuernas', 'curl-polea'],
  }),
  I({
    id: 'curl-inclinado-mancuernas', name: 'Curl inclinado con mancuernas', restSec: 90,
    primary: ['Bíceps'], secondary: [],
    cues: ['Banco a 45–60°, brazos colgando.', 'Sube sin adelantar los codos.'],
    mistakes: ['Acortar el estiramiento abajo.'], warnings: [],
    alternatives: ['curl-bayesiano'],
  }),
  I({
    id: 'curl-polea', name: 'Curl de bíceps en polea baja', step: PLACA, restSec: 90,
    primary: ['Bíceps'], secondary: ['Antebrazo'],
    cues: ['Codos pegados al tronco.', 'Controla la bajada.'], mistakes: ['Balancear el cuerpo.'], warnings: [],
    alternatives: ['curl-bayesiano'],
  }),
  I({
    id: 'curl-martillo', name: 'Curl martillo', restSec: 90,
    primary: ['Braquial', 'Antebrazo'], secondary: ['Bíceps'],
    cues: ['Agarre neutro (pulgares arriba).', 'Codos fijos al costado.'],
    mistakes: ['Girar el tronco para subir.'], warnings: [],
    alternatives: ['curl-martillo-cuerda'],
  }),
  I({
    id: 'curl-martillo-cuerda', name: 'Curl martillo en polea con cuerda', step: PLACA, restSec: 90,
    primary: ['Braquial', 'Antebrazo'], secondary: ['Bíceps'],
    cues: ['Polea baja con cuerda, agarre neutro.'], mistakes: ['Adelantar los codos.'], warnings: [],
    alternatives: ['curl-martillo'],
  }),
  I({
    id: 'triceps-cuerda', name: 'Extensión de tríceps en polea con cuerda', step: PLACA,
    primary: ['Tríceps'], secondary: [],
    cues: ['Codos pegados y quietos.', 'Abre la cuerda abajo y estira del todo.'],
    mistakes: ['Mover los codos hacia delante y atrás.', 'Inclinarse sobre la polea para empujar con el cuerpo.'],
    warnings: [], alternatives: ['triceps-barra-polea', 'extension-triceps-sobre-cabeza'],
  }),
  I({
    id: 'triceps-barra-polea', name: 'Extensión de tríceps en polea con barra', step: PLACA,
    primary: ['Tríceps'], secondary: [],
    cues: ['Codos fijos al costado.'], mistakes: ['Cargar con los hombros.'], warnings: [],
    alternatives: ['triceps-cuerda'],
  }),
  I({
    id: 'press-frances', name: 'Press francés', restSec: 90,
    primary: ['Tríceps'], secondary: [],
    cues: ['Barra Z o mancuernas, tumbado en banco.', 'Baja hacia la frente o por detrás de la cabeza con codos estables.'],
    mistakes: ['Abrir los codos.', 'Convertirlo en un press de pecho.'],
    warnings: ['Si molestan los codos, cambia a extensión en polea.'],
    alternatives: ['extension-triceps-sobre-cabeza', 'triceps-cuerda'],
  }),
  I({
    id: 'extension-triceps-sobre-cabeza', name: 'Extensión de tríceps sobre la cabeza en polea', step: PLACA, restSec: 90,
    primary: ['Tríceps'], secondary: [],
    cues: ['De espaldas a la polea, codos apuntando al frente.', 'Estira del todo arriba.'],
    mistakes: ['Arquear la zona lumbar.'], warnings: [],
    alternatives: ['press-frances', 'triceps-cuerda'],
  }),
  I({
    id: 'curl-predicador', name: 'Curl predicador', step: PLACA, restSec: 90,
    primary: ['Bíceps'], secondary: ['Braquial'],
    cues: ['Axilas apoyadas en el borde del banco.', 'Baja despacio hasta casi estirar el codo.'],
    mistakes: ['Soltar el peso abajo de golpe.', 'Despegar los brazos del apoyo.'], warnings: [],
    alternatives: ['curl-inclinado-mancuernas', 'curl-polea'],
  }),
  I({
    id: 'curl-muneca', name: 'Curl de muñeca', restSec: 60,
    primary: ['Antebrazo'], secondary: [],
    cues: ['Antebrazos apoyados, palmas hacia arriba.', 'Solo se mueve la muñeca, recorrido completo.'],
    mistakes: ['Usar tanto peso que acortas el recorrido.'], warnings: ['Si molesta la muñeca, baja la carga o déjalo.'],
    alternatives: ['curl-inverso'],
  }),
  I({
    id: 'curl-inverso', name: 'Curl inverso', restSec: 60,
    primary: ['Antebrazo', 'Braquial'], secondary: ['Bíceps'],
    cues: ['Palmas hacia abajo, muñecas rectas.', 'Codos quietos al costado.'],
    mistakes: ['Doblar las muñecas al subir.'], warnings: [],
    alternatives: ['curl-martillo', 'curl-muneca'],
  }),
  // ——— Pierna ———
  C({
    id: 'prensa', name: 'Prensa de piernas',
    primary: ['Cuádriceps', 'Glúteo'], secondary: ['Femoral'],
    cues: ['Zona lumbar y glúteos pegados al respaldo todo el recorrido.', 'Baja hasta donde mantengas la pelvis sin despegar.', 'Rodillas en la línea de los pies.'],
    mistakes: ['Bajar tanto que la pelvis se despega (estrés lumbar).', 'Bloquear las rodillas de golpe arriba.'],
    warnings: [LUMBAR, 'Empieza con poco volumen: antes las agujetas de pierna te duraban hasta dos semanas.'],
    alternatives: ['hack-squat', 'sentadilla-bulgara'],
  }),
  C({
    id: 'hack-squat', name: 'Hack squat',
    primary: ['Cuádriceps'], secondary: ['Glúteo'],
    cues: ['Espalda apoyada, pies a la anchura de cadera.', 'Baja controlado.'],
    mistakes: ['Despegar los talones.'], warnings: [RODILLA],
    alternatives: ['prensa'],
  }),
  C({
    id: 'sentadilla-bulgara', name: 'Sentadilla búlgara', restSec: 120, perSide: true,
    primary: ['Cuádriceps', 'Glúteo'], secondary: ['Femoral'],
    cues: ['Pie trasero apoyado en un banco, tronco ligeramente inclinado.', 'Baja recto, la rodilla delantera sigue la punta del pie.'],
    mistakes: ['Paso demasiado corto (rodilla muy adelantada).'], warnings: [RODILLA, 'Te gustaba, pero no es obligatoria si molesta.'],
    alternatives: ['prensa'],
  }),
  I({
    id: 'curl-femoral-sentado', name: 'Curl femoral sentado', step: PLACA, restSec: 90,
    primary: ['Femoral'], secondary: [],
    cues: ['Ajusta el rodillo justo encima del tobillo.', 'Controla la vuelta, no dejes que el peso caiga.'],
    mistakes: ['Despegar la cadera del asiento.'], warnings: [],
    alternatives: ['curl-femoral-tumbado'],
  }),
  I({
    id: 'curl-femoral-tumbado', name: 'Curl femoral tumbado', restSec: 90,
    primary: ['Femoral'], secondary: [],
    cues: ['Cadera pegada al banco.'], mistakes: ['Arquear la zona lumbar para subir.'], warnings: [LUMBAR],
    alternatives: ['curl-femoral-sentado'],
  }),
  C({
    id: 'hip-thrust', name: 'Hip thrust', restSec: 120,
    primary: ['Glúteo'], secondary: ['Femoral'],
    cues: ['Espalda alta apoyada en el banco, barbilla recogida.', 'Sube hasta alinear tronco y muslos; aprieta glúteos.', 'Costillas abajo: el movimiento sale de la cadera.'],
    mistakes: ['Hiperextender la zona lumbar arriba.'], warnings: [LUMBAR],
    alternatives: ['puente-gluteo'],
  }),
  I({
    id: 'aductor-maquina', name: 'Aductor en máquina (cerrar)', step: PLACA,
    primary: ['Aductores'], secondary: [],
    cues: ['Cierra las piernas apretando con la cara interna del muslo.', 'Aguanta un segundo cerrado y abre despacio, sin perder la tensión.'],
    mistakes: ['Empezar con más apertura de la que controlas.', 'Dejar que la máquina te abra las piernas de golpe.'],
    warnings: ['Si notas un tirón en la ingle, para y reduce el recorrido.'],
    alternatives: [],
  }),
  I({
    id: 'abductor-maquina', name: 'Abductor en máquina (abrir)',
    primary: ['Abductores'], secondary: ['Glúteo'],
    cues: ['Abre las piernas empujando con la parte de fuera de las rodillas.', 'Aguanta un segundo abierto y vuelve despacio.'],
    mistakes: ['Dejar que las placas se cierren de golpe.', 'Coger impulso con el tronco.'], warnings: [],
    alternatives: [],
  }),
  I({
    id: 'puente-gluteo', name: 'Puente de glúteo',
    primary: ['Glúteo'], secondary: ['Femoral'],
    cues: ['Tumbado, pies cerca de los glúteos, sube la cadera sin arquear la espalda.'],
    mistakes: ['Empujar con la zona lumbar.'], warnings: [],
    alternatives: ['hip-thrust'],
  }),
  I({
    id: 'extension-cuadriceps', name: 'Extensión de cuádriceps', step: PLACA,
    primary: ['Cuádriceps'], secondary: [],
    cues: ['Rodilla alineada con el eje de la máquina.', 'Pausa breve arriba, baja controlado.'],
    mistakes: ['Lanzar el peso con impulso.'], warnings: [RODILLA],
    alternatives: ['prensa'],
  }),
  I({
    id: 'gemelos-maquina', name: 'Gemelos en máquina', step: PLACA, restSec: 60,
    primary: ['Gemelo'], secondary: [],
    cues: ['Recorrido completo: estira abajo 1 s, sube del todo.'], mistakes: ['Rebotar.'], warnings: [],
    alternatives: ['gemelos-prensa'],
  }),
  I({
    id: 'gemelos-prensa', name: 'Gemelos en prensa', restSec: 60,
    primary: ['Gemelo'], secondary: [],
    cues: ['Solo la punta de los pies en la plataforma.'], mistakes: ['Doblar las rodillas.'], warnings: [],
    alternatives: ['gemelos-maquina'],
  }),
  // ——— Core y estabilidad ———
  S({
    id: 'bird-dog', name: 'Bird dog', bodyweight: true, perSide: true,
    primary: ['Core'], secondary: ['Lumbar', 'Glúteo'],
    cues: ['A cuatro patas, extiende brazo y pierna contrarios sin mover la cadera.', 'Pausa de 2–3 s estirado.'],
    mistakes: ['Arquear la espalda al estirar la pierna.'], warnings: ['Ejercicio de estabilidad: según tolerancia, sin dolor.'],
    alternatives: ['dead-bug'],
  }),
  S({
    id: 'dead-bug', name: 'Dead bug', bodyweight: true, perSide: true,
    primary: ['Core'], secondary: [],
    cues: ['Tumbado boca arriba, zona lumbar en contacto con el suelo.', 'Baja brazo y pierna contrarios despacio.'],
    mistakes: ['Despegar la zona lumbar del suelo.'], warnings: ['Según tolerancia, sin dolor.'],
    alternatives: ['bird-dog', 'pallof-press'],
  }),
  S({
    id: 'pallof-press', name: 'Pallof press', perSide: true,
    primary: ['Core'], secondary: [],
    cues: ['De lado a la polea, empuja la cuerda al frente y resiste la rotación.', 'Pelvis y hombros mirando al frente.'],
    mistakes: ['Dejar que el tronco gire.'], warnings: ['Según tolerancia, sin dolor.'],
    alternatives: ['dead-bug', 'plancha-lateral'],
  }),
  S({
    id: 'plancha-lateral', name: 'Plancha lateral', bodyweight: true, perSide: true, unit: 'seconds',
    primary: ['Core'], secondary: ['Glúteo'],
    cues: ['Codo bajo el hombro, cuerpo en línea recta.', 'Si cuesta, apoya las rodillas.'],
    mistakes: ['Dejar caer la cadera.'], warnings: ['Según tolerancia, sin dolor.'],
    alternatives: ['plancha-frontal', 'pallof-press'],
  }),
  S({
    id: 'plancha-frontal', name: 'Plancha frontal', bodyweight: true, unit: 'seconds',
    primary: ['Core'], secondary: [],
    cues: ['Codos bajo los hombros, glúteos activos, costillas abajo.'], mistakes: ['Hundir la zona lumbar.'],
    warnings: ['Según tolerancia, sin dolor.'], alternatives: ['plancha-lateral'],
  }),
  S({
    id: 'hollow-hold', name: 'Hollow hold', bodyweight: true, unit: 'seconds',
    primary: ['Core'], secondary: [],
    cues: ['Boca arriba, zona lumbar pegada al suelo, brazos y piernas estirados y algo elevados.', 'Si cuesta, dobla las rodillas o sube más las piernas.'],
    mistakes: ['Despegar la zona lumbar del suelo.'], warnings: [LUMBAR],
    alternatives: ['dead-bug', 'plancha-frontal'],
  }),
  S({
    id: 'elevaciones-piernas', name: 'Elevaciones de piernas', bodyweight: true, restSec: 60,
    primary: ['Core'], secondary: [],
    cues: ['Colgado o tumbado: usa siempre la misma variante.', 'Sube enrollando la pelvis, baja sin balanceo.', 'Si cuesta, dobla las rodillas.'],
    mistakes: ['Coger impulso.', 'Arquear la zona lumbar al bajar.'], warnings: [LUMBAR],
    alternatives: ['dead-bug', 'hollow-hold'],
  }),
  S({
    id: 'crunch', name: 'Crunch en el suelo', bodyweight: true, restSec: 60,
    primary: ['Core'], secondary: [],
    cues: ['Rodillas dobladas y pies en el suelo.', 'Sube solo hasta despegar los omóplatos, soltando el aire.', 'Para 1 s arriba y baja en 2.'],
    mistakes: ['Tirar del cuello con las manos.', 'Subir hasta sentarte.'], warnings: [LUMBAR],
    alternatives: ['crunch-inverso', 'dead-bug'],
  }),
  S({
    id: 'crunch-inverso', name: 'Crunch inverso en el suelo', bodyweight: true, restSec: 60,
    primary: ['Core'], secondary: [],
    cues: ['Boca arriba, rodillas dobladas.', 'Llévalas al pecho hasta despegar un poco la cadera del suelo.', 'Baja en 2–3 s.'],
    mistakes: ['Coger impulso.', 'Bajar tanto las piernas que se arquee la espalda.'], warnings: [LUMBAR],
    alternatives: ['crunch', 'dead-bug'],
  }),
  S({
    id: 'extension-lumbar', name: 'Extensión lumbar en banco', bodyweight: true, restSec: 60,
    primary: ['Lumbar'], secondary: ['Glúteo', 'Femoral'],
    cues: ['Baja lento, con la espalda recta.', 'Sube solo hasta quedar en línea recta.'],
    mistakes: ['Doblarte hacia atrás arriba.', 'Subir de un tirón.'], warnings: [LUMBAR],
    alternatives: ['bird-dog'],
  }),
  S({
    id: 'farmer-carry', name: 'Farmer carry (paseo del granjero)', unit: 'seconds', restSec: 90,
    primary: ['Antebrazo', 'Core'], secondary: [],
    cues: ['Una mancuerna pesada en cada mano; apunta el peso de una.', 'Camina erguido, pasos cortos, hombros abajo.'],
    mistakes: ['Inclinarse a un lado.', 'Coger las mancuernas del suelo redondeando la espalda.'], warnings: [LUMBAR],
    alternatives: ['curl-muneca', 'pallof-press'],
  }),
]

const item = (exerciseId: string, sets: number, repMin: number, repMax: number, extra: Pick<PlanItem, 'setsMax' | 'note' | 'soft'> = {}): PlanItem => ({ exerciseId, sets, repMin, repMax, ...extra })

export const INITIAL_ROUTINE: Omit<Routine, 'id'> = {
  version: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
  active: 1,
  name: 'Torso / Pierna y core / Full body',
  note: 'Versión inicial, provisional hasta la evaluación física, la valoración lumbar y conocer el equipamiento.',
  days: [
    {
      key: 'torso', weekday: 1, name: 'Torso', items: [
        item('press-inclinado-mancuernas', 3, 8, 10), item('jalon-neutro', 3, 8, 12),
        item('press-plano-mancuernas', 3, 8, 10), item('remo-pecho-apoyado', 3, 8, 12),
        item('elevaciones-laterales', 3, 12, 20), item('curl-bayesiano', 3, 10, 12),
        item('triceps-cuerda', 3, 10, 15), item('bird-dog', 2, 8, 8),
      ],
    },
    {
      key: 'pierna', weekday: 3, name: 'Pierna y core', items: [
        item('prensa', 2, 10, 12), item('curl-femoral-sentado', 2, 10, 12), item('hip-thrust', 2, 10, 12),
        item('extension-cuadriceps', 2, 12, 15), item('gemelos-maquina', 2, 12, 20),
        item('dead-bug', 2, 8, 8), item('pallof-press', 2, 10, 10),
      ],
    },
    {
      key: 'full', weekday: 5, name: 'Full body', items: [
        item('dominadas-asistidas', 3, 6, 10), item('press-inclinado-mancuernas', 3, 8, 12),
        item('prensa', 2, 10, 12), item('remo-pecho-apoyado', 3, 10, 12), item('curl-femoral-sentado', 2, 10, 12),
        item('elevaciones-laterales', 3, 12, 20), item('reverse-pec-deck', 2, 12, 15),
        item('curl-martillo', 3, 10, 12), item('press-frances', 3, 10, 12), item('plancha-lateral', 2, 15, 25),
      ],
    },
  ],
}

/** Rutina de Albert (22-12-2026). El viernes es provisional: quiere cambiarlo. */
const ROUTINE_5D: Pick<Routine, 'name' | 'note' | 'days' | 'seedKey'> = {
  seedKey: 'push-pull-5d-2026-12',
  name: 'Push / Pull / Pierna / Hombro y brazos / Espalda',
  note: 'Rutina nueva de 5 días. El viernes es provisional, pendiente de cambiar.',
  days: [
    {
      key: 'push', weekday: 1, name: 'Push y core', items: [
        item('press-inclinado-mancuernas', 3, 6, 10), item('press-plano-mancuernas', 3, 6, 8),
        item('aperturas-pec-deck', 2, 12, 15), item('fondos-asistidos', 2, 8, 10),
        item('press-frances', 3, 8, 10), item('triceps-barra-polea', 2, 12, 15, { setsMax: 3 }),
        item('elevaciones-laterales', 3, 15, 20), item('plancha-frontal', 2, 40, 40),
      ],
    },
    {
      key: 'pull', weekday: 2, name: 'Pull y core', items: [
        item('dominadas', 4, 6, 10), item('jalon-neutro', 3, 8, 12),
        item('pullover-polea', 2, 12, 15, { setsMax: 3 }), item('face-pull', 2, 15, 15, { setsMax: 3 }),
        item('curl-polea', 3, 10, 10), item('curl-martillo', 2, 12, 12), item('hollow-hold', 2, 30, 30),
      ],
    },
    {
      key: 'pierna', weekday: 3, name: 'Pierna', items: [
        item('prensa', 4, 6, 10), item('hip-thrust', 3, 8, 10), item('sentadilla-bulgara', 3, 8, 10),
        item('curl-femoral-sentado', 3, 10, 12), item('extension-cuadriceps', 2, 12, 15), item('gemelos-maquina', 3, 12, 15),
      ],
    },
    {
      key: 'hombro-brazos', weekday: 4, name: 'Hombro y brazos', items: [
        item('press-militar', 3, 8, 8), item('elevaciones-laterales', 4, 12, 15, { note: 'Dropset al final' }),
        item('posterior-polea', 3, 12, 15), item('face-pull', 2, 15, 20),
        item('curl-bayesiano', 3, 10, 12), item('curl-predicador', 3, 8, 10), item('curl-martillo', 2, 12, 12),
        item('press-frances', 3, 8, 10), item('triceps-barra-polea', 2, 12, 15, { setsMax: 3 }),
      ],
    },
    {
      key: 'espalda', weekday: 5, name: 'Espalda, core y antebrazo', items: [
        item('remo-pecho-apoyado', 3, 6, 8), item('remo-sentado-polea', 3, 10, 12),
        item('remo-mancuerna-banco', 2, 10, 10, { setsMax: 3 }), item('face-pull', 2, 15, 15),
        item('elevaciones-piernas', 3, 10, 15), item('plancha-frontal', 3, 30, 45), item('pallof-press', 2, 12, 12),
        item('farmer-carry', 3, 30, 40, { setsMax: 4 }), item('curl-muneca', 2, 15, 15), item('curl-inverso', 2, 12, 12),
      ],
    },
  ],
}

const SUAVE = { note: 'Suave: deja 3–4 repeticiones', soft: true }

export const ROUTINE_5D_TORSO: typeof ROUTINE_5D = {
  seedKey: 'push-pull-pierna-torso-brazos-2026-12',
  name: 'Push / Pull / Pierna / Torso / Hombro y brazos',
  note: 'Torso el jueves y hombro y brazos el viernes.',
  days: [
    {
      key: 'push-5t', weekday: 1, name: 'Push', items: [
        item('press-inclinado-mancuernas', 3, 8, 12), item('press-plano-mancuernas', 3, 8, 12),
        item('aperturas-pec-deck', 2, 12, 15), item('elevaciones-laterales-maquina', 4, 12, 15),
        item('triceps-barra-polea', 2, 12, 15, SUAVE), item('press-frances', 2, 12, 15, SUAVE),
        item('crunch', 3, 10, 15), item('plancha-lateral', 2, 25, 35),
      ],
    },
    {
      key: 'pull-5t', weekday: 2, name: 'Pull', items: [
        item('dominadas-asistidas', 3, 6, 10), item('remo-pecho-apoyado', 3, 8, 12, { note: 'Agarre ancho' }),
        item('remo-sentado-polea', 2, 10, 12), item('pullover-polea', 2, 12, 15), item('reverse-pec-deck', 3, 12, 15),
        item('curl-predicador', 3, 8, 12), item('curl-martillo-cuerda', 2, 10, 12),
      ],
    },
    {
      key: 'pierna-5t', weekday: 3, name: 'Pierna', items: [
        item('prensa', 4, 8, 12), item('hip-thrust', 3, 8, 12), item('curl-femoral-sentado', 4, 10, 15),
        item('extension-cuadriceps', 3, 12, 15), item('aductor-maquina', 2, 12, 15), item('gemelos-maquina', 4, 12, 15),
        item('elevaciones-laterales-maquina', 3, 12, 15),
      ],
    },
    {
      key: 'torso-5t', weekday: 4, name: 'Torso', items: [
        item('press-banca', 3, 8, 10), item('jalon-neutro', 3, 8, 12), item('press-inclinado-smith', 3, 8, 12),
        item('remo-dorian', 3, 8, 12), item('extension-lumbar', 2, 10, 12), item('crunch-inverso', 2, 8, 10),
      ],
    },
    {
      key: 'brazos-5t', weekday: 5, name: 'Hombro y brazos', items: [
        item('press-militar', 3, 8, 12, { note: 'Sentado, con respaldo' }), item('elevaciones-laterales-maquina', 4, 12, 15),
        item('reverse-pec-deck', 2, 12, 15), item('curl-bayesiano', 3, 10, 12), item('triceps-barra-polea', 2, 12, 15, SUAVE),
        item('curl-polea', 2, 10, 12), item('extension-triceps-sobre-cabeza', 2, 12, 15, SUAVE),
        item('curl-inverso', 2, 12, 15), item('curl-muneca', 2, 12, 15),
      ],
    },
  ],
}

/** Para las semanas de 3 días. No se guarda hasta que se elige: una rutina guardada cuenta como vigente en su fecha. */
export const ROUTINE_3D: Pick<Routine, 'name' | 'days'> = {
  name: 'Push / Pull / Pierna',
  days: [
    {
      key: 'push-3p', weekday: 1, name: 'Push', items: [
        item('press-inclinado-mancuernas', 3, 8, 12), item('press-banca', 3, 8, 10), item('aperturas-pec-deck', 3, 12, 15),
        item('press-militar', 2, 8, 12, { note: 'Sentado, con respaldo' }), item('elevaciones-laterales-maquina', 4, 12, 15),
        item('triceps-barra-polea', 2, 12, 15, SUAVE), item('press-frances', 2, 12, 15, SUAVE), item('crunch', 3, 10, 15),
      ],
    },
    {
      key: 'pull-3p', weekday: 3, name: 'Pull', items: [
        item('dominadas-asistidas', 3, 6, 10), item('remo-pecho-apoyado', 3, 8, 12, { note: 'Agarre ancho' }),
        item('remo-sentado-polea', 2, 10, 12), item('pullover-polea', 2, 12, 15), item('reverse-pec-deck', 3, 12, 15),
        item('elevaciones-laterales-maquina', 3, 12, 15), item('curl-predicador', 3, 8, 12),
        item('curl-martillo-cuerda', 2, 10, 12), item('curl-inverso', 2, 12, 15),
      ],
    },
    {
      key: 'pierna-3p', weekday: 5, name: 'Pierna', items: [
        item('prensa', 4, 8, 12), item('hip-thrust', 3, 8, 12), item('curl-femoral-sentado', 4, 10, 15),
        item('extension-cuadriceps', 3, 12, 15), item('aductor-maquina', 2, 12, 15), item('gemelos-maquina', 3, 12, 15),
        item('elevaciones-laterales-maquina', 4, 12, 15), item('extension-lumbar', 2, 10, 12),
      ],
    },
  ],
}

/** Añade una rutina nueva como versión activa, una sola vez. Las anteriores (también las editadas) quedan en el historial. */
async function applyRoutineUpdate(r: typeof ROUTINE_5D) {
  const all = await db.routines.toArray()
  if (all.some((x) => x.seedKey === r.seedKey)) return
  await db.routines.where('active').equals(1).modify({ active: 0 })
  await db.routines.add({ ...r, version: Math.max(0, ...all.map((x) => x.version)) + 1, createdAt: nowIso(), active: 1 })
}

/** Días sin gimnasio con una rutina de pocos días. */
const WEEK_EXTRAS: Record<number, { name: string; detail: string }> = {
  2: { name: 'Cardio suave', detail: 'Caminata o cardio suave.' },
  4: { name: 'Descanso activo', detail: 'Paseo, movilidad o nada exigente.' },
  6: { name: 'Descanso', detail: 'Recupera.' },
  7: { name: 'Cardio progresivo', detail: 'Según tu fase del plan de cardio, sin dolor.' },
}

/** Qué toca un día sin gimnasio. Con 5 o más días de gimnasio: sábado cardio suave opcional y el resto, descanso. */
export function restDay(routine: Routine | undefined, weekday: number): { name: string; detail: string; cardio: boolean } {
  if ((routine?.days.length ?? 0) >= 5) {
    return weekday === 6
      ? { name: 'Descanso', detail: 'Si te apetece, cardio suave.', cardio: false }
      : { name: 'Descanso', detail: 'Recupera.', cardio: false }
  }
  return { ...(WEEK_EXTRAS[weekday] ?? { name: 'Descanso', detail: 'Recupera.' }), cardio: weekday === 2 || weekday === 7 }
}

export async function ensureSeed() {
  await db.transaction('rw', db.exercises, db.routines, db.profile, db.recipes, async () => {
    // Ejercicios y recetas de serie se actualizan siempre (mejoras de contenido); los propios no se tocan.
    await db.exercises.bulkPut(BUILTIN_EXERCISES)
    await db.recipes.bulkPut(BUILTIN_RECIPES)
    if (!(await db.profile.get('me'))) {
      await db.profile.put({
        id: 'me',
        heightCm: 178,
        allergies: ['Lentejas'],
        readaptationUntil: '2026-12-15',
        firstEvaluation: '2026-12-02',
        createdAt: nowIso(),
      })
    }
    if ((await db.routines.count()) === 0) await db.routines.add({ ...INITIAL_ROUTINE })
    await applyRoutineUpdate(ROUTINE_5D)
    await applyRoutineUpdate(ROUTINE_5D_TORSO)
  })
  await applyFixes()
  try { await navigator.storage?.persist?.() } catch { /* no disponible */ }
}
