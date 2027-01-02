import type { Metadata } from "next"
import { getTempusSpeciesCategoryByTaxonId, getTempusSpeciesPageByCategory } from "@/app/lib/dal/tempus/species"
import Link from "next/link"
import { notFound } from "next/navigation"
import CompareButton from "./[id]/CompareButton"
import FollowButton from "./[id]/FollowButton"
import TaxonSearch from "./taxon-search"
import ImportSpeciesChecklistForm from "../import-species-checklist-form"
import AddSpeciesPanel from "../add-species-panel"
import RebuildPhenogramsButton from "../rebuild-phenograms-button"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { getCurrentUser } from "@/app/lib/dal/auth"
import { JsonLd, breadcrumbList, pageMetadata, webPage } from "@/app/components/ui/JsonLd"

export async function generateMetadata({ params }: { params: Promise<{ label: string }> }): Promise<Metadata> {
  const { label } = await params
  const category = parseInt(label) ? await getTempusSpeciesCategoryByTaxonId(label) : null
  if (!category) notFound()
  const title = `${category.label} i Sverige – arter och säsonger | Tempus`
  const description =
    category.species_count === 1
      ? `Arten i kategorin ${category.label}, med svenskt och vetenskapligt namn, när den är aktiv och var den lever.`
      : `Alla ${category.species_count} arter i kategorin ${category.label}, med svenskt och vetenskapligt namn, när de är aktiva och var de lever.`
  return {
    title,
    description,
    // Sökning och sidnummer ligger i adressen men är samma kategorisida.
    ...pageMetadata({ path: `/taxa/${label}`, app: "tempus", title, description }),
  }
}

const Page = async ({ params, searchParams }: {
  params: Promise<{
    label: string,
  }>,
  searchParams: Promise<{
    [key: string]: string | string[] | undefined
  }>
}) => {
  const { label } = await params
  const { s, p } = await searchParams

  if (!parseInt(label)) notFound()
  const search = typeof s === "string" && s.trim() ? s.trim() : undefined
  const page = typeof p === "string" && parseInt(p) > 0 ? parseInt(p) : 1

  const [category, user] = await Promise.all([getTempusSpeciesCategoryByTaxonId(label), getCurrentUser()])
  // Utloggad visas bara listan: inga följningar, importer eller ändringar.
  const isGuest = !user
  const { results: species, count, next, previous, pageSize = 25 } = await getTempusSpeciesPageByCategory(label, {
    search,
    page,
  })

  if (!category) notFound()

  const totalPages = Math.max(1, Math.ceil(count / pageSize))

  const hrefFor = (targetPage: number) => {
    const query = new URLSearchParams()
    if (search) query.set("s", search)
    if (targetPage > 1) query.set("p", String(targetPage))
    const qs = query.toString()
    return qs ? `?${qs}` : "?"
  }

  return (
    <div className="container py-5 mx-auto flex flex-col gap-5">
      <JsonLd
        data={webPage({
          type: "CollectionPage",
          app: "tempus",
          path: `/taxa/${label}`,
          name: category.label,
          description: `Alla arter i kategorin ${category.label} i Tempus, med svenskt och vetenskapligt namn.`,
          about: { "@type": "Taxon", name: category.label, identifier: `Dyntaxa ${category.taxon_id}` },
          breadcrumb: breadcrumbList("tempus", [
            { name: "Taxonomier", path: "/taxa" },
            { name: category.label, path: `/taxa/${label}` },
          ]),
        })}
      />
      <div className="flex flex-wrap items-baseline justify-between gap-3 md:mt-5">
        <h1 className="font-display text-3xl font-semibold tracking-tight">{category?.label}</h1>
        <div className="flex flex-wrap items-baseline gap-4">
          {!isGuest && <RebuildPhenogramsButton categoryId={category.id} categoryLabel={category.label} />}
          <a
            href={`https://artfakta.se/taxa/${category.taxon_id}/information`}
            target="_blank"
            rel="noreferrer"
            className="font-display text-sm italic text-accent underline decoration-accent/40 underline-offset-4 hover:text-accent-hover"
          >
            Visa artfakta
          </a>
        </div>
      </div>

      <TaxonSearch />

      {!isGuest && (
        <ImportSpeciesChecklistForm
          categoryId={category.id}
          categoryLabel={category.label}
        />
      )}

      <dl className="flex-col ">
        {species.length === 0 && (
          <p className="py-4 text-sm text-text-muted">
            {search ? `Inga arter matchar "${search}".` : "Inga arter."}
          </p>
        )}
        {species.map((sp) => (
          <div key={sp.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-field-border py-2 max-sm:gap-2">
            <Link href={`/taxa/${label}/${sp.dyntaxa_taxon_id}`} className="min-w-0">
              <div className="grid min-w-0 grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-4 max-sm:grid-cols-[minmax(0,1fr)] max-sm:gap-0 max-sm:break-words">
                <span className="font-display text-md capitalize">
                  {sp.swedish_name}
                </span>
                <span className="min-w-0 font-mono text-sm italic text-text-muted max-sm:text-xs sm:truncate">
                  {sp.scientific_name}
                </span>
              </div>
            </Link>
            {!isGuest && (
              <>
                <FollowButton props={{ variant: "primary", size: 'sm' }} taxa={String(sp.dyntaxa_taxon_id)} initial={sp.is_followed} initialNotify={sp.is_notify ?? false} />
                <CompareButton id={String(sp.dyntaxa_taxon_id)} name={sp.swedish_name} scientificName={sp.scientific_name} className="!h-[41px] !px-3 !text-sm max-sm:!px-2 max-sm:!text-xs" />
              </>
            )}
          </div>
        ))}
      </dl>

      {search && !isGuest && (
        <AddSpeciesPanel
          key={search}
          categoryId={category.id}
          categoryLabel={category.label}
          underTaxonId={category.taxon_id}
          query={search}
          existingDyntaxaIds={species.map((sp) => sp.dyntaxa_taxon_id)}
        />
      )}

      {(next || previous) && (
        <nav data-pager="" className="flex items-center justify-between" aria-label="Sidnavigering">
          {previous ? (
            <Link
              data-page-step="previous"
              href={hrefFor(page - 1)}
              className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
            >
              <ChevronLeft size={16} />
              Föregående
            </Link>
          ) : (
            <span />
          )}
          <span className="font-mono text-xs uppercase text-text-faint">
            Sida {page} av {totalPages}
          </span>
          {next ? (
            <Link
              data-page-step="next"
              href={hrefFor(page + 1)}
              className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
            >
              Nästa
              <ChevronRight size={16} />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  )
}

export default Page
