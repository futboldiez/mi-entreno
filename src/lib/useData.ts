import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { useExerciseMap } from './data'
import type { ReportData } from './report'
import type { AssistantData } from './assistant'

async function loadAll() {
  const [sessions, sets, activities, evaluations, weights, habits, checkins, pains, photos, routines, supplements, supplementLogs, supplementEffects] = await Promise.all([
    db.sessions.toArray(), db.sets.toArray(), db.activities.toArray(), db.evaluations.toArray(), db.weights.toArray(),
    db.habits.toArray(), db.checkins.toArray(), db.pains.toArray(), db.photos.toArray(), db.routines.toArray(),
    db.supplements.toArray(), db.supplementLogs.toArray(), db.supplementEffects.toArray(),
  ])
  // De las fotos solo se usan fecha y tipo.
  return { sessions, sets, activities, evaluations, weights, habits, checkins, pains, routines, supplements, supplementLogs, supplementEffects, photos: photos.map((p) => ({ date: p.date, kind: p.kind })) }
}

export function useReportData(): ReportData | undefined {
  const exMap = useExerciseMap()
  const rest = useLiveQuery(loadAll)
  return exMap && rest ? { ...rest, exMap } : undefined
}

export function useAssistantData(): AssistantData | undefined {
  const exMap = useExerciseMap()
  const rest = useLiveQuery(async () => {
    const [all, profile, recipes, mealPlans] = await Promise.all([loadAll(), db.profile.get('me'), db.recipes.toArray(), db.mealPlans.toArray()])
    return profile ? { ...all, profile, recipes, mealPlans } : null
  })
  return exMap && rest ? { ...rest, exMap } : undefined
}
