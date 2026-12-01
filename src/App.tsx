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
import { More, Profile, DataScreen, Rir, About } from './screens/More'

function Shell() {
  const { pathname } = useLocation()
  const inSession = pathname.startsWith('/session/')
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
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
        <Route path="/evaluation/:id" element={<EvaluationForm />} />
        <Route path="/health" element={<Health />} />
        <Route path="/pain/:id" element={<PainScreen />} />
        <Route path="/routine" element={<RoutineEditor />} />
        <Route path="/more" element={<More />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/data" element={<DataScreen />} />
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
