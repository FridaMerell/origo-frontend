import Image from "next/image"
import Link from "next/link"
import { APP_DESCRIPTION } from "@/app/lib/app-descriptions"
import { siteAppUrl } from "@/app/lib/config"
import { TENANTS, type TenantId } from "@/app/lib/tenant"
import { LogoMark } from "@/app/flux/ui/LogoMark"
import { Button } from "@/app/components/ui/Button"

const NAVY = "bg-[#25263B]"
const AMBER_FILTER = "brightness(0) saturate(100%) invert(64%) sepia(45%) saturate(821%) hue-rotate(343deg) brightness(92%) contrast(89%)"
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EFA052]"

/** One field of the example entity: name as it is written in the model, and its type in words. */
const FIELDS: [string, string][] = [
  ["title", "text"],
  ["status", "ej påbörjad, under arbete, klar"],
  ["due_date", "datum"],
  ["assignees", "användare, en eller flera"],
]

/* The rest of the example project. Nothing here is read from or sent to the API. */
const SWATCHES: { name: string; hex: string }[] = [
  { name: "Primär", hex: "#25263B" },
  { name: "Accent", hex: "#D85B32" },
  { name: "Markering", hex: "#EFA052" },
  { name: "Sekundär", hex: "#405B84" },
  { name: "Bakgrund", hex: "#F7F1E8" },
]

/**
 * The same piece of a project followed from the model to the code Flux generates. It is a real
 * sequence, so it is drawn as one: a line with a stop for each layer.
 */
