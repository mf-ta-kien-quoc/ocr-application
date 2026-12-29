import { build } from "esbuild";
import { writeFile, mkdir } from "node:fs/promises";

const workers = ["quadrilaterals", "pdfjs"];

async function main() {

    await mkdir("DocumentScannerReactControl/generated", { recursive: true });

    await Promise.all(workers.map(async (worker) => {
        const result = await build({
            entryPoints: [`DocumentScannerReactControl/components/workers/${worker}.worker.ts`],
            bundle: true,
            write: false,

            // Produce one self-contained classic JavaScript file
            format: "iife",
            platform: "browser",
            target: "es2020",

            // Avoid additional chunks and source-map assets
            splitting: false,
            sourcemap: false,
            minify: true,

            // No external imports
            packages: "bundle",
        });

        const workerCode = result.outputFiles[0].text;

        await writeFile(
            `DocumentScannerReactControl/generated/${worker}.worker.ts`,
            `export const ${worker}WorkerSource = ${JSON.stringify(workerCode)}`,
        );

        console.log(`${worker}.worker bundled successfully!`);
    }));

}

main().catch(error => {
    console.error("Error while bundling workers:", error);
    process.exitCode = 1;
})