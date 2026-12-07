import type { Metadata } from "next"
import { loadRecordingsPage } from "@/app/tempus/_actions/recordings"
import { RecordingList } from "./recording-list"

const RECORDINGS_PER_PAGE = 25

export const metadata: Metadata = {
  title: "Ljudklipp | Tempus",
  description: "Allas ljudklipp, identifierade och oidentifierade.",
}

export default async function RecordingsPage() {
  const initial = await loadRecordingsPage({ page: 1, pageSize: RECORDINGS_PER_PAGE, identified: null, mine: false })
  return <RecordingList initial={initial} pageSize={RECORDINGS_PER_PAGE} />
}
