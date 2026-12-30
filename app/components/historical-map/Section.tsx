import type { ReactNode } from "react"

/** En del i kartans detaljpanel: rubrik och innehåll. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="font-display text-base text-text">{title}</h4>
      {children}
    </section>
  )
}
