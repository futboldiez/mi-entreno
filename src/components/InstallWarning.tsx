import { Share, SquarePlus, Smartphone } from 'lucide-react'

/** iPhone o iPad (el iPad moderno se presenta como Mac con pantalla táctil). */
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Abierta desde el icono de la pantalla de inicio (no dentro de Safari). */
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

/**
 * En una pestaña de Safari los datos no están a salvo: en modo privado se borran al cerrarla y, en una pestaña
 * normal, Safari borra los datos de webs que no visitas en 7 días. Desde el icono de inicio no pasa ninguna de las dos cosas.
 */
export function InstallWarning() {
  if (!isIOS() || isInstalled()) return null
  return (
    <section aria-labelledby="install-title" className="rounded-[22px] bg-warn-soft p-4 text-ink">
      <h2 id="install-title" className="font-display text-[26px]">Así no se guardan tus datos</h2>
      <p className="mt-2 text-[15px] leading-snug">
        Estás usando Mi Entreno dentro de Safari. En una pestaña privada todo se borra al cerrarla, y en una normal Safari lo borra si pasas unos días sin entrar.
      </p>
      <ol className="mt-3 space-y-2.5 text-[15px]">
        <li className="flex gap-3"><Smartphone size={20} className="mt-0.5 shrink-0 text-warn" /><span>Abre esta página en una <b>pestaña normal</b>, no privada.</span></li>
        <li className="flex gap-3"><Share size={20} className="mt-0.5 shrink-0 text-warn" /><span>Toca <b>Compartir</b> y luego <b>Añadir a pantalla de inicio</b>. Si aparece «Abrir como app web», déjalo activado.</span></li>
        <li className="flex gap-3"><SquarePlus size={20} className="mt-0.5 shrink-0 text-warn" /><span>Desde ahora ábrela <b>siempre desde ese icono</b>. Ahí los datos se quedan.</span></li>
      </ol>
      <p className="mt-3 text-[13px] text-muted">Lo que guardes aquí en Safari no pasa al icono. Si tienes algo que conservar, haz antes una copia en Más → Copias de seguridad e impórtala desde el icono.</p>
    </section>
  )
}
