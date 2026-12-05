import {
    getPageRoute,
    routeToHTMLPath
} from "../page-route.js";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import os from "node:os";

import { Lexer } from "../lexer";
import { Parser } from "../parser";
import { SemanticAnalyzer } from "../semantic";
import { IRBuilder } from "../ir/ir-builder";
import { CSSGenerator } from "../css/css-generator";
import { IRCodeGenerator } from "../ir/ir-code-generator";
import { HTMLRenderer } from "../html/html-renderer";

import type {
    IRPage,
    IRProgram
} from "../ir/ir";

export type BuildPipelineOptions = {
    outputDir?: string;
    publicPath?: string;
    sourceFileName?: string;
};

export type BuildPipelineResult = {
    success: boolean;
    outputDir: string;
    generatedFiles: string[];
    diagnostics: string[];
};

type PageBuildEntry = {
    page: IRPage;
    siteName?: string;
    siteDirectory?: string;
    cssFileName: string;
    htmlRelativePath: string;
};

export class BuildPipeline {
    constructor(
        private readonly options: BuildPipelineOptions = {}
    ) { }

    public build(source: string): BuildPipelineResult {
        const outputDir = path.resolve(
            this.options.outputDir ?? "dist"
        );

        try {
            // 1. Lexical analysis
            const lexer = new Lexer(source);
            const tokens = lexer.tokenize();

            // 2. Parsing
            const parser = new Parser(tokens);
            const ast = parser.parse();

            // 3. Semantic analysis
            const analyzer = new SemanticAnalyzer();
            const semanticDiagnostics = analyzer.analyze(ast);

            const diagnostics = semanticDiagnostics.getAll().map(
                diagnostic =>
                    `${diagnostic.severity.toUpperCase()} ${diagnostic.code}: ${diagnostic.message}`
            );

            if (semanticDiagnostics.hasErrors) {
                return this.failure(outputDir, diagnostics);
            }

            // 4. AST -> IR
            const irBuilder = new IRBuilder(
                analyzer.getSemanticModel()
            );

            const ir = irBuilder.build(ast);

            // 5. Collect pages and validate routes
            const entries = this.createPageEntries(ir);

            // 6. Generate CSS for every page
            const cssGenerator = new CSSGenerator();
            const layoutClasses = new Map<string, string>();

            const cssResults = entries.map((entry, index) => {
                const result = cssGenerator.generatePage(entry.page);

                for (const [nodeId, className] of result.layoutClasses) {
                    if (layoutClasses.has(nodeId)) {
                        throw new Error(
                            `Duplicate IR layout node ID: '${nodeId}'`
                        );
                    }

                    layoutClasses.set(nodeId, className);
                }

                return {
                    entry,
                    index,
                    css: result.css,
                    layoutClasses: result.layoutClasses
                };
            });

            // 7. Generate shared JavaScript
            const codeGenerator = new IRCodeGenerator();

            const generatedJavaScript = codeGenerator.generate(
                ir,
                layoutClasses
            );

            const hydrationBootstrap = `

// pakpourUI: Hydrate the server-rendered page.
if (typeof document !== "undefined") {
    const root = document.body;
    const pageId = root?.getAttribute("data-pui-page-id");

    if (root && pageId) {
        hydrate(root, pageId);
    }
}
`;

            const javascript = generatedJavaScript + hydrationBootstrap;

            // 8. Generate HTML for each page
            const publicPath = (this.options.publicPath ?? "")
                .replace(/\/+$/u, "");

            const htmlResults = cssResults.map(item => {
                const stylesheetHref =
                    `${publicPath}/assets/css/${item.entry.cssFileName}`;

                const appScriptHref = `${publicPath}/app.js`;

                const renderer = new HTMLRenderer(
                    item.layoutClasses,
                    item.css,
                    stylesheetHref,
                    appScriptHref
                );

                const pageProgram: IRProgram = {
                    type: "IRProgram",
                    id: ir.id,
                    sites: [],
                    standalonePages: [item.entry.page]
                };

                const rendered = renderer.render(pageProgram)[0];

                if (!rendered) {
                    throw new Error(
                        `HTML renderer returned no output for page '${item.entry.page.name}'`
                    );
                }

                return {
                    html: rendered.html,
                    css: item.css,
                    cssFileName: item.entry.cssFileName,
                    htmlRelativePath: item.entry.htmlRelativePath
                };
            });

            // 9. Compile runtime TypeScript modules
            const runtimeFiles = this.compileRuntime();

            // 10. Write generated output
            const generatedFiles: string[] = [];

            fs.mkdirSync(outputDir, {
                recursive: true
            });

            for (const item of htmlResults) {
                const htmlPath = this.resolveOutputPath(
                    outputDir,
                    item.htmlRelativePath
                );

                const cssPath = this.resolveOutputPath(
                    outputDir,
                    path.join(
                        "assets",
                        "css",
                        item.cssFileName
                    )
                );

                fs.mkdirSync(path.dirname(htmlPath), {
                    recursive: true
                });

                fs.mkdirSync(path.dirname(cssPath), {
                    recursive: true
                });

                fs.writeFileSync(htmlPath, item.html, "utf-8");
                fs.writeFileSync(cssPath, item.css, "utf-8");

                generatedFiles.push(htmlPath, cssPath);
            }

            const appPath = this.resolveOutputPath(
                outputDir,
                "app.js"
            );

            fs.writeFileSync(
                appPath,
                javascript,
                "utf-8"
            );

            generatedFiles.push(appPath);

            for (const runtimeFile of runtimeFiles) {
                const destination = this.resolveOutputPath(
                    outputDir,
                    runtimeFile.relativePath
                );

                fs.mkdirSync(path.dirname(destination), {
                    recursive: true
                });

                fs.writeFileSync(
                    destination,
                    runtimeFile.content,
                    "utf-8"
                );

                generatedFiles.push(destination);
            }

            return {
                success: true,
                outputDir,
                generatedFiles,
                diagnostics
            };
        } catch (error) {
            const message = error instanceof Error
                ? error.message
                : String(error);

            const sourceName = this.options.sourceFileName
                ? ` in '${this.options.sourceFileName}'`
                : "";

            return this.failure(
                outputDir,
                [`BUILD_ERROR${sourceName}: ${message}`]
            );
        }
    }

