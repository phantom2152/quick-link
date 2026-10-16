import { rm } from "node:fs/promises";
import { watch } from "node:fs";
import tailwind from "bun-plugin-tailwind";

const watching = process.argv.includes("--watch");

async function build() {
  await rm("./public", { recursive: true, force: true });

  const result = await Bun.build({
    entrypoints: ["./web/index.html"],
    outdir: "./public",
    minify: true,
    plugins: [tailwind],
    // Without this React ships its (much larger) development build
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
  });

  if (!result.success) {
    for (const log of result.logs) console.error(log);
    return false;
  }
  console.log(`Built ${result.outputs.length} files -> public`);
  return true;
}

const ok = await build();
if (!watching) process.exit(ok ? 0 : 1);

// `bun build.ts --watch`: rebuild when anything under ./web changes
console.log("Watching ./web for changes...");
let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
let again = false;

async function rebuild() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  do {
    again = false;
    await build();
  } while (again);
  running = false;
}

watch("./web", { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(rebuild, 150);
});
