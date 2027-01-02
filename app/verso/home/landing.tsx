import { ArrowUpRight, LayoutGridIcon, ListChecks } from "lucide-react"
import { Button, LinkButton } from "@/app/components/ui/Button"
import { Card } from "@/app/components/ui/Card"
import { APP_DESCRIPTION } from "@/app/lib/app-descriptions"
import { siteAppUrl } from "@/app/lib/config"
import { TENANTS, type TenantId } from "@/app/lib/tenant"
import type { Booking, Facility, VersoUpdate } from "@/app/lib/dal"
import { VersoDataProvider } from "@/app/verso/_state/verso-context"
import { NextVisitWidget } from "@/app/verso/home/next-visit-widget"
import { RecentExpensesWidget } from "@/app/verso/home/recent-expenses-widget"
import { UpdatesWidget } from "@/app/verso/home/updates-widget"
import { LogoMark } from "@/app/verso/ui/LogoMark"

/** The parts of Verso, named and ordered as in its sidebar and described with each page's own metadata. */
const PARTS: { name: string; body: string }[] = [
  { name: "Kalender", body: "Bokningar och besök, för hus med kalendermodulen." },
  { name: "Planering", body: "Planera husets projekt och uppgifter." },
  { name: "Uppvärmning", body: "Loggar och eldning i öppen spis, för hus med uppvärmningsmodulen." },
  { name: "Ritningar", body: "Husets ritningar sida för sida, att visa eller skriva ut." },
  { name: "Bilder", body: "Husets bilder, ordnade i album och med taggar." },
  { name: "Historia", body: "Dokument, händelser och bilder från husets historia." },
  { name: "Personer", body: "Personerna i husets historia och hur de hänger ihop." },
  { name: "Historisk karta", body: "Historiska orter, kartblad och lämningar runt huset." },
  { name: "Ekonomi", body: "Registrera och följ husets utgifter." },
  { name: "Uppdateringar", body: "De senaste uppdateringarna om huset." },
]

/** The other Origo apps, linked with their names and the descriptions from Origo's start page. */
const OTHER_APPS = (Object.keys(TENANTS) as TenantId[])
  .filter((id) => id !== "verso")
  .map((id) => ({ id, name: TENANTS[id].name }))

/* An example house for the preview. Nothing here is read from or sent to the API. */
const STAMP = "2027-01-01T00:00:00Z"
const HOUSE: Facility = {
  id: "exempel",
  name: "Sommarhuset",
  address: "",
  members: [],
  lat: 0,
  lng: 0,
  created_at: STAMP,
  updated_at: STAMP,
  modules: ["bookings"],
}
const BOOKINGS: Booking[] = [
  { id: "1", house: HOUSE.id, visitor: "Karin", start_date: "2027-07-03", end_date: "2027-07-10", created_at: STAMP, updated_at: STAMP },
  { id: "2", house: HOUSE.id, visitor: "Anna och Leo", start_date: "2027-07-24", end_date: "2027-08-01", created_at: STAMP, updated_at: STAMP },
]
const UPDATES: VersoUpdate[] = [
  { id: "1", house: HOUSE.id, venture: null, task: null, author: null, files: [], title: "Bryggan är lagad", content: "Två nya brädor längst ut.", created_at: STAMP, updated_at: STAMP },
  { id: "2", house: HOUSE.id, venture: null, task: null, author: null, files: [], title: "Sotaren kommer i maj", content: "Nyckeln ligger i boden.", created_at: STAMP, updated_at: STAMP },
]

/**
 * Verso's start page for an example house: its header as the real start page draws it, and its
 * own widgets. Inert: it is there to be looked at.
 */
function Preview() {
  return (
    <div inert aria-hidden className="min-w-0 select-none rounded-card border border-border bg-bg p-4 shadow-lg sm:p-6">
      <VersoDataProvider
        facilities={[HOUSE]}
        selectedFacility={HOUSE}
        yearlyExpenses={9450}
        bookings={BOOKINGS}
        ventures={[]}
        ventureTasks={[]}
        expenses={[]}
        updates={UPDATES}
      >
        <header className="flex min-w-0 flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between sm:pb-5">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-text sm:text-4xl">{HOUSE.name}</h2>
            <p className="mt-1 text-sm text-text-muted">Nästa vistelse börjar 3 juli</p>
          </div>
          <Button variant="secondary" size="sm" className="justify-center">Lägg till uppdatering</Button>
        </header>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12 sm:auto-rows-[13rem]">
          <NextVisitWidget className="sm:col-span-12" />
          <RecentExpensesWidget className="sm:col-span-5" />
          <UpdatesWidget className="sm:col-span-7" />
        </div>
      </VersoDataProvider>
    </div>
  )
}

/** Verso's landing page for a visitor without a session. It stands on its own, without the shell. */
export default function VersoLanding() {
  return (
    <div className="flex flex-1 flex-col">
      <section className="container grid items-center gap-12 py-12 sm:py-16 lg:min-h-[85svh] lg:grid-cols-12 lg:gap-16">
        <div className="flex flex-col items-center text-center lg:col-span-5">
          <LogoMark />
          <p className="mt-8 max-w-sm text-lg leading-8 text-text">
            Besökskalender, planering, ekonomi och viktiga dokument för hus och sommarstugor, och underlag för husets historia.
          </p>
          <LinkButton href="/login" className="mt-8 px-10 no-underline">Logga in</LinkButton>
        </div>
        <div className="min-w-0 lg:col-span-7">
          <Preview />
        </div>
      </section>

      <section className="container grid items-start gap-5 pb-16 sm:gap-6 sm:pb-20 lg:grid-cols-12">
        {/* Both lists are drawn as Verso's own widget cards: a header row, then divided rows. */}
        <Card className="!p-0 overflow-hidden lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-border px-4.5 py-3.5 text-sm font-medium text-text-muted">
            <ListChecks size={16} /> I Verso
          </div>
          <dl className="grid sm:grid-cols-2">
            {PARTS.map((part) => (
              <div key={part.name} className="border-b border-border px-4.5 py-3 last:border-b-0 sm:odd:border-r sm:[&:nth-last-child(2)]:border-b-0">
                <dt className="font-display text-lg font-semibold text-text">{part.name}</dt>
                <dd className="mt-0.5 text-sm text-text-muted">{part.body}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="!p-0 h-fit overflow-hidden lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-border px-4.5 py-3.5 text-sm font-medium text-text-muted">
            <LayoutGridIcon size={16} /> Fler appar i Origo
          </div>
          <ul className="divide-y divide-border">
            {OTHER_APPS.map((app) => (
              <li key={app.id}>
                <a
                  href={siteAppUrl(app.id)}
                  className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4.5 py-3 no-underline transition-colors hover:bg-surface-2"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-text">{app.name}</span>
                    <span className="mt-1 block text-sm text-text-muted">{APP_DESCRIPTION[app.id]}</span>
                  </span>
                  <ArrowUpRight size={17} className="text-accent transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </div>
  )
}
