export type LearnKey = 'sobrecarga' | 'rir' | 'estancamiento' | 'descarga' | 'volumen' | 'recuperacion' | 'proteina' | 'cardio' | 'readaptacion' | 'hechos'

/** Explicaciones cortas para alguien que está aprendiendo. */
export const LEARN: Record<LearnKey, { title: string; text: string[] }> = {
  hechos: {
    title: 'Hechos, estimaciones y sugerencias',
    text: [
      'Hechos: datos que has registrado tú (series, fechas, medidas). Son lo más fiable.',
      'Estimación: una interpretación de esos datos. Puede fallar, porque la app no sabe todo (estrés, comida, cómo dormiste…).',
      'Sugerencia: lo que podrías probar, con el motivo. Tú decides; ningún cambio se aplica sin tu aprobación.',
    ],
  },
  sobrecarga: {
    title: 'Sobrecarga progresiva',
    text: [
      'Para seguir mejorando, el músculo necesita un estímulo un poco mayor con el tiempo: una repetición más, algo más de peso o mejor técnica.',
      'No hace falta subir cada semana. Una repetición más con el mismo peso ya es progreso.',
    ],
  },
  rir: {
    title: 'RIR (repeticiones en reserva)',
    text: [
      'Cuántas repeticiones más podrías haber hecho con buena técnica. RIR 2 = te quedaban 2.',
      'Entrenar siempre a RIR 0 (al fallo) acumula fatiga y suele frenar el progreso más que ayudarlo.',
    ],
  },
  estancamiento: {
    title: 'Estancamiento',
    text: [
      'Cuando varias sesiones seguidas no mejoran ni el peso ni las repeticiones. Es normal de vez en cuando: el progreso no es lineal.',
      'Causas habituales: poco descanso o sueño, entrenar demasiado cerca del fallo, poca frecuencia, molestias, o simplemente un mal día.',
      'Antes de cambiar el ejercicio, suele bastar con mantener el peso 1–2 sesiones más o bajar un poco la carga y volver a subir.',
    ],
  },
  descarga: {
    title: 'Descarga',
    text: [
      'Una semana (o unas sesiones) con algo menos de carga o de series, para recuperar. Por ejemplo, un 10 % menos de peso o una serie menos.',
      'Se usa cuando la fatiga se acumula: el rendimiento baja, duermes peor o todo cuesta más de lo normal.',
    ],
  },
  volumen: {
    title: 'Volumen',
    text: [
      'El número de series efectivas por grupo muscular a la semana. Es uno de los factores principales del crecimiento muscular.',
      'Más no siempre es mejor: el volumen útil es el que puedes recuperar y mantener semana tras semana.',
    ],
  },
  recuperacion: {
    title: 'Recuperación',
    text: [
      'El progreso ocurre entre entrenos. Sueño, comida suficiente y estrés influyen tanto como el propio entrenamiento.',
      'Señales de que falta recuperación: dormir mal varias noches, energía baja, el peso de siempre cuesta mucho más, molestias que no ceden.',
    ],
  },
  proteina: {
    title: 'Proteína',
    text: [
      'Ayuda a recuperar y construir músculo. Una referencia flexible es incluir una fuente de proteína en cada comida (1–2 palmas).',
      'No hace falta contar gramos cada día: la regularidad importa más que la exactitud.',
    ],
  },
  cardio: {
    title: 'Cardio progresivo',
    text: [
      'Se avanza de fase cuando la actual resulta cómoda (esfuerzo 6/10 o menos) y sin molestias, no por calendario.',
      'Ritmo conversacional: puedes hablar en frases completas. Es la base que más mejora la resistencia con menos riesgo.',
    ],
  },
  readaptacion: {
    title: 'Readaptación',
    text: [
      'Las primeras semanas tras un parón se entrena con menos series y lejos del fallo, para que tendones y articulaciones se adapten.',
      'Durante este periodo es normal no subir cargas: el objetivo es técnica y constancia.',
    ],
  },
}
