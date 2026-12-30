"use client"

import { AppLink as Link } from "@/app/components/ui/AppLink"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { BellIcon, CalendarIcon, ChevronDownIcon, ImageIcon, ListTodoIcon, MapIcon, ReceiptIcon, RulerIcon, ScrollTextIcon, SettingsIcon, ThermometerIcon } from "lucide-react"
import { useDismissableOpen } from "@/app/components/ui/use-dismissable-open"
import { Drawer } from "@/app/components/ui/Drawer"
import { HouseForm } from "@/app/verso/installningar/house-form"
import { useFacilities } from "@/app/verso/_state/verso-context"
import { ORIGO_VERSION } from "@/app/lib/config"
import { APP_LINKS } from "@/app/lib/tenant-links"
import { useAppHrefs } from "@/app/components/ui/use-app-hrefs"
import Logo from "@/app/verso/ui/Logo"
import { Profile } from "@/app/components/ui/Profile"
import { Button } from "@/app/components/ui/Button"

/** Items with a `module` are shown only for houses with that entry in `House.modules`. */
const NAV_ITEMS: { label: string; href: string; icon: typeof CalendarIcon; module?: string }[] = [
  { label: "Kalender", href: "/besok", icon: CalendarIcon, module: "bookings" },
  { label: "Planering", href: "/planera", icon: ListTodoIcon },
  { label: "Uppvärmning", href: "/uppvarmning", icon: ThermometerIcon, module: "residential_heating" },
  { label: "Ritningar", href: "/ritningar", icon: RulerIcon },
  { label: "Bilder", href: "/bilder", icon: ImageIcon },
  { label: "Historia", href: "/historia", icon: ScrollTextIcon },
  { label: "Historisk karta", href: "/historia/karta", icon: MapIcon },
  { label: "Ekonomi", href: "/ekonomi", icon: ReceiptIcon },
  { label: "Uppdateringar", href: "/updates", icon: BellIcon },
  { label: "Inställningar", href: "/installningar", icon: SettingsIcon },
]

