/**
 * Kodgeneratorns sex mål och filerna vart och ett skriver, för ett exempelprojekt
 * med appen faltbok, entiteten Observation och en integration mot Artportalen.
 * Filnamnen är generatorernas egna, utan mappar och i urval.
 */

const TARGETS: { label: string; files: string[] }[] = [
	{ label: "Django", files: ["models.py", "serializers.py", "views.py"] },
	{ label: "TypeScript", files: ["types.ts", "api.ts", "routes.ts"] },
	{ label: "C#", files: ["Observation.cs", "AppDbContext.cs"] },
	{ label: "Skeleton", files: ["manage.py", "settings.py", "README.md"] },
	{ label: "Integration", files: ["artportalen.py", "artportalen_sync.py"] },
	{ label: "Design tokens", files: ["colors.css", "tailwind.theme.ts", "tokens.ts"] },
]

export default function TargetsFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div data-theme='flux' data-mode='light' className='rounded-2xl border border-border bg-bg p-3 font-body text-text'>
				<section className='overflow-hidden rounded-card border border-border bg-surface shadow-card'>
					<dl className='divide-y divide-border px-4 py-0.5 text-sm'>
						{TARGETS.map(target => (
							<div key={target.label} className='flex items-baseline gap-4 py-1.5'>
								<dt className='w-28 shrink-0 font-medium text-text'>{target.label}</dt>
								<dd className='flex min-w-0 flex-wrap gap-x-4 gap-y-0.5 font-mono text-xs leading-5 text-text-muted'>
									{target.files.map(file => (
										<span key={file}>{file}</span>
									))}
								</dd>
							</div>
						))}
					</dl>
				</section>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Några av filerna varje mål skriver för ett exempelprojekt.
			</figcaption>
		</figure>
	)
}
