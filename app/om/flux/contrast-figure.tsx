import { contrastReport, type ContrastRow } from "@/app/flux/identity/identity-utils"
import type { IdentityColor, IdentityColorRole } from "@/app/lib/dal"

/**
 * Flux egna färger granskade som Flux granskar en identitet: samma contrastReport,
 * med rollerna satta till Flux ljusa och mörka tema.
 */

const ROLES: { role: IdentityColorRole; light: string; dark: string }[] = [
	{ role: "text", light: "#29233a", dark: "#ece9f5" },
	{ role: "muted", light: "#625a6b", dark: "#c0bed2" },
	{ role: "background", light: "#f7f1e8", dark: "#1b1b2f" },
	{ role: "surface", light: "#fffcf7", dark: "#2a2a45" },
	{ role: "primary", light: "#d85b32", dark: "#ff6b5b" },
]

const COLORS: IdentityColor[] = ROLES.map(({ role, light, dark }) => ({ name: role, role, light, dark }))

const ROLE_LABEL: Record<string, string> = {
	text: "Text",
	muted: "Dämpad text",
	background: "bakgrund",
	surface: "yta",
	primary: "Primärfärg",
}

const MODES = [
	{ mode: "light", label: "Ljust" },
	{ mode: "dark", label: "Mörkt" },
] as const

// Högsta nivån paret klarar: AAA-raden räknas med AAA-kraven, AA-raden med AA-kraven.
const aaa = contrastReport(COLORS, "AAA", "both")
const aa = contrastReport(COLORS, "AA", "both")
const key = (row: ContrastRow) => `${row.mode} ${row.foreground} ${row.background}`
const levelOf = (row: ContrastRow) =>
	aaa.find(other => key(other) === key(row))?.passed ? "AAA" : row.passed ? "AA" : "Underkänd"

const pairs = aa.filter(row => row.mode === "light")
const valueOf = (role: string, mode: "light" | "dark") => {
	const color = ROLES.find(item => item.role === role)!
	return mode === "dark" ? color.dark : color.light
}

export default function ContrastFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div data-theme='flux' data-mode='light' className='rounded-2xl border border-border bg-bg p-3 font-body text-text'>
				<div className='overflow-x-auto rounded-lg border border-border bg-surface'>
					<table className='w-full text-sm'>
						<thead>
							<tr className='border-b border-border text-left text-xs uppercase tracking-wide text-text-faint'>
								<th className='px-3 py-2 font-semibold'>Par</th>
								{MODES.map(({ label }) => (
									<th key={label} className='px-3 py-2 font-semibold'>
										{label}
									</th>
								))}
							</tr>
						</thead>
						<tbody className='divide-y divide-border'>
							{pairs.map(pair => (
								<tr key={key(pair)}>
									<td className='px-3 py-1.5 text-text'>
										{ROLE_LABEL[pair.foreground]} på {ROLE_LABEL[pair.background]}
									</td>
									{MODES.map(({ mode }) => {
										const row = aa.find(other => key(other) === key({ ...pair, mode }))!
										const level = levelOf(row)
										return (
											<td key={mode} className='px-3 py-1.5'>
												<div className='flex items-center gap-2'>
													<span
														aria-hidden
														className='grid h-6 w-7 shrink-0 place-items-center rounded border border-border text-xs font-semibold'
														style={{
															backgroundColor: valueOf(pair.background, mode),
															color: valueOf(pair.foreground, mode),
														}}>
														Aa
													</span>
													<span className='tabular-nums text-text-muted'>{row.ratio.toLocaleString("sv-SE")}:1</span>
													<span className={`font-medium ${level === "Underkänd" ? "text-danger" : "text-text"}`}>
														{level}
													</span>
												</div>
											</td>
										)
									})}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Flux egna färger, granskade som en identitet i Flux.
			</figcaption>
		</figure>
	)
}