    private failure(
        outputDir: string,
        diagnostics: string[]
    ): BuildPipelineResult {
        return {
            success: false,
            outputDir,
            generatedFiles: [],
            diagnostics
        };
    }

    private resolveOutputPath(
        outputDir: string,
        relativePath: string
    ): string {
        if (
            !relativePath ||
            path.isAbsolute(relativePath)
        ) {
            throw new Error(
                `Invalid output path: '${relativePath}'`
            );
        }

        const resolvedOutputDir = path.resolve(outputDir);
        const resolvedPath = path.resolve(
            resolvedOutputDir,
            relativePath
        );

        const relative = path.relative(
            resolvedOutputDir,
            resolvedPath
        );

        if (
            !relative ||
            relative === ".." ||
            relative.startsWith(`..${path.sep}`) ||
            path.isAbsolute(relative)
        ) {
            throw new Error(
                `Output path escapes output directory: '${relativePath}'`
            );
        }

        return resolvedPath;
    }



    private createPageEntries(
        ir: IRProgram
    ): PageBuildEntry[] {
        const entries: PageBuildEntry[] = [];

        const validateRoutes = (
            pages: readonly IRPage[],
            scopeName: string
        ): Map<IRPage, string> => {
            const routes = new Map<string, string>();
            const normalizedRoutes = new Map<IRPage, string>();

            for (const page of pages) {
                const route = getPageRoute(page.name, page.route);
                const existing = routes.get(route);

                if (existing !== undefined) {
                    throw new Error(
                        `Duplicate route '${route}' in ${scopeName}: pages '${existing}' and '${page.name}'`
                    );
                }

                routes.set(route, page.name);
                normalizedRoutes.set(page, route);
            }

            return normalizedRoutes;
        };

        // Standalone pages share one route namespace.
        const standaloneRoutes = validateRoutes(
            ir.standalonePages,
            "standalone pages"
        );

        ir.standalonePages.forEach((page, index) => {
            const route = standaloneRoutes.get(page)!;

            entries.push({
                page: {
                    ...page,
                    route
                },
                cssFileName: `page-${index}.css`,
                htmlRelativePath: routeToHTMLPath(route)
            });
        });

        // Each site has its own route namespace.
        ir.sites.forEach((site, siteIndex) => {
            const siteRoutes = validateRoutes(
                site.pages,
                `site '${site.name}'`
            );

            const siteSlug = this.createSiteSlug(
                site.name,
                siteIndex
            );

            site.pages.forEach((page, pageIndex) => {
                const route = siteRoutes.get(page)!;

                entries.push({
                    page: {
                        ...page,
                        route
                    },
                    siteName: site.name,
                    siteDirectory: path.join("sites", siteSlug),
                    cssFileName: `site-${siteIndex}-page-${pageIndex}.css`,
                    htmlRelativePath: path.join(
                        "sites",
                        siteSlug,
                        routeToHTMLPath(route)
                    )
                });
            });
        });

        return entries;
    }