function Derivation() {
  return (
    <figure className="relative rounded-card border border-[#FFF9F0]/15 bg-[#1D1E30]/70 p-5 shadow-2xl backdrop-blur-sm sm:p-7">
      <ol className="relative space-y-5 border-l border-[#EFA052]/40 pl-6">
        <li className="relative">
          <span aria-hidden className="absolute -left-[29px] top-1.5 size-2.5 rounded-full bg-[#EFA052]" />
          <p className="text-sm font-medium text-[#EFA052]">Domän</p>
          <div className="mt-2 overflow-hidden rounded-md border border-[#FFF9F0]/15">
            <p className="border-b border-[#FFF9F0]/15 bg-white/5 px-3 py-1.5 font-mono text-sm text-[#FFF9F0]">Uppgift</p>
            <dl className="divide-y divide-[#FFF9F0]/10 text-sm">
              {FIELDS.map(([name, type]) => (
                <div key={name} className="flex justify-between gap-4 px-3 py-1.5">
                  <dt className="font-mono text-[#FFF9F0]/85">{name}</dt>
                  <dd className="text-right text-[#FFF9F0]/55">{type}</dd>
                </div>
              ))}
            </dl>
          </div>
        </li>

        <li className="relative">
          <span aria-hidden className="absolute -left-[29px] top-1.5 size-2.5 rounded-full bg-[#EFA052]" />
          <p className="text-sm font-medium text-[#EFA052]">API</p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded bg-[#EFA052]/15 px-2 py-0.5 font-mono text-xs font-semibold text-[#EFA052]">GET</span>
            <span className="font-mono text-[#FFF9F0]/85">/tasks?status=open</span>
          </p>
        </li>

        <li className="relative">
          <span aria-hidden className="absolute -left-[29px] top-1.5 size-2.5 rounded-full bg-[#EFA052]" />
          <p className="text-sm font-medium text-[#EFA052]">Skärm</p>
          <p className="mt-2 text-sm leading-6 text-[#FFF9F0]/85">Öppna uppgifter</p>
        </li>

        <li className="relative">
          <span aria-hidden className="absolute -left-[29px] top-1.5 size-2.5 rounded-full border-2 border-[#EFA052] bg-[#1D1E30]" />
          <p className="text-sm font-medium text-[#EFA052]">Kod</p>
          <p className="mt-2 text-sm leading-6 text-[#FFF9F0]/85">Genereras från domänen och API:t</p>
        </li>
      </ol>
    </figure>
  )
}

/** An example identity, laid out like a brand board, with Flux's own components in it. Inert. */
function IdentityBoard() {
  return (
    <div inert aria-hidden className="select-none overflow-hidden rounded-card border border-border bg-surface shadow-card">
      <div className="grid grid-cols-2 sm:grid-cols-5">
        {SWATCHES.map((swatch) => (
          <div key={swatch.hex} className="border-b border-border even:border-r first:col-span-2 sm:border-b-0 sm:border-r sm:first:col-span-1 sm:last:border-r-0">
            <div className="h-24 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] sm:h-36" style={{ backgroundColor: swatch.hex }} />
            <div className="border-t border-border px-3 py-2.5">
              <p className="text-sm font-medium text-text">{swatch.name}</p>
              <p className="font-mono text-xs text-text-faint">{swatch.hex}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 border-t border-border p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-10 sm:p-7">
        <p className="font-display text-8xl font-semibold leading-none tracking-tight text-text">Aa</p>
        <div className="space-y-2">
          <p className="font-display text-3xl font-semibold tracking-tight text-text">Rubrik</p>
          <p className="text-lg font-medium text-text">Underrubrik</p>
          <p className="text-sm leading-6 text-text-muted">Brödtext i Geist. Typskalan ökar med faktorn 1,25 per steg.</p>
        </div>
      </div>

      {/* Flux's Button, in the example identity's own colours, as the generated design files would set them. */}
      <div className="flex flex-wrap items-center gap-3 border-t border-border p-5 sm:p-7" style={{ backgroundColor: "#F7F1E8" }}>
        <Button size="sm" style={{ backgroundColor: "#25263B", color: "#F7F1E8" }}>Spara</Button>
        <Button size="sm" variant="ghost" style={{ color: "#D85B32", boxShadow: "inset 0 0 0 1px #D85B32" }}>Avbryt</Button>
        <span className="text-sm font-semibold underline underline-offset-4" style={{ color: "#405B84" }}>Läs mer</span>
        <span className="ml-auto flex items-center gap-1.5 text-xs" style={{ color: "#25263B" }}>
          <span className="size-3 rounded-full border border-current" style={{ backgroundColor: "#F7F1E8" }} />
          <span className="size-3 rounded-full" style={{ backgroundColor: "#25263B" }} />
          Ljust och mörkt läge
        </span>
      </div>
    </div>
  )
}

const SIDES: { title: string; tone: string; items: string[] }[] = [
  { title: "Planering", tone: "bg-accent", items: ["Delmål", "Uppgifter", "Backlog", "Tidslinje", "Uppdateringar", "Dokument"] },
  { title: "Teknik", tone: "bg-secondary", items: ["Domän", "API", "Skärmar", "Roller och behörigheter", "Integrationer", "Stack", "Kodgenerator"] },
]

const OTHER_APPS = (Object.keys(TENANTS) as TenantId[])
  .filter((id) => id !== "flux")
  .map((id) => ({ id, name: TENANTS[id].name }))

/** Flux's start page for a visitor without a session. */
export default function FluxLanding() {
  return (
    <div className="flex flex-1 flex-col">
      <section className={`relative isolate overflow-hidden ${NAVY} text-[#FFF9F0]`}>
        <Image
          src="/flux/dragonfly.svg"
          alt=""
          aria-hidden
          width={1774}
          height={887}
          loading="eager"
          className="pointer-events-none absolute -left-[28rem] top-24 -z-10 h-[40rem] w-auto rotate-[14deg] opacity-[0.12] sm:-left-80 lg:-left-64 lg:top-10 lg:h-[56rem]"
          style={{ filter: AMBER_FILTER }}
        />

        <div className="container flex flex-col lg:min-h-[80svh]">
          <div className="grid flex-1 items-center gap-14 py-14 lg:grid-cols-2 lg:gap-20 lg:py-20">
            <div className="flex flex-col items-center text-center">
              {/* Flux's own lockup, as on its login page. */}
              <LogoMark />
              <p className="mt-8 max-w-md text-lg leading-8 text-[#FFF9F0]/80">
                Projekthantering med delmål och uppgifter. Projektets domänmodell, API och skärmar beskrivs i samma verktyg, och Flux kan generera kod från domänmodellen och API:t.
              </p>
              <Link
                href="/login"
                className={`mt-10 inline-flex items-center rounded-md bg-[#EFA052] px-6 py-3 text-base font-semibold text-[#25263B] no-underline transition-colors hover:bg-[#FFF9F0] ${FOCUS}`}
              >
                Logga in
              </Link>
            </div>

            <Derivation />
          </div>
        </div>
      </section>

      <section className="bg-bg text-text">
        <div className="container grid gap-12 py-16 sm:grid-cols-2 sm:py-20 lg:gap-16">
          {SIDES.map((side) => (
            <div key={side.title}>
              <h3 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
                <span aria-hidden className={`size-2 rounded-full ${side.tone}`} />
                {side.title}
              </h3>
              <ul className="mt-5 border-t border-border-strong/60">
                {side.items.map((item) => (
                  <li key={item} className="border-b border-border py-2.5 font-display text-xl font-medium tracking-tight">{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-border bg-surface-2/50 text-text">
        <div className="container grid items-center gap-12 py-20 sm:py-24 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <h2 className="font-display text-4xl font-semibold tracking-tight">Design</h2>
            <p className="mt-5 max-w-md text-lg leading-8 text-text-muted">
              Ett projekt kan ha en visuell identitet med färger för ljust och mörkt läge, typsnitt, typskala, avstånd, hörnradier, skuggor, logotyper och ikoner. Samma identitet kan användas i flera projekt. Flux kontrollerar färgernas kontrast mot WCAG och genererar designfiler.
            </p>
          </div>
          <div className="lg:col-span-7">
            <IdentityBoard />
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-surface text-text">
        {/* The same ruled lists as Planering and Teknik above. */}
        <div className="container py-16 sm:py-20">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <span aria-hidden className="size-2 rounded-full bg-text" />
            Fler appar i Origo
          </h2>
          <ul className="mt-5 grid border-t border-border-strong/60 sm:grid-cols-2 sm:gap-x-16">
            {OTHER_APPS.map((app) => (
              <li key={app.id} className="border-b border-border">
                <a href={siteAppUrl(app.id)} className="group block py-3 no-underline">
                  <span className="font-display text-xl font-medium tracking-tight text-text group-hover:text-accent">{app.name}</span>
                  <span className="mt-0.5 block text-sm leading-6 text-text-muted">{APP_DESCRIPTION[app.id]}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
