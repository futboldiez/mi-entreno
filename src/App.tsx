import { useEffect } from 'react'
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router'
import { BottomNav, NAV_HEIGHT } from './components/BottomNav'
import { RestTimerBar } from './components/RestTimer'
import Today from './screens/Today'
import Train from './screens/Train'
import SessionScreen from './screens/Session'
import { HistoryList, SessionDetail } from './screens/History'
import { Library, ExerciseDetail } from './screens/Library'
import { Progress, EvaluationForm } from './screens/Progress'
import { Health, PainScreen } from './screens/Health'
import RoutineEditor from './screens/RoutineEditor'
import { More, Profile, DataScreen, AlertsScreen, Rir, About, LifeOSScreen } from './screens/More'
import { enviarALifeOS } from './lib/lifeos'
import { CardioHome, ActivityScreen } from './screens/Cardio'
import { MenuScreen, RecipesScreen, RecipeDetail, ShoppingScreen, HabitsScreen } from './screens/Food'
import CheckInScreen from './screens/CheckIn'
import { SupplementsScreen, SupplementDetail } from './screens/Supplements'
import { PhotosHome, PhotoSession, PhotoCompare } from './screens/Photos'
import { StrengthScreen } from './screens/Strength'
import { ReportScreen, TimelineScreen } from './screens/Report'
import { AssistantHome, LearnScreen, ExportScreen } from './screens/Assistant'

function Shell() {
  const { pathname } = useLocation()
  const inSession = pathname.startsWith('/session/')
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  // LifeOS (si está conectado): al abrir y al salir de la app, solo si algo cambió.
  useEffect(() => {
    void enviarALifeOS()
    const alSalir = () => { if (document.visibilityState === 'hidden') void enviarALifeOS() }
    document.addEventListener('visibilitychange', alSalir)
    return () => document.removeEventListener('visibilitychange', alSalir)
  }, [])
  return (
    <>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/train" element={<Train />} />
        <Route path="/session/:id" element={<SessionScreen />} />
        <Route path="/history" element={<HistoryList />} />
        <Route path="/history/:id" element={<SessionDetail />} />
        <Route path="/library" element={<Library />} />
        <Route path="/exercise/:id" element={<ExerciseDetail />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/progress/strength" element={<StrengthScreen />} />
        <Route path="/evaluation/:id" element={<EvaluationForm />} />
        <Route path="/photos" element={<PhotosHome />} />
        <Route path="/photos/session" element={<PhotoSession />} />
        <Route path="/photos/compare" element={<PhotoCompare />} />
        <Route path="/report" element={<ReportScreen />} />
        <Route path="/timeline" element={<TimelineScreen />} />
        <Route path="/health" element={<Health />} />
        <Route path="/pain/:id" element={<PainScreen />} />
        <Route path="/routine" element={<RoutineEditor />} />
        <Route path="/cardio" element={<CardioHome />} />
        <Route path="/cardio/:id" element={<ActivityScreen />} />
        <Route path="/food" element={<MenuScreen />} />
        <Route path="/food/recipes" element={<RecipesScreen />} />
        <Route path="/food/recipe/:id" element={<RecipeDetail />} />
        <Route path="/food/shopping" element={<ShoppingScreen />} />
        <Route path="/food/habits" element={<HabitsScreen />} />
        <Route path="/food/supplements" element={<SupplementsScreen />} />
        <Route path="/food/supplement/:id" element={<SupplementDetail />} />
        <Route path="/checkin" element={<CheckInScreen />} />
        <Route path="/assistant" element={<AssistantHome />} />
        <Route path="/assistant/learn" element={<LearnScreen />} />
        <Route path="/assistant/export" element={<ExportScreen />} />
        <Route path="/more" element={<More />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/data" element={<DataScreen />} />
        <Route path="/alerts" element={<AlertsScreen />} />
        <Route path="/lifeos" element={<LifeOSScreen />} />
        <Route path="/rir" element={<Rir />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {/* La sesión pinta su propio temporizador; fuera de ella se muestra sobre la barra inferior. */}
      {!inSession && <RestTimerBar bottomOffset={NAV_HEIGHT} />}
      {!inSession && <BottomNav />}
    </>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
