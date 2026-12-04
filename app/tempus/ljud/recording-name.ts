/** The clip's file name as it was uploaded: the last part of its R2 path without the "-<uuid>" /api/upload adds. */
export function recordingFileName(url: string) {
  let last = ""
  try {
    last = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "")
  } catch {
    return "ljudfil"
  }
  return last.replace(/-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\.[^.]+$|$)/i, "") || "ljudfil"
}
