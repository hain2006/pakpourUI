
import {
    afterEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Window } from "happy-dom";

import { BuildPipeline } from "./build-pipeline";

type TestTextElement = {
    textContent: string | null;
};

type TestButtonElement = {
    click: () => void;
};

describe("BuildPipeline End-to-End", () => {
    let temporaryDirectories: string[] = [];
    let windows: Window[] = [];

    function createOutputDirectory(): string {
        const directory = fs.mkdtempSync(
            path.join(os.tmpdir(), "pakpourui-e2e-")
        );

        temporaryDirectories.push(directory);
        return directory;
    }

    afterEach(() => {
        vi.unstubAllGlobals();

        for (const window of windows) {
            window.happyDOM.abort();
        }

        windows = [];

        for (const directory of temporaryDirectories) {
            fs.rmSync(directory, {
                recursive: true,
                force: true
            });
        }

        temporaryDirectories = [];
    });

    it("should build, hydrate, react and dispose using actual output files", async () => {
        const outputDir = createOutputDirectory();

        const source = `
            site "Counter Demo" {
                page "Home" {
                    state count = 0

                    layout vertical {
                        heading 1 "Counter"
                        text "Count: {count}"

                        action "Increment" {
                            count = count + 1
                        }
                    }
                }
            }
        `;

        const pipeline = new BuildPipeline({
            outputDir
        });

        const result = pipeline.build(source);

        expect(
            result.success,
            result.diagnostics.join("\n")
        ).toBe(true);

        const htmlPath = result.generatedFiles.find(
            file => file.endsWith(".html")
        );

        const appPath = path.join(outputDir, "app.js");

        expect(htmlPath).toBeDefined();
        expect(fs.existsSync(appPath)).toBe(true);

        const html = fs.readFileSync(htmlPath!, "utf-8");

        expect(html).toContain("Count: 0");
        expect(html).toContain("data-pui-page-id=");
        expect(html).toContain(
            '<script type="module" src="/app.js"></script>'
        );

        // Node must treat the generated JavaScript as ES modules.
        fs.writeFileSync(
            path.join(outputDir, "package.json"),
            JSON.stringify({ type: "module" }),
            "utf-8"
        );

        const window = new Window();
        windows.push(window);

        window.document.write(html);
        window.document.close();

        const document = window.document;
        const root = document.body;

        const elements = Array.from(
            root.querySelectorAll("*")
        ) as unknown as TestTextElement[];

        const text = elements.find(
            element => element.textContent === "Count: 0"
        );

        const button = root.querySelector(
            "button"
        ) as unknown as TestButtonElement | null;

        expect(text).toBeDefined();
        expect(button).toBeDefined();

        const originalText = text!;
        const originalButton = button!;

        try {
            vi.stubGlobal("document", document);
            vi.stubGlobal("window", window);

            // Execute the actual generated app.js and its runtime imports.
            const generatedModule = await import(
                pathToFileURL(appPath).href
            ) as {
                disposePage: (root: HTMLElement) => void;
            };

            // app.js automatically hydrates document.body.
            expect(originalText.textContent).toBe("Count: 0");

            // Trigger the actual generated event handler.
            originalButton.click();

            expect(originalText.textContent).toBe("Count: 1");

            // Hydration must preserve the SSR DOM nodes.
            const currentButton = root.querySelector(
                "button"
            ) as unknown as TestButtonElement | null;

            expect(currentButton).toBe(originalButton);

            const updatedElements = Array.from(
                root.querySelectorAll("*")
            ) as unknown as TestTextElement[];

            const updatedText = updatedElements.find(
                element => element.textContent === "Count: 1"
            );

            expect(updatedText).toBe(originalText);

            // Dispose the actual generated page scope.
            generatedModule.disposePage(
                root as unknown as HTMLElement
            );

            originalButton.click();

            // No state updates after disposal.
            expect(originalText.textContent).toBe("Count: 1");
        } finally {
            vi.unstubAllGlobals();
        }
    });
        it("should render shared components in multiple pages during SSR", () => {
        const outputDir = createOutputDirectory();

        const source = `
            site "Darbastan" {
                component Header {
                    layout horizontal {
                        heading 1 "Darbastan"
                        text "Scaffolding jobs"
                    }
                }

                page "Home" {
                    layout vertical {
                        use Header
                        heading 1 "Home page"
                    }
                }

                page "About" {
                    route: "/about/"

                    layout vertical {
                        use Header
                        heading 1 "About page"
                    }
                }
            }
        `;

        const pipeline = new BuildPipeline({
            outputDir
        });

        const result = pipeline.build(source);

        expect(
            result.success,
            result.diagnostics.join("\n")
        ).toBe(true);

        const htmlFiles = result.generatedFiles.filter(
            file => file.endsWith(".html")
        );

        expect(htmlFiles).toHaveLength(2);

        const htmlPages = htmlFiles.map(
            file => fs.readFileSync(file, "utf-8")
        );

        // Shared component must appear in both SSR pages.
        for (const html of htmlPages) {
            expect(html).toContain("Darbastan");
            expect(html).toContain("Scaffolding jobs");
        }

        // Each page must also contain its own content.
        expect(htmlPages.some(
            html => html.includes("Home page")
        )).toBe(true);

        expect(htmlPages.some(
            html => html.includes("About page")
        )).toBe(true);
    });
});
