"use client"

import { useState } from "react"
import { AppLink as Link } from "@/app/components/ui/AppLink"
import { Button, LinkButton } from "@/app/components/ui/Button"
import { Drawer } from "@/app/components/ui/Drawer"
import { EmptyState } from "@/app/components/ui/EmptyState"
import { useDismissableOpen } from "@/app/components/ui/use-dismissable-open"
import { ChevronDown, ScrollTextIcon } from "lucide-react"
import { AlbumForm } from "@/app/verso/bilder/album-form"
import { PhotoUploadForm } from "@/app/verso/bilder/photo-upload-form"
import { HistoryTimeline } from "@/app/verso/historia/timeline"
import { PhotoDetail } from "@/app/verso/historia/photo-detail"
import { EventDetail, NewEventForm } from "@/app/verso/historia/event-detail"
import { DocumentDetail } from "@/app/verso/historia/document-detail"
import { DocumentUploadForm } from "@/app/verso/historia/document-upload-form"
import { OnThisDay } from "@/app/verso/historia/on-this-day"
import { PageHeader } from "@/app/verso/ui/PageHeader"
import type {
  Album,
  HistoryEvent,
  HouseDocument,
  OnThisDay as OnThisDayData,
  Person,
  Photo,
  PhotoTag,
} from "@/app/lib/dal"

