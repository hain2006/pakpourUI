import fs from "node:fs";
import path from "node:path";
import { Lexer } from "../lexer";
import { Parser } from "../parser";
import { SemanticAnalyzer } from "../semantic";
import { IRBuilder } from "../ir/ir-builder";
import { CSSGenerator } from "../css/css-generator";
import { IRCodeGenerator } from "../ir/ir-code-generator";
import { HTMLRenderer } from "../html/html-renderer";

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

export class BuildPipeline {
    constructor(
        private readonly options: BuildPipelineOptions = {}
    ) { }

    public build(source: string): BuildPipelineResult {
        const lexer = new Lexer(source);
        const tokens = lexer.tokenize();

        const parser = new Parser(tokens);
        const ast = parser.parse();

        const analyzer = new SemanticAnalyzer();
        const semanticDiagnostics = analyzer.analyze(ast);
        if (semanticDiagnostics.hasErrors) {
            return {
                success: false,
                outputDir: this.options.outputDir ?? "dist",
                generatedFiles: [],
                diagnostics: semanticDiagnostics.getAll().map(
                    diagnostic =>
                        `${diagnostic.severity.toUpperCase()} ${diagnostic.code}: ${diagnostic.message}`
                )
            };
        }
        const irBuilder = new IRBuilder(
            analyzer.getSemanticModel()
        );

        const ir = irBuilder.build(ast);

        const cssGenerator = new CSSGenerator();

        const pages = [
            ...ir.standalonePages,
            ...ir.sites.flatMap(site => site.pages)
        ];

        const routeMap = new Map<string, string>();

        for (const page of pages) {
            const route = page.route ?? "/";

            const existingPage = routeMap.get(route);

            if (existingPage) {
                return {
                    success: false,
                    outputDir: this.options.outputDir ?? "dist",
                    generatedFiles: [],
                    diagnostics: [
                        `Duplicate route '${route}' between pages '${existingPage}' and '${page.name}'`
                    ]
                };
            }

            routeMap.set(route, page.name);
        }

        const pageCSS = pages.map(page => ({
            page,
            result: cssGenerator.generatePage(page)
        }));
        const layoutClasses = new Map<string, string>();

        for (const item of pageCSS) {
            for (const [nodeId, className] of item.result.layoutClasses) {
                layoutClasses.set(nodeId, className);
            }
        }
        const codeGenerator = new IRCodeGenerator();

        const javascript = codeGenerator.generate(
            ir,
            layoutClasses
        );


        const htmlResults = pageCSS.map(item => {
            const route = item.page.route ?? "/";

            const segments = route.split("/").filter(Boolean);

            const cssFileName = segments.length === 0
                ? "index"
                : segments
                    .map(segment => encodeURIComponent(segment))
                    .join("~");

            const publicPath = (this.options.publicPath ?? "")
                .replace(/\/+$/u, "");

            const stylesheetHref =
                `${publicPath}/assets/css/${cssFileName}.css`;

            const renderer = new HTMLRenderer(
                item.result.layoutClasses,
                item.result.css,
                stylesheetHref
            );

            const pageProgram = {
                type: "IRProgram" as const,
                id: ir.id,
                sites: [],
                standalonePages: [item.page]
            };

            const html = renderer.render(pageProgram)[0]!;

            const htmlRelativePath = segments.length === 0
                ? "index.html"
                : path.join(...segments, "index.html");

            return {
                html,
                css: item.result.css,
                cssFileName,
                htmlRelativePath
            };
        });

        const outputDir = path.resolve(
            this.options.outputDir ?? "dist"
        );

        const generatedFiles: string[] = [];

        for (const item of htmlResults) {
            const htmlPath = path.join(
                outputDir,
                item.htmlRelativePath
            );

            const cssPath = path.join(
                outputDir,
                "assets",
                "css",
                `${item.cssFileName}.css`
            );

            fs.mkdirSync(path.dirname(htmlPath), {
                recursive: true
            });

            fs.mkdirSync(path.dirname(cssPath), {
                recursive: true
            });

            fs.writeFileSync(htmlPath, item.html.html, "utf-8");
            fs.writeFileSync(cssPath, item.css, "utf-8");

            generatedFiles.push(
                htmlPath,
                cssPath
            );
        }


        return {
            success: true,
            outputDir,
            generatedFiles,
            diagnostics: []
        };
    }
}
