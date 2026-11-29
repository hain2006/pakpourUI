
import { describe, it, expect } from "vitest";
import { CSSGenerator } from "./css-generator";
import type { IRProgram } from "../ir/ir";

let testId = 0;

function createLayout(
    direction: "vertical" | "horizontal",
    children: unknown[] = []
) {
    return {
        type: "IRLayout",
        id: `layout_${testId++}`,
        direction,
        children
    };
}

function createProgram(children: unknown[]): IRProgram {
    return {
        type: "IRProgram",
        sites: [],
        standalonePages: [
            {
                type: "IRPage",
                id: `page_${testId++}`,
                name: "Home",
                scope: "page",
                children
            }
        ]
    } as unknown as IRProgram;
}

describe("CSSGenerator", () => {
    it("should generate CSS for a vertical layout", () => {
        const layout = createLayout("vertical");

        const result = new CSSGenerator().generate(
            createProgram([layout])
        );

        expect(result.css).toContain(
            "flex-direction: column;"
        );
    });

    it("should generate CSS for a horizontal layout", () => {
        const layout = createLayout("horizontal");

        const result = new CSSGenerator().generate(
            createProgram([layout])
        );

        expect(result.css).toContain(
            "flex-direction: row;"
        );
    });

    it("should generate a unique class for each layout", () => {
        const first = createLayout("vertical");
        const second = createLayout("horizontal");

        const result = new CSSGenerator().generate(
            createProgram([first, second])
        );

        expect(result.layoutClasses.size).toBe(2);

        expect(result.layoutClasses.get(first.id))
            .not.toBe(result.layoutClasses.get(second.id));
    });

    it("should process nested layouts", () => {
        const nested = createLayout("horizontal");
        const parent = createLayout("vertical", [nested]);

        const result = new CSSGenerator().generate(
            createProgram([parent])
        );

        expect(result.layoutClasses.size).toBe(2);
        expect(result.css).toContain("flex-direction: column;");
        expect(result.css).toContain("flex-direction: row;");
    });

    it("should return an empty CSS string when there are no layouts", () => {
        const result = new CSSGenerator().generate(
            createProgram([])
        );

        expect(result.css).toBe("");
        expect(result.layoutClasses.size).toBe(0);
    });

    it("should not generate duplicate classes for the same layout ID", () => {
        const first = createLayout("vertical");
        const duplicate = {
            ...first
        };

        const result = new CSSGenerator().generate(
            createProgram([first, duplicate])
        );

        expect(result.layoutClasses.size).toBe(1);
        expect(result.css.match(/display: flex;/g)).toHaveLength(1);
    });

    it("should generate deterministic class names", () => {
        const first = createLayout("vertical");
        const second = createLayout("horizontal");

        const generator = new CSSGenerator();

        const firstResult = generator.generate(
            createProgram([first, second])
        );

        const secondResult = generator.generate(
            createProgram([first, second])
        );

        expect(firstResult.css).toBe(secondResult.css);
        expect(firstResult.layoutClasses.get(first.id))
            .toBe(secondResult.layoutClasses.get(first.id));
    });
    it("should generate CSS for layouts across multiple pages", () => {
        const firstLayout = createLayout("vertical");
        const secondLayout = createLayout("horizontal");

        const program = {
            type: "IRProgram",
            id: "test-program",
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    id: "page-1",
                    name: "Home",
                    scope: "page",
                    children: [firstLayout]
                },
                {
                    type: "IRPage",
                    id: "page-2",
                    name: "About",
                    scope: "page",
                    children: [secondLayout]
                }
            ]
        } as unknown as IRProgram;

        const result = new CSSGenerator().generate(program);

        expect(result.layoutClasses.size).toBe(2);

        expect(result.layoutClasses.get(firstLayout.id))
            .toBe("pui-layout-1");

        expect(result.layoutClasses.get(secondLayout.id))
            .toBe("pui-layout-2");

        expect(result.css).toContain("flex-direction: column;");
        expect(result.css).toContain("flex-direction: row;");
    });
    it("should generate independent CSS for each page", () => {
        const firstLayout = createLayout("vertical");
        const secondLayout = createLayout("horizontal");

        const program = createProgram([]);

        const firstPage = {
            type: "IRPage",
            id: "page-home",
            name: "Home",
            scope: "page",
            children: [firstLayout]
        } as unknown as import("../ir/ir").IRPage;

        const secondPage = {
            type: "IRPage",
            id: "page-about",
            name: "About",
            scope: "page",
            children: [secondLayout]
        } as unknown as import("../ir/ir").IRPage;

        const generator = new CSSGenerator();

        const homeCSS = generator.generatePage(firstPage);
        const aboutCSS = generator.generatePage(secondPage);

        expect(homeCSS.css).toContain("flex-direction: column;");
        expect(homeCSS.css).not.toContain("flex-direction: row;");

        expect(aboutCSS.css).toContain("flex-direction: row;");
        expect(aboutCSS.css).not.toContain("flex-direction: column;");

        expect(homeCSS.layoutClasses.size).toBe(1);
        expect(aboutCSS.layoutClasses.size).toBe(1);
    });
});
