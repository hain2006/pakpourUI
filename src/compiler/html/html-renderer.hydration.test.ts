import { describe, it, expect } from "vitest";
import { HTMLRenderer } from "./html-renderer";
import type { IRProgram, IRPageContent } from "../ir/ir";

function createProgram(children: IRPageContent[]): IRProgram {
    return {
        id: "program_hydration",
        type: "IRProgram",
        sites: [],
        standalonePages: [
            {
                id: "page_hydration",
                type: "IRPage",
                name: "Hydration Test",
                scope: {
                    id: "scope_hydration",
                    symbols: []
                },
                children
            }
        ]
    };
}

function renderHTML(children: IRPageContent[]): string {
    const renderer = new HTMLRenderer();
    const result = renderer.render(createProgram(children));

    return result[0]!.html;
}

describe("HTMLRenderer Hydration Contract", () => {
    it("should add hydration markers to headings", () => {
        const html = renderHTML([
            {
                id: "heading_1",
                type: "IRHeading",
                level: 1,
                content: {
                    segments: [
                        { type: "StaticText", value: "Welcome" }
                    ]
                }
            }
        ]);

        expect(html).toContain('data-pui-id="heading_1"');
        expect(html).toContain('data-pui-text-id="heading_1"');
        expect(html).toContain("<h1");
        expect(html).toContain("Welcome");
    });

    it("should add hydration markers to paragraphs", () => {
        const html = renderHTML([
            {
                id: "paragraph_1",
                type: "IRParagraph",
                content: {
                    segments: [
                        { type: "StaticText", value: "Hello world" }
                    ]
                }
            }
        ]);

        expect(html).toContain('data-pui-id="paragraph_1"');
        expect(html).toContain('data-pui-text-id="paragraph_1"');
        expect(html).toContain("Hello world");
    });

    it("should add hydration markers to text nodes", () => {
        const html = renderHTML([
            {
                id: "text_1",
                type: "IRText",
                content: {
                    segments: [
                        { type: "StaticText", value: "Hydrated text" }
                    ]
                }
            }
        ]);

        expect(html).toContain('data-pui-id="text_1"');
        expect(html).toContain('data-pui-text-id="text_1"');
        expect(html).toContain("Hydrated text");
    });

    it("should render condition anchors when condition is true", () => {
        const html = renderHTML([
            {
                id: "condition_true",
                type: "IRCondition",
                expression: {
                    id: "boolean_true",
                    type: "IRBooleanLiteral",
                    value: true
                },
                children: [
                    {
                        id: "condition_heading_true",
                        type: "IRHeading",
                        level: 2,
                        content: {
                            segments: [
                                { type: "StaticText", value: "Visible Content" }
                            ]
                        }
                    }
                ]
            }
        ]);

        expect(html).toContain(
            "<!--pui:condition:condition_true:start-->"
        );
        expect(html).toContain(
            "<!--pui:condition:condition_true:end-->"
        );
        expect(html).toContain("Visible Content");
    });

    it("should render condition anchors when condition is false", () => {
        const html = renderHTML([
            {
                id: "condition_false",
                type: "IRCondition",
                expression: {
                    id: "boolean_false",
                    type: "IRBooleanLiteral",
                    value: false
                },
                children: [
                    {
                        id: "condition_heading_false",
                        type: "IRHeading",
                        level: 2,
                        content: {
                            segments: [
                                { type: "StaticText", value: "Hidden Content" }
                            ]
                        }
                    }
                ]
            }
        ]);

        expect(html).toContain(
            "<!--pui:condition:condition_false:start-->"
        );
        expect(html).toContain(
            "<!--pui:condition:condition_false:end-->"
        );
        expect(html).not.toContain("Hidden Content");
    });

    it("should preserve element text anchors and nested children", () => {
        const html = renderHTML([
            {
                id: "element_1",
                type: "IRElement",
                name: "div",
                text: {
                    segments: [
                        { type: "StaticText", value: "Container Text" }
                    ]
                },
                children: [
                    {
                        id: "element_child_1",
                        type: "IRParagraph",
                        content: {
                            segments: [
                                { type: "StaticText", value: "Nested Child" }
                            ]
                        }
                    }
                ]
            }
        ]);

        expect(html).toContain(
            "<!--pui:text:element_1:start-->"
        );
        expect(html).toContain(
            "<!--pui:text:element_1:end-->"
        );
        expect(html).toContain("Container Text");
        expect(html).toContain("Nested Child");
        expect(html).toContain("<p");
    });

    it("should reject invalid hydration marker IDs", () => {
        expect(() => {
            renderHTML([
                {
                    id: "bad.id",
                    type: "IRCondition",
                    expression: {
                        id: "boolean_invalid_test",
                        type: "IRBooleanLiteral",
                        value: true
                    },
                    children: []
                }
            ]);
        }).toThrow("Invalid IR node ID for hydration: bad.id");
    });
});
