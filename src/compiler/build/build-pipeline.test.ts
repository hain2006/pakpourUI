
import {
    afterEach,
    describe,
    expect,
    it
} from "vitest";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
    BuildPipeline
} from "./build-pipeline";

describe("BuildPipeline", () => {
    let temporaryDirectories: string[] = [];

    function createOutputDirectory(): string {
        const directory = fs.mkdtempSync(
            path.join(os.tmpdir(), "pakpourui-build-test-")
        );

        temporaryDirectories.push(directory);

        return directory;
    }

    function readGeneratedFile(
        result: ReturnType<BuildPipeline["build"]>,
        extension: string
    ): string {
        const file = result.generatedFiles.find(
            file => file.endsWith(extension)
        );

        if (!file) {
            throw new Error(
                `Generated file with extension '${extension}' not found`
            );
        }

        return fs.readFileSync(file, "utf-8");
    }

    afterEach(() => {
        for (const directory of temporaryDirectories) {
            fs.rmSync(directory, {
                recursive: true,
                force: true
            });
        }

        temporaryDirectories = [];
    });

    it("should build a complete site successfully", () => {
        const outputDir = createOutputDirectory();

        const source = `
            site "Demo" {
                page "Home" {
                    seo {
                        title "Demo Website"
                        description "A test website"
                        canonical "/"
                        index true
                    }

                    layout vertical {
                        heading 1 "Hello World"
                        paragraph "Welcome to pakpourUI"
                    }
                }
            }
        `;

        const pipeline = new BuildPipeline({
            outputDir
        });

        const result = pipeline.build(source);

        expect(result.success).toBe(true);
        expect(result.diagnostics).toHaveLength(0);

        const htmlFiles = result.generatedFiles.filter(
            file => file.endsWith(".html")
        );

        expect(htmlFiles).toHaveLength(1);

        const html = fs.readFileSync(
            htmlFiles[0]!,
            "utf-8"
        );

        expect(html).toContain("<!DOCTYPE html>");
        expect(html).toContain("Hello World");
        expect(html).toContain("Welcome to pakpourUI");
        expect(html).toContain("Demo Website");
        expect(html).toContain("A test website");
        expect(html).toMatch(
            /<body data-pui-page-id="[^"]+">/
        );

        expect(html).toContain(
            '<script type="module" src="/app.js"></script>'
        );
    });

    it("should generate HTML, CSS, JavaScript and runtime files", () => {
        const outputDir = createOutputDirectory();

        const source = `
            site "Demo" {
                page "Home" {
                    layout vertical {
                        heading 1 "Build Test"
                        paragraph "Generated content"
                    }
                }
            }
        `;

        const pipeline = new BuildPipeline({
            outputDir
        });

        const result = pipeline.build(source);

        expect(result.success).toBe(true);

        const expectedFiles = [
            "app.js",
            "runtime.js",
            path.join("runtime", "index.js"),
            path.join("runtime", "reactive.js"),
            path.join("runtime", "scope.js"),
            path.join("runtime", "dom.js"),
            path.join("runtime", "hydration.js")
        ];

        for (const relativePath of expectedFiles) {
            const filePath = path.join(
                outputDir,
                relativePath
            );

            expect(fs.existsSync(filePath)).toBe(true);
            expect(result.generatedFiles).toContain(filePath);
        }

        const javascriptFiles = result.generatedFiles.filter(
            file => file.endsWith(".js")
        );

        for (const filePath of javascriptFiles) {
            const content = fs.readFileSync(
                filePath,
                "utf-8"
            );

            const importPattern =
                /(?:from\s*|import\s*)["'](\.{1,2}\/[^"']+)["']/g;

            let match: RegExpExecArray | null;

            while ((match = importPattern.exec(content)) !== null) {
                const importSpecifier = match[1];

                if (!importSpecifier) {
                    continue;
                }

                const importedPath = path.resolve(
                    path.dirname(filePath),
                    importSpecifier
                );

                expect(
                    fs.existsSync(importedPath),
                    `Missing import "${importSpecifier}" in ${filePath}`
                ).toBe(true);
            }
        }

        const cssFiles = result.generatedFiles.filter(
            file => file.endsWith(".css")
        );

        expect(cssFiles.length).toBeGreaterThan(0);

        const html = readGeneratedFile(result, ".html");

        expect(html).toContain(".css");

        const javascript = fs.readFileSync(
            path.join(outputDir, "app.js"),
            "utf-8"
        );

        expect(javascript).toContain("createPageScope");
        expect(javascript).toContain("render");
        expect(javascript).toContain(
            "pakpourUI: Hydrate the server-rendered page."
        );

        expect(javascript).toContain(
            'getAttribute("data-pui-page-id")'
        );

        expect(javascript).toContain(
            "hydrate(root, pageId)"
        );
    });

    it("should build multiple sites independently", () => {
        const outputDir = createOutputDirectory();

        const source = `
            site "Darbastan" {
                page "Home" {
                    layout vertical {
                        heading 1 "Darbastan Home"
                    }
                }

                page "About" {
                    layout vertical {
                        heading 1 "About Darbastan"
                    }
                }
            }

            site "ScaffDigital" {
                page "Home" {
                    layout vertical {
                        heading 1 "ScaffDigital Home"
                    }
                }
            }
        `;

        const pipeline = new BuildPipeline({
            outputDir
        });

        const result = pipeline.build(source);

        expect(result.success).toBe(true);

        const htmlFiles = result.generatedFiles.filter(
            file => file.endsWith(".html")
        );

        expect(htmlFiles).toHaveLength(3);

        expect(
            htmlFiles.some(file =>
                file.includes("darbastan-1")
            )
        ).toBe(true);

        expect(
            htmlFiles.some(file =>
                file.includes("scaffdigital-2")
            )
        ).toBe(true);

        const allHTML = htmlFiles.map(file =>
            fs.readFileSync(file, "utf-8")
        );

        expect(
            allHTML.some(html =>
                html.includes("Darbastan Home")
            )
        ).toBe(true);

        expect(
            allHTML.some(html =>
                html.includes("About Darbastan")
            )
        ).toBe(true);

        expect(
            allHTML.some(html =>
                html.includes("ScaffDigital Home")
            )
        ).toBe(true);

        for (const html of allHTML) {
            expect(html).toMatch(
                /<body data-pui-page-id="[^"]+">/
            );

            expect(html).toContain(
                '<script type="module" src="/app.js"></script>'
            );
        }
    });

    it("should return diagnostics for semantic errors", () => {
        const outputDir = createOutputDirectory();

        const source = `
            site "Demo" {
                page "Home" {
                    layout vertical {
                        when unknownVariable >= 10 {
                            text "Invalid"
                        }
                    }
                }
            }
        `;

        const pipeline = new BuildPipeline({
            outputDir
        });

        const result = pipeline.build(source);

        expect(result.success).toBe(false);
        expect(result.diagnostics.length).toBeGreaterThan(0);
        expect(result.generatedFiles).toHaveLength(0);
    });

    it("should return a build error for invalid syntax", () => {
        const outputDir = createOutputDirectory();

        const source = `
            site "Demo" {
                page "Home" {
                    layout vertical {
                        heading
                    }
                }
            }
        `;

        const pipeline = new BuildPipeline({
            outputDir,
            sourceFileName: "invalid.pui"
        });

        const result = pipeline.build(source);

        expect(result.success).toBe(false);
        expect(result.generatedFiles).toHaveLength(0);

        expect(
            result.diagnostics.some(
                diagnostic =>
                    diagnostic.includes("BUILD_ERROR") &&
                    diagnostic.includes("invalid.pui")
            )
        ).toBe(true);
    });

    it("should generate separate CSS files for multiple pages", () => {
        const outputDir = createOutputDirectory();

        const source = `
            site "Demo" {
                page "Home" {
                    layout vertical {
                        heading 1 "Home"
                    }
                }

                page "About" {
                    layout horizontal {
                        heading 1 "About"
                    }
                }
            }
        `;

        const pipeline = new BuildPipeline({
            outputDir
        });

        const result = pipeline.build(source);

        expect(result.success).toBe(true);

        const cssFiles = result.generatedFiles.filter(
            file => file.endsWith(".css")
        );

        expect(cssFiles).toHaveLength(2);

        expect(
            path.basename(cssFiles[0]!)
        ).not.toBe(
            path.basename(cssFiles[1]!)
        );
    });

    it("should respect the configured public path", () => {
        const outputDir = createOutputDirectory();

        const source = `
            site "Demo" {
                page "Home" {
                    layout vertical {
                        heading 1 "Public Path Test"
                    }
                }
            }
        `;

        const pipeline = new BuildPipeline({
            outputDir,
            publicPath: "/my-app/"
        });

        const result = pipeline.build(source);

        expect(result.success).toBe(true);

        const html = readGeneratedFile(result, ".html");

        expect(html).toContain(
            "/my-app/assets/css/"
        );
        expect(html).toContain(
            '<script type="module" src="/my-app/app.js"></script>'
        );
    });
    it("should reject output paths outside output directory", () => {
        const pipeline = new BuildPipeline();

        expect(() =>
            (pipeline as any).resolveOutputPath(
                "dist",
                "../outside.txt"
            )
        ).toThrow("Output path escapes output directory");
    });

    it("should reject absolute output paths", () => {
        const pipeline = new BuildPipeline();

        expect(() =>
            (pipeline as any).resolveOutputPath(
                "dist",
                path.resolve("outside.txt")
            )
        ).toThrow("Invalid output path");
    });

    it("should reject output path equal to output directory", () => {
        const pipeline = new BuildPipeline();

        expect(() =>
            (pipeline as any).resolveOutputPath(
                "dist",
                "."
            )
        ).toThrow("Output path escapes output directory");
    });

    it("should allow nested output paths", () => {
        const pipeline = new BuildPipeline();

        const result = (pipeline as any).resolveOutputPath(
            "dist",
            path.join("sites", "main-1", "about", "index.html")
        );

        expect(result).toBe(
            path.resolve(
                "dist",
                "sites",
                "main-1",
                "about",
                "index.html"
            )
        );
    });

    it("should reject duplicate routes within a site", () => {
        const outputDir = createOutputDirectory();

        const source = `
        site "Demo" {
            page "Home" {
                route: "/about"
                layout vertical {
                    heading 1 "Home"
                }
            }

            page "About" {
                route: "/about"
                layout vertical {
                    heading 1 "About"
                }
            }
        }
    `;

        const pipeline = new BuildPipeline({
            outputDir
        });

        const result = pipeline.build(source);
        expect(result.success).toBe(false);
        expect(result.generatedFiles).toHaveLength(0);

        expect(
            result.diagnostics.some(diagnostic =>
                diagnostic.includes("PUI2002") &&
                diagnostic.includes("Duplicate page route: /about/")
            )
        ).toBe(true);
    });


});
