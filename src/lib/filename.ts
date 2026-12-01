function filenameFromUrl(u: string) {
  try {
    const seg = new URL(u).pathname.split("/").pop() || "";
    return decodeURIComponent(seg);
  } catch {
    return "";
  }
}

const MAX_NAME_BYTES = 200;
const MAX_EXT_BYTES = 20;
const TAIL_BYTES = 50;

const encoder = new TextEncoder();
const byteLength = (s: string) => encoder.encode(s).length;

// Takes whole characters from the iterable until the byte budget is used up
function takeChars(chars: Iterable<string>, maxBytes: number) {
  const out: string[] = [];
  let used = 0;
  for (const ch of chars) {
    used += byteLength(ch);
    if (used > maxBytes) break;
    out.push(ch);
  }
  return out;
}

// Shorten the middle, keeping the start, the ending and the extension
function truncateFilename(name: string) {
  if (byteLength(name) <= MAX_NAME_BYTES) return name;

  const dot = name.lastIndexOf(".");
  let ext = dot > 0 ? name.slice(dot) : "";
  if (byteLength(ext) > MAX_EXT_BYTES) ext = "";

  const stem = name.slice(0, name.length - ext.length);
  const budget = MAX_NAME_BYTES - byteLength(ext) - 1; // 1 for "~"
  const tail = takeChars(Array.from(stem).reverse(), TAIL_BYTES)
    .reverse()
    .join("");
  const head = takeChars(stem, budget - byteLength(tail)).join("");

  return `${head}~${tail}${ext}`;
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
    if (star?.[1]) {
      try {
        filename = decodeURIComponent(star[1].trim());
      } catch {
        /* malformed encoding, try filename= */
      }
    }
    if (!filename && plain) filename = (plain[2] ?? plain[1] ?? "").trim();
  }
  if (!filename)
    filename = filenameFromUrl(finalUrl) || filenameFromUrl(originalUrl);

  filename = filename
    .replace(/[<>:"/\\|?*\x00-\x1F\x7F-\x9F]/g, "_")
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "") // bidi spoofing
    .trim();
  filename = truncateFilename(filename).replace(/[. ]+$/, ""); // also rejects "." and ".."

  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(filename))
    filename = `_${filename}`; // reserved on Windows
  if (!filename || filename === "_") filename = "download.bin";
  return filename;
}
