import type { ReactNode } from "react"

// Versos filterpiller (som i Bilder och Historia), som knapp i stället för länk:
// kartan väljer utan att byta adress. På mobilen minst 40 px hög, en tumme
// stor; bredare som förut.
export function ChoiceChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-10 shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs duration-200 sm:min-h-0 sm:px-3 sm:py-1.5 ${
        selected
          ? "border-accent bg-accent-wash text-accent"
          : "border-border text-text-muted hover:bg-accent-wash hover:text-accent"
      }`}
    >
      {children}
    </button>
  )
}