    private createSiteSlug(
        name: string,
        index: number
    ): string {
        const slug = name
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/gu, "-")
            .replace(/^-+|-+$/gu, "");

        return `${slug || "site"}-${index + 1}`;
    }

    private compileRuntime(): Array<{
        relativePath: string;
        content: string;
    }> {
        const projectRoot = process.cwd();

        const runtimeEntry = path.resolve(
            projectRoot,
            "src",
            "runtime.ts"
        );

        if (!fs.existsSync(runtimeEntry)) {
            throw new Error(
                `Runtime entry file not found: ${runtimeEntry}`
            );
        }

        const tempDir = fs.mkdtempSync(
            path.join(os.tmpdir(), "pakpourui-runtime-")
        );

        try {
            const compilerPath = path.resolve(
                projectRoot,
                "node_modules",
                "typescript",
                "bin",
                "tsc"
            );

            const result = spawnSync(
                process.execPath,
                [
                    compilerPath,
                    runtimeEntry,
                    "--target", "ES2022",
                    "--module", "ES2022",
                    "--moduleResolution", "Bundler",
                    "--outDir", tempDir,
                    "--rootDir", path.resolve(projectRoot, "src"),
                    "--skipLibCheck",
                    "--lib", "ES2022,DOM",
                    "--ignoreConfig"
                ],
                {
                    cwd: projectRoot,
                    encoding: "utf-8",
                    windowsHide: true
                }
            );

            if (result.error) {
                throw result.error;
            }

            if (result.status !== 0) {
                throw new Error(
                    `Runtime compilation failed:\n${result.stdout}\n${result.stderr}`
                );
            }

            const files = [
                {
                    relativePath: "runtime.js",
                    sourcePath: path.join(tempDir, "runtime.js")
                },
                {
                    relativePath: path.join("runtime", "index.js"),
                    sourcePath: path.join(tempDir, "runtime", "index.js")
                },
                {
                    relativePath: path.join("runtime", "reactive.js"),
                    sourcePath: path.join(tempDir, "runtime", "reactive.js")
                },
                {
                    relativePath: path.join("runtime", "scope.js"),
                    sourcePath: path.join(tempDir, "runtime", "scope.js")
                },
                {
                    relativePath: path.join("runtime", "dom.js"),
                    sourcePath: path.join(tempDir, "runtime", "dom.js")
                },
                { relativePath: path.join("runtime", "hydration.js"), sourcePath: path.join(tempDir, "runtime", "hydration.js") }
            ];

            return files.map(file => {
                if (!fs.existsSync(file.sourcePath)) {
                    throw new Error(
                        `Compiled runtime file not found: ${file.sourcePath}`
                    );
                }

                return {
                    relativePath: file.relativePath,
                    content: fs.readFileSync(
                        file.sourcePath,
                        "utf-8"
                    )
                };
            });
        } finally {
            fs.rmSync(tempDir, {
                recursive: true,
                force: true
            });
        }
    }
}