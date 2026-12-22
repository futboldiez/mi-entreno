import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router'
import { User, ListChecks, Database, HelpCircle, Moon, BookOpen, History, Download, Upload, FileSpreadsheet, Trash2, Info, HeartPulse, ClipboardCheck, Camera, Sparkles, Link2, Bell } from 'lucide-react'
import { db } from '../db'
import { Page, List, Row, Card, Field, Input, Button, Banner, Chips, SectionTitle } from '../components/ui'
import { useProfile } from '../lib/data'
import { backupNow, exportCSV, importAll, wipeAll } from '../lib/backup'
import { daysBetween, fmtDate, localDate, todayStr } from '../lib/dates'
import { parseNum } from '../lib/format'
import { InstallWarning } from '../components/InstallWarning'
import { conectarLifeOS, desconectarLifeOS, enviarALifeOS, estadoLifeOS } from '../lib/lifeos'
import { activarAvisos, desactivarAvisos, estadoAvisos, probarAviso } from '../lib/avisos'

export function More() {
  const nav = useNavigate()
  return (
    <Page title="Más">
      <List>
        <Row icon={<Sparkles size={18} />} label="Asistente" sub="Resumen semanal, tendencias y sugerencias razonadas" onClick={() => nav('/assistant')} />
      </List>
      <List>
        <Row icon={<HeartPulse size={18} />} label="Salud" sub="Molestias, sueño, energía y recuperación" onClick={() => nav('/health')} />
        <Row icon={<ClipboardCheck size={18} />} label="Check-in semanal" onClick={() => nav('/checkin')} />
      </List>
      <List>
        <Row icon={<User size={18} />} label="Perfil y preferencias" onClick={() => nav('/profile')} />
        <Row icon={<ListChecks size={18} />} label="Editar rutina" onClick={() => nav('/routine')} />
        <Row icon={<BookOpen size={18} />} label="Biblioteca de ejercicios" onClick={() => nav('/library')} />
        <Row icon={<History size={18} />} label="Historial de entrenos" onClick={() => nav('/history')} />
      </List>
      <List>
        <Row icon={<Database size={18} />} label="Copias de seguridad y datos" onClick={() => nav('/data')} />
        <Row icon={<Bell size={18} />} label="Aviso de descanso" sub={estadoAvisos() === 'activados' ? 'Activado' : 'Notificación al terminar el descanso'} onClick={() => nav('/alerts')} />
        <Row icon={<Link2 size={18} />} label="Conectar con LifeOS" sub={estadoLifeOS().conectado ? 'Conectado' : 'Opcional'} onClick={() => nav('/lifeos')} />
        <Row icon={<HelpCircle size={18} />} label="RIR y doble progresión" onClick={() => nav('/rir')} />
        <Row icon={<Info size={18} />} label="Sobre la app" onClick={() => nav('/about')} />
      </List>
    </Page>
  )
}

export function AlertsScreen() {
  const [estado, setEstado] = useState(estadoAvisos)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (f: () => Promise<unknown>, ok: string) => {
    setBusy(true)
    setMsg(null)
    try { await f(); setMsg({ ok: true, t: ok }) }
    catch (e) { setMsg({ ok: false, t: navigator.onLine ? (e instanceof Error ? e.message : 'No se ha podido.') : 'Sin conexión: inténtalo cuando tengas internet.' }) }
    finally { setBusy(false); setEstado(estadoAvisos()) }
  }
  return (
    <Page title="Aviso de descanso" back>
      <Card className="space-y-2 text-[15px] leading-relaxed">
        <p>Te llega una notificación cuando termina el descanso, aunque estés en otra app o con el móvil bloqueado. No para tu música.</p>
        <p className="text-sm text-muted">Necesita internet. Para mandarla, un servidor tuyo recibe la dirección de aviso de este móvil y los segundos que faltan. Nada de tus entrenos ni de tu salud.</p>
      </Card>
      {estado === 'no-disponible' && <Banner tone="warn">Aquí no se puede activar. En el iPhone, abre la app desde su icono en la pantalla de inicio, no desde Safari.</Banner>}
      {estado === 'denegado' && <Banner tone="warn">Las notificaciones están bloqueadas. Actívalas en Ajustes del iPhone › Notificaciones › Entreno y vuelve aquí.</Banner>}
      {estado === 'apagados' && <Button size="lg" full disabled={busy} onClick={() => run(activarAvisos, 'Activado. Haz una prueba para comprobarlo.')}><Bell size={18} /> {busy ? 'Activando…' : 'Activar aviso'}</Button>}
      {estado === 'activados' && (
        <>
          <Button size="lg" full disabled={busy} onClick={() => run(probarAviso, 'Bloquea el móvil o cambia de app: te llegará en 10 segundos.')}><Bell size={18} /> Probar en 10 segundos</Button>
          <Button variant="secondary" full disabled={busy} onClick={() => run(desactivarAvisos, 'Desactivado.')}>Desactivar</Button>
        </>
      )}
      {msg && <Banner tone={msg.ok ? 'accent' : 'warn'}>{msg.t}</Banner>}
    </Page>
  )
}

