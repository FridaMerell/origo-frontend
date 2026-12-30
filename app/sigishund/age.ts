// Sigge's birthday; ages on the photos count from it.
const BORN = new Date(2011, 11, 11)

const DATE = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "long", year: "numeric" })

function plural(count: number, one: string, many: string) {
	return `${count} ${count === 1 ? one : many}`
}

/** How old Sigge was on `day`, in whole years and months, or weeks/days when younger than a month. */
export function ageOn(day: Date): string | null {
	if (day < BORN) return null
	let months = (day.getFullYear() - BORN.getFullYear()) * 12 + day.getMonth() - BORN.getMonth()
	if (day.getDate() < BORN.getDate()) months--
	if (months < 1) {
		const days = Math.floor((day.getTime() - BORN.getTime()) / 86_400_000)
		if (days < 1) return null
		return days < 7 ? plural(days, "dag", "dagar") : plural(Math.floor(days / 7), "vecka", "veckor")
	}
	const years = Math.floor(months / 12)
	const rest = months % 12
	const parts = [years ? plural(years, "år", "år") : "", rest ? plural(rest, "månad", "månader") : ""]
	return parts.filter(Boolean).join(" och ")
}

/** Åldern i hela år ("2 år"); yngre än ett år som ageOn, i månader, veckor eller dagar. */
export function yearsOn(day: Date): string | null {
	const age = ageOn(day)
	if (!age) return null
	let years = day.getFullYear() - BORN.getFullYear()
	if (day.getMonth() < BORN.getMonth() || (day.getMonth() === BORN.getMonth() && day.getDate() < BORN.getDate())) years--
	return years >= 1 ? plural(years, "år", "år") : age
}

/** "13 maj 2015, 2 år och 5 månader": when the photo was taken and how old he was. */
export function takenCaption(taken: Date): string {
	const age = ageOn(taken)
	return age ? `${DATE.format(taken)}, ${age}` : DATE.format(taken)
}
