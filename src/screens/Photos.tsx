import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useSearchParams } from 'react-router'
import { Camera, Columns2, Lock, RefreshCw, SplitSquareHorizontal, Trash2 } from 'lucide-react'
import { db, type Photo, type PhotoKind } from '../db'
import { Page, Card, Button, SectionTitle, Banner, Empty, Chips, Sheet, Field, Input, Select } from '../components/ui'
import { ProgressTabs } from '../components/TrainTabs'
import { PHOTO_CONDITIONS, PHOTO_KINDS, kindInfo, processPhoto, useBlobUrl } from '../lib/photos'
import { fmtDate, nowIso, todayStr } from '../lib/dates'

type Group = 'body' | 'face'
const GROUP_OPTS = [{ value: 'body' as Group, label: 'Cuerpo' }, { value: 'face' as Group, label: 'Cara' }]

export function PrivacyNote() {
  return (
    <div className="flex items-start gap-2 px-1 text-xs leading-snug text-muted">
      <Lock size={14} className="mt-0.5 shrink-0" />
      <span>Las fotos se guardan solo en este dispositivo. La app no las analiza, no las puntúa y no las envía a ningún sitio.</span>
    </div>
  )
}

function Thumb({ photo, onClick, className = '' }: { photo: Photo; onClick?: () => void; className?: string }) {
  const url = useBlobUrl(photo.thumb)
  return (
    <button type="button" onClick={onClick} className={`relative overflow-hidden rounded-xl bg-surface-2 ${className}`} style={{ aspectRatio: '3 / 4' }}>
      {url && <img src={url} alt={kindInfo(photo.kind).label} className="size-full object-cover" draggable={false} />}
    </button>
  )
}

function Viewer({ photo, onClose, onDelete }: { photo: Photo | null; onClose: () => void; onDelete?: (p: Photo) => void }) {
  const url = useBlobUrl(photo?.blob)
  if (!photo) return null
  return (
    <Sheet open onClose={onClose} title={`${kindInfo(photo.kind).label} · ${fmtDate(photo.date)}`}>
      {url && <img src={url} alt="" className="mx-auto max-h-[62vh] w-auto rounded-xl" />}
      {onDelete && (
        <Button variant="danger" full onClick={() => { if (confirm('¿Borrar esta foto? No se puede deshacer.')) onDelete(photo) }}>
          <Trash2 size={18} /> Borrar foto
        </Button>
      )}
    </Sheet>
  )
}

export function PhotosHome() {
  const nav = useNavigate()
  const [group, setGroup] = useState<Group>('body')
  const [view, setView] = useState<Photo | null>(null)
  const photos = useLiveQuery(() => db.photos.orderBy('date').reverse().toArray())
  if (!photos) return null

  const inGroup = photos.filter((p) => kindInfo(p.kind).group === group)
  const dates = [...new Set(inGroup.map((p) => p.date))]
  const order = (k: PhotoKind) => PHOTO_KINDS.findIndex((x) => x.key === k)
  const canCompare = PHOTO_KINDS.some((k) => new Set(photos.filter((p) => p.kind === k.key).map((p) => p.date)).size >= 2)

  return (
    <Page title="Fotos">
      <ProgressTabs />
      <PrivacyNote />
      <Chips value={group} onChange={setGroup} options={GROUP_OPTS} />
      {group === 'face' && <Banner>Opcional. Con una vez al mes basta. Sirve solo para que tú veas cambios; no hay ejercicios faciales ni valoraciones.</Banner>}
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => nav(`/photos/session?fecha=${todayStr()}${group === 'face' ? '&grupo=face' : ''}`)}><Camera size={18} /> Nuevas fotos</Button>
        <Button variant="secondary" disabled={!canCompare} onClick={() => nav('/photos/compare')}><SplitSquareHorizontal size={18} /> Comparar</Button>
      </div>
      {!canCompare && photos.length > 0 && <p className="px-1 text-xs text-muted">Para comparar necesitas el mismo tipo de foto en dos fechas distintas.</p>}

      {dates.length === 0 ? (
        <Empty>
          {group === 'body'
            ? 'Aún no hay fotos. Lo ideal es hacerlas el mismo día que la evaluación mensual, con la misma luz y la misma distancia.'
            : 'Aún no hay fotos de cara.'}
        </Empty>
      ) : dates.map((d) => {
        const list = inGroup.filter((p) => p.date === d).sort((a, b) => order(a.kind) - order(b.kind))
        return (
          <div key={d}>
            <SectionTitle action={<button className="text-sm text-accent" onClick={() => nav(`/photos/session?fecha=${d}${group === 'face' ? '&grupo=face' : ''}`)}>Editar</button>}>
              {fmtDate(d)} · {list.length} {list.length === 1 ? 'foto' : 'fotos'}
            </SectionTitle>
            <div className="grid grid-cols-4 gap-1.5">
              {list.map((p) => <Thumb key={p.id} photo={p} onClick={() => setView(p)} />)}
            </div>
          </div>
        )
      })}
      <Viewer photo={view} onClose={() => setView(null)} />
    </Page>
  )
}