function ModeToggle({
  mode,
  onToggle,
}: {
  mode: "light" | "dark" | null
  onToggle: () => void
}) {
  const dark = mode === "dark"
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Toggle dark mode"
      onClick={onToggle}
      className="flex items-center gap-2.5 px-2.5 py-2 text-sm text-text-muted"
    >
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${dark ? "bg-accent" : "bg-border"}`}
      >
        <span
          className={`inline-block size-3.5 rounded-full bg-surface transition-transform ${dark ? "translate-x-[18px]" : "translate-x-[3px]"}`}
        />
      </span>
      {dark ? "Dark mode" : "Light mode"}
    </button>
  )
}

export type SidebarProps = {
  mode: "light" | "dark" | null
  onToggleMode: () => void
}

/** Drawer with an empty house form; the created house becomes the selected one. */
const NewHouseDrawer = ({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: () => void
}) => (
  <Drawer title="Nytt hus" open={open} onOpenChange={onOpenChange}>
    <HouseForm
      onSaved={() => {
        onOpenChange(false)
        onCreated?.()
      }}
    />
  </Drawer>
)

const FacilitySelector = ({ onNavigate }: { onNavigate?: () => void }) => {
  const { facilities, selectedFacility, selectFacility } = useFacilities()
  const { open, setOpen, ref } = useDismissableOpen<HTMLDivElement>()
  const [creating, setCreating] = useState(false)

  return (
    <div ref={ref} className="relative mt-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex border-accent-hover border-b w-full items-center justify-between gap-1.5  px-1 py-1 text-left text-sm text-text-muted hover:text-text"
      >
        <span className="truncate">{selectedFacility?.name}</span>
        <ChevronDownIcon
          size={13}
          className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-10 mt-1 overflow-hidden rounded-md border border-border bg-surface py-1 shadow-sm">
          {facilities.map((facility) => (
            <button
              key={facility.id}
              type="button"
              onClick={() => {
                setOpen(false)
                if (facility.id !== selectedFacility?.id) selectFacility(String(facility.id))
              }}
              className={`block w-full truncate px-2.5 py-1.5 text-left text-sm text-text hover:bg-accent-wash hover:text-accent`}
            >
              {facility.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              setCreating(true)
            }}
            className="mt-1 block w-full truncate border-t border-border px-2.5 pb-1.5 pt-2 text-left text-sm text-text-muted hover:bg-accent-wash hover:text-accent"
          >
            Nytt hus
          </button>
        </div>
      )}
      <NewHouseDrawer open={creating} onOpenChange={setCreating} onCreated={onNavigate} />
    </div>
  )
}

/** Shown when the user belongs to no house yet, so the first one can be created. */
const NoFacilities = ({ onNavigate }: { onNavigate?: () => void }) => {
  const [creating, setCreating] = useState(false)

  return (
    <div className="flex flex-col items-start gap-2">
      <p className="m-0 font-semibold">Inga fastigheter tillgängliga</p>
      <Button type="button" variant="paper-bordered" size="sm" onClick={() => setCreating(true)}>
        Nytt hus
      </Button>
      <NewHouseDrawer open={creating} onOpenChange={setCreating} onCreated={onNavigate} />
    </div>
  )
}
export function SidebarContent({
  mode,
  onToggleMode,
  onNavigate,
}: SidebarProps & { onNavigate?: () => void }) {
  const pathname = usePathname()
  const { facilities, selectedFacility } = useFacilities()
  const appHrefs = useAppHrefs()
  const navItems = NAV_ITEMS.filter((item) => !item.module || selectedFacility?.modules?.includes(item.module))

  return (
    <div className="flex h-full flex-col gap-0.5 font-body text-text">
      <div className="px-2.5 pb-6 pt-3 ">
        <Link href="/" className="font-display text-2xl font-semibold text-accent flex items-center ">
          <Logo height={75} />
          <div className="flex flex-col ml-1 gap-0">
            <span className="leading-5">Verso</span>
            <span className="font-body text-xs ml-1.5">ORIGO {ORIGO_VERSION}</span>
          </div>
        </Link>

        <div className="mt-2 text-sm text-text-muted">
          {
            facilities.length === 0 ? (
              <NoFacilities onNavigate={onNavigate} />
            ) : (
              <FacilitySelector onNavigate={onNavigate} />
            )
          }
        </div>
      </div>
      {navItems.map((item) => {
        const active = pathname === item.href
        return (
          <Link
            key={item.label}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-2.5 rounded px-2.5 py-2 text-sm no-underline duration-200  ${active ? " bg-accent-wash text-accent hover:bg-accent-wash" : " hover:bg-accent-wash hover:text-accent"}`}

          >
            <item.icon size={16} className="shrink-0" />
            {item.label}
          </Link>
        )
      })}
      <div className="mt-auto  pt-4">
        <div className="mb-2 flex flex-wrap gap-x-2.5 gap-y-1 border-t border-border px-2.5 pt-2 text-xs text-text-muted">
          {APP_LINKS.filter((app) => app.id !== "verso").map((app) => (
            <a
              key={app.id}
              href={appHrefs[app.id] ?? "#"}
              className="no-underline hover:text-accent hover:underline"
            >
              {app.name}
            </a>
          ))}
        </div>
        <ModeToggle mode={mode} onToggle={onToggleMode} />
        <Profile />
      </div>
    </div>
  )
}

const Sidebar = ({ mode, onToggleMode }: SidebarProps) => {
  return (
    <nav className="sticky top-0 hidden h-screen w-55 shrink-0 border-r border-border bg-surface p-3 md:flex">
      <SidebarContent mode={mode} onToggleMode={onToggleMode} />
    </nav>
  )
}

export default Sidebar
