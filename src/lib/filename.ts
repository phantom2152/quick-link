function filenameFromUrl(u: string) {
  try {
    const seg = new URL(u).pathname.split("/").pop() || "";
    return decodeURIComponent(seg);
  } catch {
    return "";
  }
}

// Filename: prefer filename*=, then filename=, then the URL path
export function resolveFilename(
  disposition: string | null,
  finalUrl: string,
  originalUrl: string,
) {
  let filename = "";
  if (disposition) {
    const star = disposition.match(/filename\*\s*=\s*[^']*'[^']*'([^;]+)/i);
    const plain = disposition.match(/filename\s*=\s*("([^"]*)"|[^;]+)/i);
    try {
      if (star?.[1]) filename = decodeURIComponent(star[1].trim());
      else if (plain) filename = (plain[2] ?? plain[1] ?? "").trim();
    } catch {
      /* malformed encoding, fall through */
    }
  }
  if (!filename)
    filename = filenameFromUrl(finalUrl) || filenameFromUrl(originalUrl);

  filename = filename
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
    .trim()
    .slice(0, 200);
  if (!filename || filename === "_") filename = "download.bin";
  return filename;
}