function KindCard({ kind, date, current, reference, onView }: { kind: PhotoKind; date: string; current?: Photo; reference?: Photo; onView: (p: Photo) => void }) {
  const info = kindInfo(kind)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const onFile = async (f: File | undefined) => {
    if (!f) return
    setBusy(true); setError(undefined)
    try {
      const p = await processPhoto(f)
      await db.transaction('rw', db.photos, async () => {
        await db.photos.where('date').equals(date).filter((x) => x.kind === kind).delete()
        await db.photos.add({ date, kind, ...p, createdAt: nowIso() })
      })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{info.label}{info.optional && <span className="ml-1.5 text-xs font-normal text-muted">opcional</span>}</div>
          <p className="mt-0.5 text-sm leading-snug text-muted">{info.guide}</p>
        </div>
      </div>
      <div className="flex items-end gap-3">
        {current ? <Thumb photo={current} className="w-24" onClick={() => onView(current)} /> : (
          <div className="grid w-24 place-items-center rounded-xl border border-dashed border-line text-muted" style={{ aspectRatio: '3 / 4' }}><Camera size={22} /></div>
        )}
        {reference && (
          <div className="w-16 text-center">
            <Thumb photo={reference} className="w-16 opacity-80" onClick={() => onView(reference)} />
            <div className="mt-1 text-[10px] leading-tight text-muted">Referencia<br />{fmtDate(reference.date, false)}</div>
          </div>
        )}
        <div className="flex-1" />
        <Button size="sm" variant={current ? 'secondary' : 'primary'} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Guardando…' : current ? <><RefreshCw size={15} /> Repetir</> : <><Camera size={15} /> Añadir</>}
        </Button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; onFile(f) }} />
    </Card>
  )
}

export function PhotoSession() {
  const [params, setParams] = useSearchParams()
  const date = params.get('fecha') ?? todayStr()
  const group: Group = params.get('grupo') === 'face' ? 'face' : 'body'
  const [view, setView] = useState<Photo | null>(null)
  const photos = useLiveQuery(() => db.photos.where('date').equals(date).toArray(), [date])
  const earlier = useLiveQuery(() => db.photos.where('date').below(date).sortBy('date'), [date])
  if (!photos || !earlier) return null

  const set = (patch: Record<string, string>) => setParams({ fecha: date, ...(group === 'face' ? { grupo: 'face' } : {}), ...patch }, { replace: true })

  return (
    <Page title={group === 'body' ? 'Fotos del cuerpo' : 'Fotos de cara'} back>
      <PrivacyNote />
      <Field label="Fecha"><Input type="date" value={date} max={todayStr()} onChange={(e) => e.target.value && set({ fecha: e.target.value })} /></Field>
      <Chips value={group} onChange={(g) => setParams({ fecha: date, ...(g === 'face' ? { grupo: 'face' } : {}) }, { replace: true })} options={GROUP_OPTS} />
      <Banner>
        <div className="mb-1 font-semibold">Para poder comparar</div>
        <ul className="list-disc space-y-0.5 pl-4">{PHOTO_CONDITIONS.map((c) => <li key={c}>{c}</li>)}</ul>
      </Banner>
      {PHOTO_KINDS.filter((k) => k.group === group).map((k) => (
        <KindCard key={k.key} kind={k.key} date={date}
          current={photos.find((p) => p.kind === k.key)}
          reference={earlier.filter((p) => p.kind === k.key).at(-1)}
          onView={setView} />
      ))}
      <p className="px-1 text-xs text-muted">Las fotos se reducen y se les quitan los metadatos (como la ubicación) antes de guardarlas.</p>
      <Viewer photo={view} onClose={() => setView(null)} onDelete={view?.date === date ? async (p) => { await db.photos.delete(p.id!); setView(null) } : undefined} />
    </Page>
  )
}

