import { GetObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { getSessionCookies } from "@/app/lib/session";
import { STORAGE_BUCKET, storage, storageKeyFromUrl } from "@/app/lib/storage";

// Läser bara R2. Webbläsaren hämtar filerna direkt från Djangos filvolym och
// hamnar här när filen inte finns där: via Djangos redirect (?key=) eller
// fetchStoredFile i app/lib/files.ts (?url=).
export async function GET(request: Request): Promise<NextResponse> {
  const params = new URL(request.url).searchParams;
  const url = params.get("url");
  const key = params.get("key") || (url ? storageKeyFromUrl(url) : null);
  if (!key) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  // Apsis posts are public; their files live under the "apsis/" key prefix
  // (see app/api/upload/route.ts) and are readable without a session. Every
  // other tenant's files stay gated behind a session.
  // Sigishunds startsida är också publik, så dess bilder under "sigishund/" läses utan session.
  const isPublicFile = key.startsWith("apsis/") || key.startsWith("sigishund/");

  const { sessionId } = await getSessionCookies();
  if (!sessionId && !isPublicFile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Audio players ask for byte ranges; Safari will not play a clip, and no
  // browser can seek in one, unless the range is answered with a 206.
  const range = request.headers.get("range") ?? undefined;

  try {
    const result = await storage.send(
      new GetObjectCommand({ Bucket: STORAGE_BUCKET, Key: key, Range: range })
    );
    if (!result.Body) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const headers: Record<string, string> = {
      "Content-Type": result.ContentType ?? "application/octet-stream",
      "Accept-Ranges": "bytes",
    };
    if (result.ContentDisposition) headers["Content-Disposition"] = result.ContentDisposition;
    if (result.ContentLength !== undefined) headers["Content-Length"] = String(result.ContentLength);
    if (result.ContentRange) headers["Content-Range"] = result.ContentRange;

    return new NextResponse(result.Body.transformToWebStream(), {
      status: result.ContentRange ? 206 : 200,
      headers,
    });
  } catch (error) {
    if ((error as { name?: string }).name === "NoSuchKey") {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    if ((error as { name?: string }).name === "InvalidRange") {
      return NextResponse.json({ error: "Range not satisfiable" }, { status: 416 });
    }
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 }
    );
  }
}
