import { GetObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { getSessionCookies } from "@/app/lib/session";
import { STORAGE_BUCKET, servedFileType, storage, storageKeyFromUrl } from "@/app/lib/storage";

// Läser R2. Sigishunds filer hämtas inte här utan direkt från Djangos
// filvolym (fileProxyUrl i app/lib/files.ts).
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url).searchParams.get("url");
  const key = url ? storageKeyFromUrl(url) : null;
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

    // Typen bestäms av vitlistan, inte av vad uppladdaren angav. Filer utanför
    // den blir nedladdningar; sandbox-CSP:n hindrar skript även i t.ex. en SVG
    // som öppnas direkt (i en <img> gäller den inte, och bilden visas som vanligt).
    // Chromes pdf-visare fungerar inte i en sandbox, så pdf får bara nosniff.
    const served = servedFileType(key, result.ContentType);
    const disposition = result.ContentDisposition ?? "inline";
    const headers: Record<string, string> = {
      "Content-Type": served.type,
      "Content-Disposition": served.inline ? disposition : disposition.replace(/^\s*inline\b/i, "attachment"),
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
    };
    if (!/^\s*attachment\b/i.test(headers["Content-Disposition"]) && !served.inline) {
      headers["Content-Disposition"] = "attachment";
    }
    if (served.type !== "application/pdf") {
      headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
    }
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