function CompareSlider({ a, b }: { a: Photo; b: Photo }) {
  const urlA = useBlobUrl(a.blob), urlB = useBlobUrl(b.blob)
  const [pos, setPos] = useState(50)
  const box = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const update = (x: number) => {
    const r = box.current!.getBoundingClientRect()
    setPos(Math.min(100, Math.max(0, ((x - r.left) / r.width) * 100)))
  }
  return (
    <div className="space-y-3">
      <div ref={box} className="relative mx-auto max-h-[68vh] w-full cursor-ew-resize select-none overflow-hidden rounded-2xl bg-black"
        style={{ aspectRatio: `${b.w} / ${b.h}`, touchAction: 'none' }}
        onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); update(e.clientX) }}
        onPointerMove={(e) => { if (dragging.current) update(e.clientX) }}
        onPointerUp={() => { dragging.current = false }}
        onPointerCancel={() => { dragging.current = false }}>
        {urlB && <img src={urlB} alt="Después" className="absolute inset-0 size-full object-contain" draggable={false} />}
        {urlA && <img src={urlA} alt="Antes" className="absolute inset-0 size-full object-contain" draggable={false} style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />}
        <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white/90 shadow" style={{ left: `${pos}%` }}>
          <div className="absolute top-1/2 left-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-black shadow-lg">
            <Columns2 size={18} />
          </div>
        </div>
        <span className="pointer-events-none absolute top-2 left-2 rounded-lg bg-black/60 px-2 py-1 text-xs font-medium text-white">{fmtDate(a.date, false)}</span>
        <span className="pointer-events-none absolute top-2 right-2 rounded-lg bg-black/60 px-2 py-1 text-xs font-medium text-white">{fmtDate(b.date, false)}</span>
      </div>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="w-full accent-[var(--accent)]" aria-label="Posición del deslizador" />
    </div>
  )
}

function SideBySide({ a, b }: { a: Photo; b: Photo }) {
  const urlA = useBlobUrl(a.blob), urlB = useBlobUrl(b.blob)
  return (
    <div className="grid grid-cols-2 gap-2">
      {[[a, urlA], [b, urlB]].map(([p, u], i) => (
        <div key={i}>
          <div className="overflow-hidden rounded-xl bg-black" style={{ aspectRatio: `${(p as Photo).w} / ${(p as Photo).h}` }}>
            {u && <img src={u as string} alt="" className="size-full object-contain" />}
          </div>
          <div className="mt-1 text-center text-xs text-muted">{fmtDate((p as Photo).date)}</div>
        </div>
      ))}
    </div>
  )
}

export function PhotoCompare() {
  const [params, setParams] = useSearchParams()
  const photos = useLiveQuery(() => db.photos.orderBy('date').toArray())
  const [mode, setMode] = useState<'slider' | 'side'>('slider')
  if (!photos) return null

  const kinds = PHOTO_KINDS.filter((k) => new Set(photos.filter((p) => p.kind === k.key).map((p) => p.date)).size >= 2)
  if (kinds.length === 0) {
    return <Page title="Comparar" back><Empty>Necesitas el mismo tipo de foto en dos fechas distintas.</Empty></Page>
  }
  const kind = (kinds.find((k) => k.key === params.get('tipo')) ?? kinds[0]).key
  const list = photos.filter((p) => p.kind === kind)
  const dates = [...new Set(list.map((p) => p.date))]
  const dA = dates.includes(params.get('a') ?? '') ? params.get('a')! : dates[0]
  const dB = dates.includes(params.get('b') ?? '') ? params.get('b')! : dates.at(-1)!
  const a = list.find((p) => p.date === dA)!, b = list.find((p) => p.date === dB)!
  const set = (patch: Record<string, string>) => setParams({ tipo: kind, a: dA, b: dB, ...patch }, { replace: true })

  return (
    <Page title="Comparar fotos" back>
      <Select value={kind} onChange={(e) => setParams({ tipo: e.target.value }, { replace: true })}>
        {kinds.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
      </Select>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Antes">
          <Select value={dA} onChange={(e) => set({ a: e.target.value })}>{dates.map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}</Select>
        </Field>
        <Field label="Después">
          <Select value={dB} onChange={(e) => set({ b: e.target.value })}>{dates.map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}</Select>
        </Field>
      </div>
      <Chips size="sm" value={mode} onChange={setMode} options={[{ value: 'slider', label: 'Deslizador' }, { value: 'side', label: 'Lado a lado' }]} />
      {mode === 'slider' ? <CompareSlider key={`${a.id}-${b.id}`} a={a} b={b} /> : <SideBySide a={a} b={b} />}
      <p className="px-1 text-xs leading-snug text-muted">La luz, la hora y la distancia cambian mucho una foto. Fíjate en la tendencia junto con las medidas y la fuerza, no en una sola imagen.</p>
      <PrivacyNote />
    </Page>
  )
}
