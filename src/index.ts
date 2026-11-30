
import fs from "node:fs";
import path from "node:path";

import { BuildPipeline } from "./compiler/build/build-pipeline";

const sourceFile = path.resolve(
    process.cwd(),
    "examples",
    "counter.pui"
);

const outputDir = path.resolve(
    process.cwd(),
    "dist"
);

if (!fs.existsSync(sourceFile)) {
    console.error(
        `Source file not found: ${sourceFile}`
    );

    process.exitCode = 1;
} else {
    const source = fs.readFileSync(
        sourceFile,
        "utf-8"
    );

    const pipeline = new BuildPipeline({
        outputDir,
        sourceFileName: "examples/counter.pui"
    });

    const result = pipeline.build(source);

    for (const diagnostic of result.diagnostics) {
        console.log(diagnostic);
    }

    if (!result.success) {
        console.error("\npakpourUI build failed.");
        process.exitCode = 1;
    } else {
        console.log("\npakpourUI build successful!");

        console.log("\nGenerated files:");

        for (const file of result.generatedFiles) {
            console.log(
                path.relative(process.cwd(), file)
            );
        }
    }
}
