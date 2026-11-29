
import type {
    IRProgram,
    IRPage,
    IRLayout
} from "../ir/ir";

export type CSSGenerationResult = {
    css: string;
    layoutClasses: Map<string, string>;
};

export class CSSGenerator {
    private layoutClasses = new Map<string, string>();
    private rules: string[] = [];

    public generate(program: IRProgram): CSSGenerationResult {
        this.layoutClasses.clear();
        this.rules = [];

        for (const page of program.standalonePages) {
            this.processNodes(page.children);
        }

        for (const site of program.sites) {
            for (const page of site.pages) {
                this.processNodes(page.children);
            }
        }

        return {
            css: this.rules.join("\n"),
            layoutClasses: new Map(this.layoutClasses)
        };
    }

    public generatePage(page: IRPage): CSSGenerationResult {
        this.layoutClasses.clear();
        this.rules = [];

        this.processNodes(page.children);

        return {
            css: this.rules.join("\n"),
            layoutClasses: new Map(this.layoutClasses)
        };
    }

    private processNodes(nodes: readonly unknown[]): void {
        for (const node of nodes) {
            if (
                node === null ||
                typeof node !== "object"
            ) {
                continue;
            }

            const current = node as {
                type?: string;
                id?: string;
                direction?: string;
                children?: unknown[];
            };

            if (current.type === "IRLayout") {
                this.processLayout(current as IRLayout);
            }

            if (Array.isArray(current.children)) {
                this.processNodes(current.children);
            }
        }
    }

    private processLayout(node: IRLayout): void {
        if (this.layoutClasses.has(node.id)) {
            return;
        }

        const className = `pui-layout-${this.layoutClasses.size + 1}`;

        this.layoutClasses.set(node.id, className);

        const direction =
            node.direction === "horizontal"
                ? "row"
                : "column";

        this.rules.push(
            `.${className} {`,
            "    display: flex;",
            `    flex-direction: ${direction};`,
            "}"
        );
    }
}
