import type { Metadata } from "next"
import { RecordingUploadForm } from "./recording-upload-form"

export const metadata: Metadata = {
  title: "Ladda upp ljud | Tempus",
  description: "Ladda upp egna ljudinspelningar.",
}

export default function NewRecordingPage() {
  return <RecordingUploadForm />
}
