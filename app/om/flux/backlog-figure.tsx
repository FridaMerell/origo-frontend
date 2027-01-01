/**
 * Backloggen som Flux lägger ur modellen för ett exempelprojekt, som Modell visar
 * sina avsnitt: en milstolpe per rad med den uppgift som skapas under den och vad i
 * modellen som ger den. Texterna är generatorns egna.
 */

// Exempelprojektets modell.
const MODEL = { entities: 6, resources: 11, projections: 2, screens: 8, identity: "Fåvitsko", integrations: 2 }

const PLAN: { milestone: string; task: string; detail: string; source: string }[] = [
	{
		milestone: "Datamodell",
		task: "Implementera datamodellen",
		detail: `Implementera ${MODEL.entities} entities, deras fält, relationer och migrationer.`,
		source: `${MODEL.entities} entiteter`,
	},
	{
		milestone: "API",
		task: "Implementera API-kontrakten",
		detail: `Implementera ${MODEL.resources} resurser och ${MODEL.projections} API-projektioner.`,
		source: `${MODEL.resources} resurser`,
	},
	{
		milestone: "Behörigheter",
		task: "Implementera appens roller",
		detail: "Implementera den definierade behörighetsmatrisen och scopereglerna.",
		source: "3 roller",
	},
	{
		milestone: "Gränssnitt",
		task: "Implementera gränssnittet",
		detail: `Implementera ${MODEL.screens} skärmar enligt identiteten ${MODEL.identity}.`,
		source: `${MODEL.screens} skärmar`,
	},
	{
		milestone: "Integrationer",
		task: "Implementera integrationerna",
		detail: `Konfigurera och verifiera ${MODEL.integrations} integrationer, inklusive synk där den är aktiverad.`,
		source: `${MODEL.integrations} integrationer`,
	},
	{
		milestone: "Kvalitet",
		task: "Verifiera designkontrakten",
		detail: "Verifiera datamodell, API-kontrakt, behörigheter och integrationsflöden mot Flux-designen.",
		source: "entiteter eller API",
	},
]

export default function BacklogFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div data-theme='flux' data-mode='light' className='rounded-2xl border border-border bg-bg p-3 font-body text-text sm:p-5'>
				<section className='overflow-hidden rounded-card border border-border bg-surface shadow-card'>
					<div className='flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 py-3.5 sm:px-5'>
						<h4 className='text-base font-semibold text-text'>Backlogg ur modellen</h4>
						<span className='text-sm text-text-faint'>6 milstolpar, 6 uppgifter</span>
					</div>
					<ol className='divide-y divide-border px-4 py-1 text-sm sm:px-5'>
						{PLAN.map(row => (
							<li key={row.milestone} title={row.detail} className='flex items-baseline gap-3 py-2.5'>
								<span className='w-24 shrink-0 font-semibold text-text'>{row.milestone}</span>
								<span className='min-w-0 flex-1 truncate text-text-muted'>{row.task}</span>
								<span className='shrink-0 text-xs text-text-faint'>{row.source}</span>
							</li>
						))}
					</ol>
					<p className='border-t border-border bg-surface-2 px-4 py-2.5 text-sm text-text-muted sm:px-5'>
						Körs igen: 0 nya uppgifter, alla finns redan.
					</p>
				</section>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Ett exempelprojekt. En milstolpe läggs bara till om modellen har något för den.
			</figcaption>
		</figure>
	)
}
