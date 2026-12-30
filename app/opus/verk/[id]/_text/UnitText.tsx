"use client"
import { ReadingUnit } from "@/app/lib/dal/opus"
import React, { useState } from "react"
import { MoreHorizontalIcon } from "lucide-react"
import {
	combineUnits,
	deleteUnit,
	splitUnit,
	updateUnitContent,
	type UnitEditResult,
} from "../../../_actions/alignment-actions"
import { deleteAnnotation } from "../../../_actions/annotation-actions"
import { useConfirmDialog } from "@/app/components/ui/useConfirmDialog"
import { Button } from "@/app/components/ui/Button"
import { TextAreaField } from "../../../forms/Fields/Fields"
import Menu from "../_ui/Menu"
import SplitPicker from "./SplitPicker"
import UnitAnnotations from "./UnitAnnotations"
import { useUnitContent } from "./useUnitContent"

/**
 * Ett stycke text där man kan markera ord/fraser och skapa annotationer, och redigera,
 * dela eller ta bort själva stycket. `onChanged` laddar om rutnätet efter en ändring.
 */
export default function UnitText({
	unit,
	label,
	language,
	heading,
	onChanged,
}: {
	unit: ReadingUnit
	/** Utgåvans språk; nya ord som skapas från texten får det språket. */
	language: string
	/** Styckets nummer/etikett, visas dämpat ovanför texten. */
	label: string | number
	/** Visas i rubrikraden i stället för `label` (t.ex. utgåvans namn i mobilvyn); `null` visar ingenting. */
	heading?: React.ReactNode
	onChanged: () => void
}) {
	const [editing, setEditing] = useState(false)
	const [draft, setDraft] = useState(unit.content)
	const [unitBusy, setUnitBusy] = useState(false)
	const [unitError, setUnitError] = useState<string | null>(null)
	const { requestConfirm, dialog } = useConfirmDialog()
	const [showAnnotations, setShowAnnotations] = useState(false)
	const [splitMode, setSplitMode] = useState(false)
	const { contentRef, onMouseUp, content, panel, editAnnotation } = useUnitContent<HTMLDivElement>(unit, language, onChanged)

	async function runUnitEdit(action: () => Promise<UnitEditResult | void>, after?: () => void) {
		if (unitBusy) return
		setUnitBusy(true)
		setUnitError(null)
		try {
			// Redigeringarna returnerar serverns förklaring (t.ex. att stycket har annotationer),
			// eftersom ett kastat fel tappar sitt meddelande i produktion.
			const result = await action()
			if (result?.error) {
				setUnitError(result.error)
				return
			}
			after?.()
			onChanged()
		} catch {
			setUnitError("Ändringen kunde inte sparas.")
		} finally {
			setUnitBusy(false)
		}
	}

	// Redigera och dela kräver att stycket saknar annotationer (deras teckenpositioner hör till texten).
	function removeAnnotations(ids: number[]) {
		runUnitEdit(async () => {
			for (const id of ids) await deleteAnnotation(id)
		})
	}

	function startEditing() {
		setDraft(unit.content)
		setUnitError(null)
		setEditing(true)
	}

	function handleSave() {
		if (!draft.trim() || draft === unit.content) {
			setEditing(false)
			return
		}
		runUnitEdit(() => updateUnitContent(unit.id, draft), () => setEditing(false))
	}

	function handleCombine() {
		runUnitEdit(() => combineUnits(unit.id, 1))
	}

	function handleDelete() {
		requestConfirm({
			title: "Ta bort stycket?",
			message: "Det går inte att ångra.",
			confirmLabel: "Ta bort",
			destructive: true,
			onConfirm: () => runUnitEdit(() => deleteUnit(unit.id)),
		})
	}

	function startSplit() {
		setUnitError(null)
		setSplitMode(true)
	}

	function confirmSplit(at: number) {
		runUnitEdit(() => splitUnit(unit.id, at), () => setSplitMode(false))
	}

	return (
		<div className='group/unit'>
			{dialog}
			{editing ? (
				<div className='flex flex-col gap-2'>
					<TextAreaField
						label='Text'
						value={draft}
						onChange={e => setDraft(e.target.value)}
						rows={Math.min(14, Math.max(3, Math.ceil(draft.length / 45)))}
						autoFocus
					/>
					<div className='flex items-center justify-end gap-3'>
						<button
							type='button'
							onClick={() => setEditing(false)}
							className='font-body text-sm text-text-muted underline underline-offset-4 hover:text-text cursor-pointer'>
							Avbryt
						</button>
						<Button type='button' size='sm' rounded='rounded-md' disabled={unitBusy || !draft.trim()} onClick={handleSave}>
							{unitBusy ? "Sparar…" : "Spara"}
						</Button>
					</div>
				</div>
			) : (
				<>
					{/* Rubrikrad: styckets nummer till vänster, en meny med alla åtgärder till höger. */}
					<div className='mb-1 flex items-center justify-between gap-2'>
						{heading !== undefined ? heading : <span className='font-mono text-xs text-text/50'>{label}</span>}
						<Menu
							ariaLabel={`Åtgärder för stycke ${label}`}
							triggerClassName='rounded p-0.5 text-text opacity-0 transition-opacity hover:bg-text/10 pointer-coarse:opacity-100 focus-visible:opacity-100 group-hover/unit:opacity-100 group-focus-within/unit:opacity-100 aria-expanded:opacity-100 cursor-pointer'
							trigger={<MoreHorizontalIcon size={14} />}
							disabled={unitBusy || splitMode}
							items={[
								{
									label: "Redigera texten",
									hint: "Kräver att stycket saknar annotationer",
									onSelect: startEditing,
								},
								{
									label: "Dela stycket…",
									hint: "Kräver att stycket saknar annotationer",
									onSelect: startSplit,
								},
								{
									label: "Kombinera med nästa stycke",
									hint: "Slår ihop texten med nästa stycke i utgåvan, permanent",
									onSelect: handleCombine,
								},
								...(unit.annotations.length > 0
									? [
											{
												label: `Annotationer och noter (${unit.annotations.length})…`,
												onSelect: () => setShowAnnotations(open => !open),
											},
										]
									: []),
								"separator" as const,
								{ label: "Ta bort stycket", danger: true, onSelect: handleDelete },
							]}
						/>
					</div>
					{splitMode ? (
						<SplitPicker
							content={unit.content}
							busy={unitBusy}
							onCancel={() => setSplitMode(false)}
							onConfirm={confirmSplit}
						/>
					) : (
						<div ref={contentRef} onMouseUp={onMouseUp}>
							{content}
						</div>
					)}
					{!splitMode && (showAnnotations || (unitError && /annotation/i.test(unitError))) && unit.annotations.length > 0 && (
						<UnitAnnotations unit={unit} busy={unitBusy} onEdit={editAnnotation} onRemove={removeAnnotations} />
					)}
				</>
			)}
			{unitError && <p className='mt-1 text-xs text-primary'>{unitError}</p>}

			{panel}
		</div>
	)
}
