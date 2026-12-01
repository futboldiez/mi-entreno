import type { MeasureKey } from '../db'

export interface MeasureInfo { label: string; unit: 'kg' | 'cm'; guide: string }

export const MEASURE_INFO: Record<MeasureKey, MeasureInfo> = {
  weight: { label: 'Peso', unit: 'kg', guide: 'Por la mañana, tras ir al baño y antes de desayunar. Misma báscula, sin ropa o con la misma ropa.' },
  waist: { label: 'Cintura', unit: 'cm', guide: 'En el punto más estrecho entre las costillas y la cadera. Cinta horizontal, al final de una espiración normal, sin meter tripa.' },
  abdomen: { label: 'Abdomen (ombligo)', unit: 'cm', guide: 'Justo a la altura del ombligo. Cinta horizontal, abdomen relajado, al final de una espiración normal.' },
  chest: { label: 'Pecho', unit: 'cm', guide: 'A la altura de los pezones, brazos relajados a los lados, cinta horizontal por debajo de las axilas por la espalda.' },
  shoulders: { label: 'Hombros', unit: 'cm', guide: 'Contorno en el punto más ancho de los hombros (deltoides), brazos relajados. Mejor con ayuda.' },
  bicepsR: { label: 'Bíceps derecho (flexionado)', unit: 'cm', guide: 'Brazo a la altura del hombro, codo a 90° y bíceps contraído. Mide en el punto más grueso.' },
  bicepsL: { label: 'Bíceps izquierdo (flexionado)', unit: 'cm', guide: 'Igual que el derecho: codo a 90°, contraído, punto más grueso.' },
  hip: { label: 'Cadera', unit: 'cm', guide: 'En el punto más prominente de los glúteos, pies juntos, cinta horizontal.' },
  thighR: { label: 'Muslo derecho', unit: 'cm', guide: 'De pie, peso repartido. Unos 15 cm por encima de la rótula (anota la referencia que uses y repítela siempre).' },
  thighL: { label: 'Muslo izquierdo', unit: 'cm', guide: 'Mismo punto de referencia que el derecho.' },
  calfR: { label: 'Gemelo derecho', unit: 'cm', guide: 'De pie, peso repartido, en el punto más grueso del gemelo.' },
  calfL: { label: 'Gemelo izquierdo', unit: 'cm', guide: 'Mismo criterio que el derecho.' },
}

export const MEASURE_GENERAL_TIPS = [
  'Mide siempre a la misma hora y en las mismas condiciones (por la mañana, en ayunas).',
  'Cinta ajustada a la piel pero sin apretar ni hundirla.',
  'Puedes dejar en blanco cualquier medida que no quieras tomar.',
]
