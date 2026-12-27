import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { AlertTriangle, BookOpen, Check, ChevronLeft, ChevronRight, CircleCheck, Copy, Info, Lightbulb, Lock, Send, Share2, Sparkles, Wrench } from 'lucide-react'
import { db } from '../db'
import { Page, Card, Button, SectionTitle, Banner, Empty, Chips, Sheet, List, Row, TextArea } from '../components/ui'
import { useAssistantData } from '../lib/useData'
import { AREA_LABEL, analyze, nextSession, weekSummary, type Insight, type Proposal } from '../lib/assistant'
import { LEARN, type LearnKey } from '../lib/learn'
import { EXPORT_SECTIONS, QUESTIONS, buildExport, type ExportSection } from '../lib/aiExport'
import { saveVersion } from '../lib/routine'
import { addDays, fmtDate, startOfWeek, todayStr, weekdayName, weekdayOf } from '../lib/dates'
import { fmtNum } from '../lib/format'
import { fmtTarget } from '../lib/sets'

const TONE_ORDER = { warn: 0, neutral: 1, good: 2 }

function LearnSheet({ k, onClose }: { k: LearnKey | null; onClose: () => void }) {
  if (!k) return null
  const t = LEARN[k]
  return (
    <Sheet open onClose={onClose} title={t.title}>
      {t.text.map((p, i) => <p key={i} className="text-[15px] leading-relaxed">{p}</p>)}
    </Sheet>
  )
}

function InsightCard({ ins, onLearn, onProposal }: { ins: Insight; onLearn: (k: LearnKey) => void; onProposal: (p: Proposal) => void }) {
  const Icon = ins.tone === 'warn' ? AlertTriangle : ins.tone === 'good' ? CircleCheck : Lightbulb
  const color = ins.tone === 'warn' ? 'text-warn' : ins.tone === 'good' ? 'text-accent' : 'text-info'
  return (
    <Card className="space-y-2.5">
      <div className="flex items-start gap-2.5">
        <Icon size={19} className={`mt-0.5 shrink-0 ${color}`} />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-muted">{AREA_LABEL[ins.area]}</div>
          <div className="font-semibold leading-snug">{ins.title}</div>
        </div>
      </div>
      <div>
        <div className="text-xs font-semibold text-muted">Datos</div>
        <ul className="mt-0.5 space-y-0.5 text-sm leading-snug">{ins.facts.map((f, i) => <li key={i}>{f}</li>)}</ul>
      </div>
      {ins.estimate && (
        <div>
          <div className="text-xs font-semibold text-muted">Interpretación <span className="font-normal">(estimación)</span></div>
          <p className="mt-0.5 text-sm leading-snug">{ins.estimate}</p>
        </div>
      )}
      {ins.suggestion && (
        <div className="rounded-xl bg-surface-2 p-3">
          <div className="text-xs font-semibold text-accent">Sugerencia</div>
          <p className="mt-0.5 text-sm leading-snug">{ins.suggestion}</p>
          {ins.why && <p className="mt-1.5 text-xs leading-snug text-muted"><b>Por qué:</b> {ins.why}</p>}
        </div>
      )}
      {(ins.learn || ins.proposal) && (
        <div className="flex flex-wrap gap-2">
          {ins.proposal && <Button size="sm" onClick={() => onProposal(ins.proposal!)}><Wrench size={15} /> Revisar cambio</Button>}
          {ins.learn && <Button size="sm" variant="ghost" onClick={() => onLearn(ins.learn!)}><BookOpen size={15} /> {LEARN[ins.learn].title}</Button>}
        </div>
      )}
    </Card>
  )
}