export function LifeOSScreen() {
  const [estado, setEstado] = useState(estadoLifeOS)
  const [codigo, setCodigo] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const hecho = (e: string | null, ok: string) => { setMsg(e ?? ok); setEstado(estadoLifeOS()) }
  return (
    <Page title="LifeOS" back>
      <Card className="space-y-2 text-[15px] leading-relaxed">
        <p>Si lo conectas, Mi Entreno manda a LifeOS un resumen de cada día de los últimos {60} días: <b>entrenos</b> con sus ejercicios, series y mejores marcas (cuentan como gimnasio hecho), <b>cardio</b>, <b>peso</b> y <b>hábitos de comida</b>. También tu <b>nivel por músculo</b>, para sus gráficas.</p>
        <p className="text-sm text-muted">No manda fotos, molestias, medidas ni notas. Se envía al abrir y al salir de la app, solo si algo cambió.</p>
      </Card>
      {estado.conectado ? (
        <>
          <Banner tone={estado.error ? 'warn' : 'accent'}>
            {estado.error ?? (estado.ultimo ? `Conectado. Último envío: ${fmtDate(localDate(estado.ultimo))} a las ${new Date(estado.ultimo).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}, con ${estado.dias ?? 0} ${estado.dias === 1 ? 'día' : 'días'} con datos.` : 'Conectado.')}
            {estado.dias === 0 && !estado.error && <div className="mt-1">No hay entrenos terminados, cardio, peso ni hábitos de comida en los últimos 60 días. En cuanto apuntes algo, llegará a LifeOS.</div>}
          </Banner>
          <Button full disabled={busy} onClick={async () => { setBusy(true); try { hecho(await enviarALifeOS(true), 'Enviado a LifeOS.') } finally { setBusy(false) } }}>{busy ? 'Enviando…' : 'Enviar ahora'}</Button>
          <Button variant="secondary" full onClick={() => { desconectarLifeOS(); hecho(null, 'Desconectado. Lo ya enviado sigue en LifeOS; para quitar el acceso, revoca «Mi Entreno» en LifeOS › Más › Dispositivos.') }}>Desconectar</Button>
        </>
      ) : (
        <Card className="space-y-3">
          <Field label="Código de conexión" hint="En LifeOS: Más › Mi Entreno › Conectar. Cópialo entero y pégalo aquí.">
            <Input value={codigo} onChange={(e) => setCodigo(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="https://…|lifeos_…" />
          </Field>
          <Button full disabled={busy || !codigo.trim()} onClick={async () => { setBusy(true); try { hecho(await conectarLifeOS(codigo), 'Conectado: ya tienes tus datos en LifeOS.'); setCodigo('') } finally { setBusy(false) } }}>{busy ? 'Conectando…' : 'Conectar'}</Button>
        </Card>
      )}
      {msg && <Banner tone="info">{msg}</Banner>}
    </Page>
  )
}

export function Profile() {
  const profile = useProfile()
  const [theme, setTheme] = useState(localStorage.getItem('theme') ?? 'system')
  if (!profile) return null
  const upd = (patch: Partial<typeof profile>) => db.profile.update('me', patch)
  const applyTheme = (t: string) => {
    setTheme(t)
    localStorage.setItem('theme', t)
    const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
  }
  return (
    <Page title="Perfil" back>
      <Card className="space-y-4">
        <Field label="Nombre (opcional)"><Input value={profile.name ?? ''} onChange={(e) => upd({ name: e.target.value || undefined })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Altura (cm)"><Input inputMode="numeric" value={profile.heightCm ?? ''} onChange={(e) => upd({ heightCm: parseNum(e.target.value) })} /></Field>
          <Field label="Año de nacimiento"><Input inputMode="numeric" value={profile.birthYear ?? ''} onChange={(e) => upd({ birthYear: parseNum(e.target.value) })} /></Field>
        </div>
        <Field label="Tabla de referencia de fuerza" hint="Solo se usa para comparar tu fuerza por músculo (Progreso › Fuerza).">
          <Chips value={profile.sex} onChange={(v) => upd({ sex: v })} options={[{ value: 'hombre' as const, label: 'Hombre' }, { value: 'mujer' as const, label: 'Mujer' }]} />
        </Field>
      </Card>
      <Card className="space-y-4">
        <Field label="Readaptación hasta" hint="Mientras dure: 2 series por ejercicio, 3–4 RIR y sin sugerencias de subir carga.">
          <Input type="date" value={profile.readaptationUntil} onChange={(e) => upd({ readaptationUntil: e.target.value })} />
        </Field>
        <Field label="Primera evaluación"><Input type="date" value={profile.firstEvaluation} onChange={(e) => upd({ firstEvaluation: e.target.value })} /></Field>
      </Card>
      <Card className="space-y-2">
        <Field label="Alergias" hint="Se excluyen de menús, recetas y sugerencias. Revisa siempre etiquetas: puede haber trazas o ingredientes ocultos en productos preparados.">
          <Input defaultValue={profile.allergies.join(', ')} onBlur={(e) => upd({ allergies: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} />
        </Field>
      </Card>
      <Card>
        <label className="flex items-center gap-3">
          <input type="checkbox" checked={!!profile.showProtein} onChange={(e) => upd({ showProtein: e.target.checked })} className="size-5 accent-[var(--accent)]" />
          <span className="flex-1">
            <span className="block">Mostrar proteína aproximada</span>
            <span className="block text-sm text-muted">Opcional. Referencia flexible: 120–140 g al día.</span>
          </span>
        </label>
      </Card>
      <Card>
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-muted"><Moon size={16} /> Tema</div>
        <Chips value={theme} onChange={applyTheme} options={[{ value: 'system', label: 'Automático' }, { value: 'dark', label: 'Oscuro' }, { value: 'light', label: 'Claro' }]} />
      </Card>
    </Page>
  )
}

export function DataScreen() {
  const profile = useProfile()
  const counts = useLiveQuery(async () => ({
    sessions: await db.sessions.count(), sets: await db.sets.count(), evals: await db.evaluations.count(), pains: await db.pains.count(), weights: await db.weights.count(), acts: await db.activities.count(), photos: await db.photos.count(),
    // Tamaño aproximado de la copia con fotos (el texto base64 ocupa ~4/3 del binario).
    photoMB: (await db.photos.toArray()).reduce((a, p) => a + p.blob.size + p.thumb.size, 0) * 1.37 / 1e6,
  }))
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string>()
  const [confirmText, setConfirmText] = useState('')
  const [persisted, setPersisted] = useState<boolean>()
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted).catch(() => {}) }, [])
  if (!profile || !counts) return null
  const days = profile.lastBackupAt ? daysBetween(localDate(profile.lastBackupAt), todayStr()) : undefined

  return (
    <Page title="Datos" back>
      <InstallWarning />
      <Banner tone={days === undefined || days >= 7 ? 'warn' : 'accent'}>
        Tus datos se guardan <b>solo en este dispositivo</b>. Si borras la app de la pantalla de inicio o los datos de Safari, se pierden. Haz una copia cada semana y guárdala en Archivos o iCloud Drive.
        <div className="mt-1">{profile.lastBackupAt ? `Última copia: ${fmtDate(localDate(profile.lastBackupAt))}.` : 'Aún no hay ninguna copia.'}</div>
      </Banner>
      <Card>
        <div className="text-sm text-muted">{counts.sessions} entrenos · {counts.sets} series · {counts.acts} actividades · {counts.evals} evaluaciones · {counts.weights} pesajes · {counts.pains} molestias · {counts.photos} fotos</div>
        {persisted === false && <div className="mt-1 text-xs text-muted">Almacenamiento persistente no concedido por el navegador: las copias son aún más importantes.</div>}
      </Card>
      <Button size="lg" full onClick={async () => { if (await backupNow()) setMsg('Copia creada (sin fotos).') }}><Download size={18} /> Hacer copia (JSON)</Button>
      {counts.photos > 0 && (
        <>
          <Button variant="secondary" full disabled={busy} onClick={async () => {
            setBusy(true)
            try { if (await backupNow(true)) setMsg('Copia completa con fotos creada.') } finally { setBusy(false) }
          }}><Camera size={18} /> {busy ? 'Preparando…' : `Copia completa con fotos (≈ ${Math.max(1, Math.round(counts.photoMB))} MB)`}</Button>
          <p className="-mt-1 text-xs text-muted">La copia normal no incluye fotos. La completa contiene tus fotos: guárdala solo en un sitio privado tuyo.{counts.photoMB > 150 ? ' Es muy grande: el iPhone podría no tener memoria para prepararla. Si falla, guarda las fotos más antiguas en tu carrete y bórralas de la app.' : ''}</p>
        </>
      )}

      <SectionTitle>Exportar a hoja de cálculo (CSV)</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {([['series', 'Series'], ['evaluaciones', 'Evaluaciones'], ['molestias', 'Molestias'], ['actividades', 'Cardio'], ['habitos', 'Hábitos'], ['suplementos', 'Suplementos']] as const).map(([k, label]) => (
          <Button key={k} variant="secondary" size="sm" onClick={() => exportCSV(k)}><FileSpreadsheet size={16} /> {label}</Button>
        ))}
      </div>

      <SectionTitle>Restaurar</SectionTitle>
      <Button variant="secondary" full onClick={() => fileRef.current?.click()}><Upload size={18} /> Importar copia (JSON)</Button>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (!f) return
        if (!confirm('Importar reemplaza los datos actuales por los de la copia (las fotos solo si la copia las incluye). ¿Continuar?')) return
        try { await importAll(await f.text()); setMsg('Copia restaurada.') } catch (err) { setMsg((err as Error).message) }
      }} />
      {msg && <Banner tone="accent">{msg}</Banner>}

      {counts.photos > 0 && (
        <>
          <SectionTitle>Fotos</SectionTitle>
          <Button variant="secondary" full onClick={async () => {
            if (!confirm(`Se borrarán las ${counts.photos} fotos de este dispositivo. No se puede deshacer. ¿Continuar?`)) return
            await db.photos.clear(); setMsg('Fotos eliminadas.')
          }}><Trash2 size={18} /> Eliminar todas las fotos</Button>
        </>
      )}

      <SectionTitle>Eliminar todos los datos</SectionTitle>
      <Card className="space-y-3">
        <p className="text-sm text-muted">Borra entrenos, medidas, molestias, fotos y ajustes de este dispositivo. No se puede deshacer. Escribe <b className="text-ink">BORRAR</b> para confirmar.</p>
        <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="BORRAR" />
        <Button variant="danger" full disabled={confirmText !== 'BORRAR'} onClick={async () => { await wipeAll(); location.replace(location.pathname) }}><Trash2 size={18} /> Eliminar todo</Button>
      </Card>
    </Page>
  )
}