function AlbumChip({ href, selected, children }: { href: string; selected: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1.5 text-xs no-underline duration-200 ${
        selected
          ? "border-accent bg-accent-wash text-accent"
          : "border-border text-text-muted hover:bg-accent-wash hover:text-accent"
      }`}
    >
      {children}
    </Link>
  )
}

export default function HistoryView({
  photos,
  events,
  albums,
  historyAlbums,
  tags,
  people,
  onThisDay,
  documents,
  activeAlbum,
}: {
  documents: HouseDocument[]
  onThisDay: OnThisDayData | null
  photos: Photo[]
  events: HistoryEvent[]
  /** All albums, so saving a photo never drops its membership in non-history albums. */
  albums: Album[]
  historyAlbums: Album[]
  tags: PhotoTag[]
  people: Person[]
  activeAlbum?: string
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null)
  const selectedDoc = documents.find((doc) => doc.id === selectedDocId)
  const selected = photos.find((photo) => photo.id === selectedId)
  const selectedEvent = events.find((event) => event.id === selectedEventId)
  const active = historyAlbums.find((album) => album.id === activeAlbum)
  const defaultAlbums = active ? [active.id] : historyAlbums.length === 1 ? [historyAlbums[0].id] : []
  const isEmpty = photos.length === 0 && events.length === 0 && documents.length === 0
  const uploadMenu = useDismissableOpen<HTMLDivElement>()
  const [uploadDrawer, setUploadDrawer] = useState<"file" | "photo" | "newAlbum" | "editAlbum" | null>(null)
  const closeUploadDrawer = (open: boolean) => {
    if (!open) setUploadDrawer(null)
  }

  return (
    <div className="container flex min-w-0 flex-1 flex-col gap-4 py-5 sm:py-8">
      <PageHeader
        title="Historia"
        actions={
          <>
          <LinkButton href="/historia/personer" variant="secondary" size="sm" className="no-underline">
            Personer ({people.length})
          </LinkButton>
          <LinkButton href="/historia/karta" variant="secondary" size="sm" className="no-underline">
            Karta
          </LinkButton>
          <div ref={uploadMenu.ref} className="relative">
            <Button type="button" variant="secondary" size="sm" onClick={() => uploadMenu.setOpen((open) => !open)}>
              Filer och album
              <ChevronDown size={14} className={`transition-transform ${uploadMenu.open ? "rotate-180" : ""}`} />
            </Button>
            {uploadMenu.open && (
              <div className="absolute right-0 top-full z-10 mt-1 min-w-48 overflow-hidden rounded-md border border-border bg-surface py-1 shadow-sm">
                {[
                  { id: "file" as const, label: "Ladda upp fil", show: true },
                  { id: "photo" as const, label: "Ladda upp bild", show: historyAlbums.length > 0 },
                  { id: "newAlbum" as const, label: "Nytt historiealbum", show: true },
                  { id: "editAlbum" as const, label: "Redigera album", show: Boolean(active) },
                ]
                  .filter((item) => item.show)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        uploadMenu.setOpen(false)
                        setUploadDrawer(item.id)
                      }}
                      className="block w-full truncate px-2.5 py-1.5 text-left text-sm text-text hover:bg-accent-wash hover:text-accent"
                    >
                      {item.label}
                    </button>
                  ))}
              </div>
            )}
          </div>
          <Drawer trigger="Ny händelse" triggerSize="sm" title="Ny händelse" panelClassName="max-w-2xl!">
            <NewEventForm people={people} photos={photos} />
          </Drawer>
          </>
        }
      />

      {historyAlbums.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <AlbumChip href="/historia" selected={!active}>
            Alla
          </AlbumChip>
          {historyAlbums.map((album) => (
            <AlbumChip
              key={album.id}
              href={`/historia?album=${encodeURIComponent(album.id)}`}
              selected={active?.id === album.id}
            >
              {album.name} ({album.photo_count})
            </AlbumChip>
          ))}
        </div>
      )}

      <OnThisDay data={onThisDay} onOpenEvent={setSelectedEventId} onOpenPhoto={setSelectedId} />

      {isEmpty ? (
        <EmptyState icon={<ScrollTextIcon size={28} />}>
          {historyAlbums.length === 0
            ? "Lägg till en händelse, eller skapa ett historiealbum för att lägga upp dokument."
            : "Inget här ännu. Lägg till en händelse eller ladda upp den första filen."}
        </EmptyState>
      ) : (
        <HistoryTimeline
          photos={photos}
          events={events}
          people={people}
          allPhotos={photos}
          onOpenPhoto={setSelectedId}
          onOpenEvent={setSelectedEventId}
          documents={documents}
          onOpenDocument={setSelectedDocId}
        />
      )}

      <Drawer title="Ladda upp fil" open={uploadDrawer === "file"} onOpenChange={closeUploadDrawer}>
        <DocumentUploadForm onUploaded={(ids) => setSelectedDocId(ids[0] ?? null)} />
      </Drawer>
      <Drawer title="Ladda upp bild" open={uploadDrawer === "photo"} onOpenChange={closeUploadDrawer}>
        <PhotoUploadForm
          albums={albums}
          tags={tags}
          defaultAlbums={defaultAlbums}
          requireAlbum
          minimal
          // Open the first new document so its history can be filled in right away.
          onUploaded={(ids) => setSelectedId(ids[0] ?? null)}
        />
      </Drawer>
      <Drawer title="Nytt historiealbum" open={uploadDrawer === "newAlbum"} onOpenChange={closeUploadDrawer}>
        <AlbumForm defaultKind="history" />
      </Drawer>
      {active && (
        <Drawer title="Redigera album" open={uploadDrawer === "editAlbum"} onOpenChange={closeUploadDrawer}>
          <AlbumForm album={active} />
        </Drawer>
      )}

      <Drawer
        title={selected?.title || "Dokument"}
        panelClassName="max-w-5xl!"
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
      >
        {selected && <PhotoDetail key={selected.id} photo={selected} albums={albums} people={people} />}
      </Drawer>

      <Drawer
        title={selectedDoc?.title || "Dokument"}
        panelClassName="max-w-5xl!"
        open={Boolean(selectedDoc)}
        onOpenChange={(open) => {
          if (!open) setSelectedDocId(null)
        }}
      >
        {selectedDoc && <DocumentDetail key={selectedDoc.id} doc={selectedDoc} people={people} tags={tags} />}
      </Drawer>

      <Drawer
        title={selectedEvent?.title || "Händelse"}
        panelClassName="max-w-2xl!"
        open={Boolean(selectedEvent)}
        onOpenChange={(open) => {
          if (!open) setSelectedEventId(null)
        }}
      >
        {selectedEvent && (
          <EventDetail key={selectedEvent.id} event={selectedEvent} people={people} photos={photos} />
        )}
      </Drawer>
    </div>
  )
}