export function AssistantHome() {
  const nav = useNavigate()
  const data = useAssistantData()
  const today = todayStr()
  const [week, setWeek] = useState<string>()
  const [learn, setLearn] = useState<LearnKey | null>(null)
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [msg, setMsg] = useState<string>()

  const result = useMemo(() => {
    if (!data) return undefined
    const insights = analyze(data, today).filter((i) => !i.proposal || !(data.profile.dismissedProposals ?? []).includes(i.proposal.id))
    return { insights: insights.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]), next: nextSession(data, today) }
  }, [data, today])
  if (!data || !result) return null

  // Lunes y martes se muestra por defecto la semana anterior, ya completa.
  const defWeek = weekdayOf(today) <= 2 ? addDays(startOfWeek(today), -7) : startOfWeek(today)
  const ws = week ?? defWeek
  const sum = weekSummary(data, ws, today)
  const routine = data.routines.find((r) => r.active === 1)

  const apply = async (p: Proposal) => {
    if (!routine) return
    await saveVersion(routine, p.days, p.note)
    setProposal(null)
    setMsg(`Rutina actualizada a una versión nueva. Puedes volver a la anterior desde Editar rutina.`)
  }
  const dismiss = async (p: Proposal) => {
    await db.profile.update('me', { dismissedProposals: [...(data.profile.dismissedProposals ?? []), p.id] })
    setProposal(null)
  }

  const summaryLines = [
    `${sum.sessions} ${sum.sessions === 1 ? 'entreno' : 'entrenos'}${sum.planned ? ` de ${sum.planned} previstos` : ''} · ${sum.sets} series${sum.minutes ? ` · ${Math.round(sum.minutes)} min` : ''}${sum.difficulty !== undefined ? ` · dificultad media ${fmtNum(sum.difficulty)}/10` : ''}`,
    `Cardio: ${sum.cardio ? `${sum.cardio} ${sum.cardio === 1 ? 'sesión' : 'sesiones'}, ${Math.round(sum.cardioMin)} min` : 'ninguna sesión'}`,
    sum.improved.length ? `Mejoras respecto a la sesión anterior: ${sum.improved.join(', ')}` : '',
    sum.checkin ? `Check-in: sueño ${sum.checkin.sleep ?? '—'}/5, energía ${sum.checkin.energy ?? '—'}/5, recuperación ${sum.checkin.recovery ?? '—'}/5` : 'Sin check-in esta semana',
    sum.pains ? `Molestias: ${sum.pains} (máx. ${sum.maxPain}/10)` : 'Sin molestias registradas',
    sum.habitDays ? `Hábitos anotados ${sum.habitDays} días` : '',
  ].filter(Boolean)

  return (
    <Page title="Asistente" subtitle="Analiza tus datos en el móvil, sin conexión y sin enviar nada">
      <button className="flex w-full items-center gap-2 px-1 text-left text-xs text-muted" onClick={() => setLearn('hechos')}>
        <Info size={14} className="shrink-0" />
        <span>Cada observación separa <b className="text-ink">datos</b>, <b className="text-ink">estimación</b> y <b className="text-ink">sugerencia</b>. No diagnostica ni valora tu físico. <span className="text-accent">Más info</span></span>
      </button>
      {msg && <Banner tone="accent">{msg}</Banner>}

      <SectionTitle>Resumen semanal</SectionTitle>
      <Card>
        <div className="mb-2 flex items-center justify-between">
          <button aria-label="Semana anterior" className="grid size-9 place-items-center rounded-full bg-surface-2" onClick={() => setWeek(addDays(ws, -7))}><ChevronLeft size={18} /></button>
          <div className="text-center">
            <div className="text-sm font-semibold">{ws === startOfWeek(today) ? 'Esta semana' : `Semana del ${fmtDate(ws, false)}`}</div>
            {sum.partial && <div className="text-xs text-muted">en curso</div>}
          </div>
          <button aria-label="Semana siguiente" className="grid size-9 place-items-center rounded-full bg-surface-2 disabled:opacity-30" disabled={ws >= startOfWeek(today)} onClick={() => setWeek(addDays(ws, 7))}><ChevronRight size={18} /></button>
        </div>
        <ul className="space-y-1 text-sm leading-snug">{summaryLines.map((l, i) => <li key={i} className="flex gap-2"><span className="text-muted">·</span><span>{l}</span></li>)}</ul>
      </Card>

      {result.next && (
        <>
          <SectionTitle>Próximo entreno · {result.next.date === today ? 'hoy' : weekdayName(weekdayOf(result.next.date)).toLowerCase()}</SectionTitle>
          <List>
            {result.next.items.map(({ item, ex, s, last }, i) => (
              <div key={i} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium">{ex?.name ?? item.exerciseId}</span>
                  <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${s.kind === 'up' ? 'bg-accent-soft text-accent' : s.kind === 'pain' ? 'bg-warn-soft text-warn' : 'bg-surface-2 text-muted'}`}>
                    {{ up: 'Subir', down: 'Bajar', deload: 'Descarga', hold: 'Mantener', pain: 'Molestia', readapt: 'Readaptación', first: 'Primera vez' }[s.kind]}
                  </span>
                </div>
                <div className="text-xs text-muted">{ex ? fmtTarget(ex, item, item.sets) : ''}{last ? ` · última: ${fmtDate(last.date, false)}, ${last.sets.map((x) => `${x.weight !== undefined && !ex?.bodyweight ? fmtNum(x.weight, 2) + '×' : ''}${x.reps}`).join(' · ')}` : ''}</div>
                <p className="mt-1 text-sm leading-snug">{s.title && <b>{s.title}. </b>}{s.text}</p>
              </div>
            ))}
          </List>
          <p className="px-1 text-xs text-muted">Basado en tu última sesión parecida de cada ejercicio: mismas repeticiones y el músculo igual de cansado. Con molestias recientes nunca se sugiere subir.</p>
        </>
      )}

      <SectionTitle>Observaciones</SectionTitle>
      {result.insights.length === 0
        ? <Empty>Aún no hay datos suficientes. Las observaciones aparecerán cuando registres unas semanas de entrenos, cardio y check-ins.</Empty>
        : result.insights.map((ins) => <InsightCard key={ins.id} ins={ins} onLearn={setLearn} onProposal={setProposal} />)}

      <SectionTitle>Más</SectionTitle>
      <List>
        <Row icon={<BookOpen size={18} />} label="Aprender" sub="Explicaciones sencillas de gimnasio y nutrición" onClick={() => nav('/assistant/learn')} />
        <Row icon={<Send size={18} />} label="Preparar texto para una IA externa" sub={data.profile.aiExport ? 'Activado · tú decides qué se incluye' : 'Desactivado'} onClick={() => nav('/assistant/export')} />
      </List>

      <LearnSheet k={learn} onClose={() => setLearn(null)} />
      {proposal && (
        <Sheet open onClose={() => setProposal(null)} title="Cambio propuesto">
          <Card><div className="font-semibold">{proposal.summary}</div><p className="mt-1 text-sm text-muted">{proposal.note.replace(/^Asistente: /, '')}</p></Card>
          <p className="text-sm text-muted">Se guardará como una versión nueva de la rutina (v{(routine?.version ?? 0) + 1}). La actual queda en el historial y puedes restaurarla cuando quieras.</p>
          <Button full size="lg" onClick={() => apply(proposal)}><Check size={18} /> Aplicar cambio</Button>
          <Button full variant="secondary" onClick={() => dismiss(proposal)}>Descartar propuesta</Button>
        </Sheet>
      )}
    </Page>
  )
}

export function LearnScreen() {
  const [open, setOpen] = useState<LearnKey | null>(null)
  return (
    <Page title="Aprender" back>
      <List>
        {(Object.keys(LEARN) as LearnKey[]).map((k) => (
          <div key={k}>
            <Row label={LEARN[k].title} onClick={() => setOpen(open === k ? null : k)} />
            {open === k && <div className="space-y-2 px-4 pb-4 text-[15px] leading-relaxed">{LEARN[k].text.map((p, i) => <p key={i}>{p}</p>)}</div>}
          </div>
        ))}
      </List>
    </Page>
  )
}

export function ExportScreen() {
  const data = useAssistantData()
  const [question, setQuestion] = useState<string>(QUESTIONS[0].text)
  const [weeks, setWeeks] = useState(4)
  const [sections, setSections] = useState(() => new Set(EXPORT_SECTIONS.filter((s) => s.on).map((s) => s.key)))
  const [consent, setConsent] = useState(false)
  const [msg, setMsg] = useState<string>()
  const today = todayStr()
  const text = useMemo(() => (data ? buildExport(data, { sections, weeks, question }, today) : ''), [data, sections, weeks, question, today])
  if (!data) return null

  if (!data.profile.aiExport) {
    return (
      <Page title="IA externa" back>
        <Card className="space-y-3 text-[15px] leading-relaxed">
          <div className="flex items-center gap-2 font-semibold"><Lock size={18} className="text-accent" /> Desactivado</div>
          <p>Si quieres una segunda opinión de una IA como ChatGPT, la app puede preparar un texto con los datos que elijas para que tú lo copies y lo pegues allí.</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>La app <b>no envía nada</b> por sí misma y no usa ninguna API de pago.</li>
            <li>Nunca incluye fotos ni tu nombre.</li>
            <li>Los datos de salud (medidas, molestias, sueño) están desactivados por defecto.</li>
            <li>Lo que pegues en otro servicio queda sujeto a la privacidad de ese servicio.</li>
          </ul>
          <p className="text-sm text-muted">El asistente de la app funciona igual con esto desactivado.</p>
        </Card>
        <Button full size="lg" onClick={() => db.profile.update('me', { aiExport: true })}>Activar</Button>
      </Page>
    )
  }

  const toggle = (k: ExportSection) => { const n = new Set(sections); if (n.has(k)) n.delete(k); else n.add(k); setSections(n); setConsent(false) }
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setMsg('Copiado. Pégalo en la IA que prefieras.') } catch { setMsg('No se pudo copiar automáticamente: mantén pulsado el texto de la vista previa para copiarlo.') }
  }
  const share = async () => {
    try { await navigator.share({ text }) } catch (e) { if ((e as DOMException).name !== 'AbortError') copy() }
  }
  const healthOn = EXPORT_SECTIONS.filter((s) => s.health && sections.has(s.key)).map((s) => s.label.toLowerCase())

  return (
    <Page title="Texto para IA externa" back>
      <SectionTitle>Qué preguntar</SectionTitle>
      <div className="-mx-4 overflow-x-auto px-4"><div className="w-max">
        <Chips size="sm" value={QUESTIONS.find((q) => q.text === question)?.key} onChange={(k) => setQuestion(QUESTIONS.find((q) => q.key === k)!.text)} options={QUESTIONS.map((q) => ({ value: q.key, label: q.label }))} />
      </div></div>
      <TextArea value={question} onChange={(e) => setQuestion(e.target.value)} />

      <SectionTitle>Periodo</SectionTitle>
      <Chips value={weeks} onChange={(w) => { setWeeks(w); setConsent(false) }} options={[{ value: 1, label: '1 semana' }, { value: 4, label: '4 semanas' }, { value: 12, label: '3 meses' }]} />

      <SectionTitle>Qué datos incluir</SectionTitle>
      <List>
        {EXPORT_SECTIONS.map((s) => (
          <label key={s.key} className="flex items-start gap-3 px-4 py-3">
            <input type="checkbox" checked={sections.has(s.key)} onChange={() => toggle(s.key)} className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" />
            <span className="min-w-0 flex-1">
              <span className="block">{s.label}{s.health && <span className="ml-1.5 rounded bg-warn-soft px-1 py-0.5 text-[10px] font-semibold text-warn">SALUD</span>}</span>
              <span className="block text-sm text-muted">{s.desc}</span>
            </span>
          </label>
        ))}
        <div className="flex items-start gap-3 px-4 py-3 text-muted">
          <Lock size={18} className="mt-0.5 shrink-0" />
          <span className="text-sm">Fotos y nombre: nunca se incluyen.</span>
        </div>
      </List>

      <details className="glass rounded-2xl">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Vista previa del texto ({text.length.toLocaleString('es-ES')} caracteres)</summary>
        <pre className="max-h-80 overflow-auto whitespace-pre-wrap border-t border-line p-4 text-xs leading-relaxed select-text">{text}</pre>
      </details>

      <Card>
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" />
          <span className="text-sm leading-snug">
            He revisado el texto y entiendo que, si lo pego en un servicio externo, esos datos{healthOn.length ? <> (incluidos datos de salud: <b>{healthOn.join(', ')}</b>)</> : ''} saldrán de mi dispositivo.
          </span>
        </label>
      </Card>
      <div className="grid grid-cols-2 gap-2">
        <Button disabled={!consent} onClick={copy}><Copy size={18} /> Copiar</Button>
        <Button variant="secondary" disabled={!consent} onClick={share}><Share2 size={18} /> Compartir</Button>
      </div>
      {msg && <Banner tone="accent">{msg}</Banner>}
      <p className="px-1 text-xs leading-snug text-muted">Las respuestas de una IA externa son orientativas y pueden equivocarse. Los cambios de rutina hazlos tú en Editar rutina, que guarda el historial de versiones.</p>
      <Button variant="ghost" full onClick={() => db.profile.update('me', { aiExport: false })}>Desactivar esta función</Button>
      <div className="flex items-center justify-center gap-1.5 pb-2 text-xs text-muted"><Sparkles size={13} /> Sin API de pago · nada se envía automáticamente</div>
    </Page>
  )
}