export function Rir() {
  return (
    <Page title="RIR y progresión" back>
      <Card className="space-y-3 text-[15px] leading-relaxed">
        <p><b>RIR = repeticiones en reserva.</b> Cuántas repeticiones más podrías haber hecho con buena técnica al terminar la serie.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>RIR 0</b>: no podías hacer ni una más (fallo).</li>
          <li><b>RIR 1–2</b>: quedaban 1–2. Zona de trabajo habitual.</li>
          <li><b>RIR 3–4</b>: cómodo. Es lo que toca en readaptación.</li>
        </ul>
        <p>No hace falta entrenar al fallo para progresar, y evitarlo reduce la fatiga y el riesgo de molestias.</p>
      </Card>
      <Card className="space-y-3 text-[15px] leading-relaxed">
        <p><b>Doble progresión.</b> Mantén el peso hasta completar el máximo del rango en todas las series; entonces sube un poco la carga y vuelve al mínimo.</p>
        <div className="tabular rounded-xl bg-surface-2 p-3 text-sm">
          Press inclinado 3 × 8–10<br />
          Sesión 1: 8 · 8 · 8<br />
          Sesión 2: 9 · 8 · 8<br />
          Sesión 3: 10 · 9 · 8<br />
          Sesión 4: 10 · 10 · 10 → sube carga
        </div>
        <p>Solo se sugiere subir si además la técnica fue buena, el RIR adecuado y <b>no hay molestias recientes</b>. Una repetición más también es progreso.</p>
      </Card>
    </Page>
  )
}

export function About() {
  return (
    <Page title="Sobre la app" back>
      <Card className="space-y-3 text-[15px] leading-relaxed">
        <p>App personal de entrenamiento y evolución. Funciona sin conexión y no tiene servidor: todo se guarda en este dispositivo.</p>
        <p>No diagnostica lesiones, no estima porcentajes de grasa y no puntúa el aspecto físico. Las sugerencias son orientativas y se basan solo en lo que registras.</p>
        <p>El asistente analiza tus datos con reglas dentro del propio móvil: no usa servicios externos ni APIs de pago. Si activas el texto para una IA externa, eres tú quien decide qué datos incluir y dónde pegarlo; nunca incluye fotos.</p>
        <p>Si una molestia es intensa, empeora o persiste, consulta con un profesional sanitario.</p>
      </Card>
    </Page>
  )
}
