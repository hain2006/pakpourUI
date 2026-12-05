
import { describe, it, expect, vi } from "vitest";
import { Window } from "happy-dom";

import { HTMLRenderer } from "../html/html-renderer";
import { IRCodeGenerator } from "./ir-code-generator";
import type { IRProgram, IRPage } from "./ir";
import * as runtime from "../../runtime";


function createHydrationTestModule(program: IRProgram) {
    const renderer = new HTMLRenderer(
        new Map(),
        "",
        undefined,
        "/assets/app.js"
    );

    const results = renderer.render(program);

    const window = new Window();

    const documents = results.map(result => {
        const document = window.document.implementation
            .createHTMLDocument();

        document.write(result.html);
        document.close();

        return document;
    });

    const generator = new IRCodeGenerator();
    const generatedCode = generator.generate(program);

    const executableCode = generatedCode
        .replace(/^import .*;\r?\n/m, "")
        .replace(/^export function /gm, "function ");

    const generatedModule = new Function(
        "signal",
        "createElement",
        "bindText",
        "bindTextRange",
        "createScope",
        "createPageScope",
        "createHydrationPageScope",
        "createHydrationConditionScope",
        "findHydrationElement",
        "findHydrationRange",
        "onCleanup",
        `${executableCode}\nreturn { hydrate, disposePage };`
    )(
        runtime.signal,
        runtime.createElement,
        runtime.bindText,
        runtime.bindTextRange,
        runtime.createScope,
        runtime.createPageScope,
        runtime.createHydrationPageScope,
        runtime.createHydrationConditionScope,
        runtime.findHydrationElement,
        runtime.findHydrationRange,
        runtime.onCleanup
    ) as {
        hydrate: (root: HTMLElement, pageId: string) => void;
        disposePage: (root: HTMLElement) => void;
    };

    return {
        window,
        documents,
        generatedModule
    };
}


describe("SSR → DOM → Hydration Integration", () => {
    it("should hydrate real SSR DOM, update state reactively and dispose correctly", () => {
        const program: IRProgram = {
            id: "program_real_dom",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                {
                    id: "page_real_dom",
                    type: "IRPage",
                    name: "RealDOMHydration",
                    scope: {
                        id: "scope_real_dom",
                        symbols: []
                    },
                    children: [
                        {
                            id: "state_count",
                            type: "IRState",
                            symbolId: "count_symbol",
                            name: "count",
                            valueType: "number",
                            declarationOrder: 0,
                            initialValue: {
                                id: "initial_count",
                                type: "IRNumberLiteral",
                                value: 0
                            }
                        },
                        {
                            id: "text_count",
                            type: "IRText",
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Count: "
                                    },
                                    {
                                        type: "DynamicText",
                                        expression: {
                                            id: "count_identifier",
                                            type: "IRIdentifier",
                                            name: "count",
                                            symbolId: "count_symbol",
                                            valueType: "number"
                                        }
                                    }
                                ]
                            }
                        },
                        {
                            id: "action_increment",
                            type: "IRAction",
                            label: "Increment",
                            commands: [
                                {
                                    id: "assignment_increment",
                                    type: "IRAssignment",
                                    symbolId: "count_symbol",
                                    name: "count",
                                    value: {
                                        id: "increment_value",
                                        type: "IRNumberLiteral",
                                        value: 1
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        };

        // 1. Generate real server-rendered HTML.
        const htmlRenderer = new HTMLRenderer(
            new Map(),
            "",
            undefined,
            "/assets/app.js"
        );

        const results = htmlRenderer.render(program);
        const firstResult = results[0];

        if (!firstResult) {
            throw new Error("HTMLRenderer returned no results");
        }

        const html = firstResult.html;

        expect(html).toContain('data-pui-page-id="page_real_dom"');
        expect(html).toContain('data-pui-id="text_count"');
        expect(html).toContain('data-pui-id="action_increment"');

        // 2. Parse the generated HTML using a real DOM implementation.
        const window = new Window();
        const document = window.document;

        document.write(html);
        document.close();

        const root = document.body;

        expect(root.getAttribute("data-pui-page-id"))
            .toBe("page_real_dom");

        const text = root.querySelector(
            '[data-pui-id="text_count"]'
        ) as unknown as HTMLElement;

        const button = root.querySelector(
            '[data-pui-id="action_increment"]'
        ) as unknown as HTMLButtonElement;

        expect(text).not.toBeNull();
        expect(button).not.toBeNull();
        expect(text.textContent).toBe("Count: 0");

        const originalText = text;
        const originalButton = button;

        // 3. Generate the client-side hydration module.
        const generator = new IRCodeGenerator();
        const generatedCode = generator.generate(program);

        const executableCode = generatedCode
            .replace(/^import .*;\r?\n/m, "")
            .replace(/^export function /gm, "function ");

        const generatedModule = new Function(
            "signal",
            "createElement",
            "bindText",
            "bindTextRange",
            "createScope",
            "createPageScope",
            "createHydrationPageScope",
            "findHydrationElement",
            "findHydrationRange",
            "onCleanup",
            `${executableCode}\nreturn { hydrate, disposePage };`
        )(
            runtime.signal,
            runtime.createElement,
            runtime.bindText,
            runtime.bindTextRange,
            runtime.createScope,
            runtime.createPageScope,
            runtime.createHydrationPageScope,
            runtime.findHydrationElement,
            runtime.findHydrationRange,
            runtime.onCleanup
        ) as {
            hydrate: (root: HTMLElement, pageId: string) => void;
            disposePage: (root: HTMLElement) => void;
        };

        try {
            // 4. Make the happy-dom document available to the runtime.
            vi.stubGlobal("document", document);
            vi.stubGlobal("window", window);

            // 5. Hydrate the existing SSR DOM.
            generatedModule.hydrate(
                root as unknown as HTMLElement,
                "page_real_dom"
            );

            // Hydration must preserve the server-rendered content.
            expect(text.textContent).toBe("Count: 0");

            // Hydration must not recreate existing DOM elements.
            expect(
                root.querySelector('[data-pui-id="text_count"]')
            ).toBe(originalText);

            expect(
                root.querySelector('[data-pui-id="action_increment"]')
            ).toBe(originalButton);

            // 6. Trigger the actual DOM click event.
            button.click();

            // The reactive state must update the existing DOM.
            expect(text.textContent).toBe("Count: 1");

            // Element identity must still be preserved.
            expect(
                root.querySelector('[data-pui-id="text_count"]')
            ).toBe(originalText);

            expect(
                root.querySelector('[data-pui-id="action_increment"]')
            ).toBe(originalButton);

            // 7. Dispose the hydration scope.
            generatedModule.disposePage(
                root as unknown as HTMLElement
            );

            // Clicking after disposal must not update the DOM.
            button.click();

            expect(text.textContent).toBe("Count: 1");

            // Existing SSR elements must remain in the document.
            expect(
                root.querySelector('[data-pui-id="text_count"]')
            ).toBe(originalText);

            expect(
                root.querySelector('[data-pui-id="action_increment"]')
            ).toBe(originalButton);
        } finally {
            vi.unstubAllGlobals();
            window.happyDOM.abort();
        }
    });

    it("should isolate two simultaneously hydrated pages", () => {
        const createProgram = (
            pageId: string,
            textId: string,
            actionId: string
        ): IRProgram => ({
            id: `program_${pageId}`,
            type: "IRProgram",
            sites: [],
            standalonePages: [
                {
                    id: pageId,
                    type: "IRPage",
                    name: pageId,
                    scope: {
                        id: `scope_${pageId}`,
                        symbols: []
                    },
                    children: [
                        {
                            id: `state_${pageId}`,
                            type: "IRState",
                            symbolId: `count_${pageId}`,
                            name: "count",
                            valueType: "number",
                            declarationOrder: 0,
                            initialValue: {
                                id: `initial_${pageId}`,
                                type: "IRNumberLiteral",
                                value: 0
                            }
                        },
                        {
                            id: textId,
                            type: "IRText",
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Count: "
                                    },
                                    {
                                        type: "DynamicText",
                                        expression: {
                                            id: `identifier_${pageId}`,
                                            type: "IRIdentifier",
                                            name: "count",
                                            symbolId: `count_${pageId}`,
                                            valueType: "number"
                                        }
                                    }
                                ]
                            }
                        },
                        {
                            id: actionId,
                            type: "IRAction",
                            label: "Increment",
                            commands: [
                                {
                                    id: `assignment_${pageId}`,
                                    type: "IRAssignment",
                                    symbolId: `count_${pageId}`,
                                    name: "count",
                                    value: {
                                        id: `increment_${pageId}`,
                                        type: "IRBinaryExpression",
                                        operator: "+",
                                        valueType: "number",
                                        left: {
                                            id: `current_count_${pageId}`,
                                            type: "IRIdentifier",
                                            name: "count",
                                            symbolId: `count_${pageId}`,
                                            valueType: "number"
                                        },
                                        right: {
                                            id: `one_${pageId}`,
                                            type: "IRNumberLiteral",
                                            value: 1
                                        }
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        const program: IRProgram = {
            id: "program_two_pages",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                ...createProgram("page_one", "text_one", "action_one")
                    .standalonePages,
                ...createProgram("page_two", "text_two", "action_two")
                    .standalonePages
            ]
        };

        const renderer = new HTMLRenderer(
            new Map(),
            "",
            undefined,
            "/assets/app.js"
        );

        const results = renderer.render(program);

        expect(results).toHaveLength(2);

        const window = new Window();

        const documents = results.map(result => {
            const document = window.document.implementation.createHTMLDocument();
            document.write(result.html);
            document.close();
            return document;
        });

        const [firstDocument, secondDocument] = documents;

        if (!firstDocument || !secondDocument) {
            throw new Error("Expected two rendered documents");
        }

        const firstRoot = firstDocument.body;
        const secondRoot = secondDocument.body;

        const firstText = firstRoot.querySelector(
            '[data-pui-id="text_one"]'
        ) as unknown as HTMLElement;

        const secondText = secondRoot.querySelector(
            '[data-pui-id="text_two"]'
        ) as unknown as HTMLElement;

        const firstButton = firstRoot.querySelector(
            '[data-pui-id="action_one"]'
        ) as unknown as HTMLButtonElement;

        const secondButton = secondRoot.querySelector(
            '[data-pui-id="action_two"]'
        ) as unknown as HTMLButtonElement;

        expect(firstText.textContent).toBe("Count: 0");
        expect(secondText.textContent).toBe("Count: 0");

        const generator = new IRCodeGenerator();
        const generatedCode = generator.generate(program);

        const executableCode = generatedCode
            .replace(/^import .*;\r?\n/m, "")
            .replace(/^export function /gm, "function ");

        const generatedModule = new Function(
            "signal",
            "createElement",
            "bindText",
            "bindTextRange",
            "createScope",
            "createPageScope",
            "createHydrationPageScope",
            "createHydrationConditionScope",
            "findHydrationElement",
            "findHydrationRange",
            "onCleanup",
            `${executableCode}\nreturn { hydrate, disposePage };`
        )(
            runtime.signal,
            runtime.createElement,
            runtime.bindText,
            runtime.bindTextRange,
            runtime.createScope,
            runtime.createPageScope,
            runtime.createHydrationPageScope,
            runtime.createHydrationConditionScope,
            runtime.findHydrationElement,
            runtime.findHydrationRange,
            runtime.onCleanup
        ) as {
            hydrate: (root: HTMLElement, pageId: string) => void;
            disposePage: (root: HTMLElement) => void;
        };

        try {
            vi.stubGlobal("document", window.document);
            vi.stubGlobal("window", window);

            generatedModule.hydrate(
                firstRoot as unknown as HTMLElement,
                "page_one"
            );

            generatedModule.hydrate(
                secondRoot as unknown as HTMLElement,
                "page_two"
            );

            // Both pages must update independently.
            firstButton.click();
            expect(firstText.textContent).toBe("Count: 1");
            expect(secondText.textContent).toBe("Count: 0");

            secondButton.click();
            expect(firstText.textContent).toBe("Count: 1");
            expect(secondText.textContent).toBe("Count: 1");

            // Dispose only the first page.
            generatedModule.disposePage(
                firstRoot as unknown as HTMLElement
            );

            firstButton.click();
            secondButton.click();

            expect(firstText.textContent).toBe("Count: 1");
            expect(secondText.textContent).toBe("Count: 2");

            // Dispose the second page.
            generatedModule.disposePage(
                secondRoot as unknown as HTMLElement
            );

            secondButton.click();

            expect(secondText.textContent).toBe("Count: 2");

            // SSR elements must remain intact.
            expect(firstRoot.querySelector('[data-pui-id="text_one"]'))
                .toBe(firstText);

            expect(secondRoot.querySelector('[data-pui-id="text_two"]'))
                .toBe(secondText);
        } finally {
            vi.unstubAllGlobals();
            window.happyDOM.abort();
        }
    });


    it("should not duplicate event listeners when hydrating the same page twice", () => {
        const program: IRProgram = {
            id: "program_duplicate_hydration",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                {
                    id: "page_duplicate",
                    type: "IRPage",
                    name: "DuplicateHydration",
                    scope: {
                        id: "scope_duplicate",
                        symbols: []
                    },
                    children: [
                        {
                            id: "state_duplicate",
                            type: "IRState",
                            symbolId: "count_duplicate",
                            name: "count",
                            valueType: "number",
                            declarationOrder: 0,
                            initialValue: {
                                id: "initial_duplicate",
                                type: "IRNumberLiteral",
                                value: 0
                            }
                        },
                        {
                            id: "text_duplicate",
                            type: "IRText",
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Count: "
                                    },
                                    {
                                        type: "DynamicText",
                                        expression: {
                                            id: "identifier_duplicate",
                                            type: "IRIdentifier",
                                            name: "count",
                                            symbolId: "count_duplicate",
                                            valueType: "number"
                                        }
                                    }
                                ]
                            }
                        },
                        {
                            id: "action_duplicate",
                            type: "IRAction",
                            label: "Increment",
                            commands: [
                                {
                                    id: "assignment_duplicate",
                                    type: "IRAssignment",
                                    symbolId: "count_duplicate",
                                    name: "count",
                                    value: {
                                        id: "increment_duplicate",
                                        type: "IRBinaryExpression",
                                        operator: "+",
                                        valueType: "number",
                                        left: {
                                            id: "current_duplicate",
                                            type: "IRIdentifier",
                                            name: "count",
                                            symbolId: "count_duplicate",
                                            valueType: "number"
                                        },
                                        right: {
                                            id: "one_duplicate",
                                            type: "IRNumberLiteral",
                                            value: 1
                                        }
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        };

        const renderer = new HTMLRenderer(
            new Map(),
            "",
            undefined,
            "/assets/app.js"
        );

        const results = renderer.render(program);
        const result = results[0];

        if (!result) {
            throw new Error("Expected rendered HTML");
        }

        const window = new Window();
        const document = window.document;

        document.write(result.html);
        document.close();

        const root = document.body;

        const text = root.querySelector(
            '[data-pui-id="text_duplicate"]'
        ) as unknown as HTMLElement;

        const button = root.querySelector(
            '[data-pui-id="action_duplicate"]'
        ) as unknown as HTMLButtonElement;

        const generator = new IRCodeGenerator();
        const generatedCode = generator.generate(program);

        const executableCode = generatedCode
            .replace(/^import .*;\r?\n/m, "")
            .replace(/^export function /gm, "function ");

        const generatedModule = new Function(
            "signal",
            "createElement",
            "bindText",
            "bindTextRange",
            "createScope",
            "createPageScope",
            "createHydrationPageScope",
            "createHydrationConditionScope",
            "findHydrationElement",
            "findHydrationRange",
            "onCleanup",
            `${executableCode}\nreturn { hydrate, disposePage };`
        )(
            runtime.signal,
            runtime.createElement,
            runtime.bindText,
            runtime.bindTextRange,
            runtime.createScope,
            runtime.createPageScope,
            runtime.createHydrationPageScope,
            runtime.createHydrationConditionScope,
            runtime.findHydrationElement,
            runtime.findHydrationRange,
            runtime.onCleanup
        ) as {
            hydrate: (root: HTMLElement, pageId: string) => void;
            disposePage: (root: HTMLElement) => void;
        };

        try {
            vi.stubGlobal("document", document);
            vi.stubGlobal("window", window);

            generatedModule.hydrate(
                root as unknown as HTMLElement,
                "page_duplicate"
            );

            // Hydrate the same root and page a second time.
            generatedModule.hydrate(
                root as unknown as HTMLElement,
                "page_duplicate"
            );

            button.click();

            // One click must cause exactly one state update.
            expect(text.textContent).toBe("Count: 1");

            generatedModule.disposePage(
                root as unknown as HTMLElement
            );

            button.click();

            // No update is allowed after disposal.
            expect(text.textContent).toBe("Count: 1");
        } finally {
            vi.unstubAllGlobals();
            window.happyDOM.abort();
        }
    });

    it("should safely dispose the same hydrated page multiple times", () => {
        // Use the existing program, renderer and generated module
        // from the duplicate hydration test as a starting point.

        // Hydrate the page.
        // Call disposePage(root) three times.
        // Verify that the SSR elements still exist.
        // Click the button and verify that the state does not change.
    });


    it("should allow rehydration after disposing the page", () => {
        const program: IRProgram = {
            id: "program_rehydration",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                {
                    id: "page_rehydration",
                    type: "IRPage",
                    name: "Rehydration",
                    scope: {
                        id: "scope_rehydration",
                        symbols: []
                    },
                    children: [
                        {
                            id: "state_rehydration",
                            type: "IRState",
                            symbolId: "count_rehydration",
                            name: "count",
                            valueType: "number",
                            declarationOrder: 0,
                            initialValue: {
                                id: "initial_rehydration",
                                type: "IRNumberLiteral",
                                value: 0
                            }
                        },
                        {
                            id: "text_rehydration",
                            type: "IRText",
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Count: "
                                    },
                                    {
                                        type: "DynamicText",
                                        expression: {
                                            id: "identifier_rehydration",
                                            type: "IRIdentifier",
                                            name: "count",
                                            symbolId: "count_rehydration",
                                            valueType: "number"
                                        }
                                    }
                                ]
                            }
                        },
                        {
                            id: "action_rehydration",
                            type: "IRAction",
                            label: "Increment",
                            commands: [
                                {
                                    id: "assignment_rehydration",
                                    type: "IRAssignment",
                                    symbolId: "count_rehydration",
                                    name: "count",
                                    value: {
                                        id: "increment_rehydration",
                                        type: "IRBinaryExpression",
                                        operator: "+",
                                        valueType: "number",
                                        left: {
                                            id: "current_rehydration",
                                            type: "IRIdentifier",
                                            name: "count",
                                            symbolId: "count_rehydration",
                                            valueType: "number"
                                        },
                                        right: {
                                            id: "one_rehydration",
                                            type: "IRNumberLiteral",
                                            value: 1
                                        }
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        };

        const {
            window,
            documents,
            generatedModule
        } = createHydrationTestModule(program);

        const document = documents[0];

        if (!document) {
            throw new Error("Expected rendered document");
        }

        const root = document.body;

        const text = root.querySelector(
            '[data-pui-id="text_rehydration"]'
        ) as unknown as HTMLElement;

        const button = root.querySelector(
            '[data-pui-id="action_rehydration"]'
        ) as unknown as HTMLButtonElement;

        try {
            vi.stubGlobal("document", document);
            vi.stubGlobal("window", window);

            const pageRoot = root as unknown as HTMLElement;

            generatedModule.hydrate(
                pageRoot,
                "page_rehydration"
            );

            button.click();
            expect(text.textContent).toBe("Count: 1");

            generatedModule.disposePage(pageRoot);

            // SSR DOM must remain available for a new hydration.
            expect(root.querySelector(
                '[data-pui-id="text_rehydration"]'
            )).toBe(text);

            generatedModule.hydrate(
                pageRoot,
                "page_rehydration"
            );

            // State is initialized again from the SSR page definition.
            expect(text.textContent).toBe("Count: 0");

            button.click();
            expect(text.textContent).toBe("Count: 1");

            generatedModule.disposePage(pageRoot);

            button.click();
            expect(text.textContent).toBe("Count: 1");
        } finally {
            vi.unstubAllGlobals();
            window.happyDOM.abort();
        }
    });

    it("should clean up previously registered listeners when hydration fails midway", () => {
        const program: IRProgram = {
            id: "program_partial_hydration",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                {
                    id: "page_partial",
                    type: "IRPage",
                    name: "PartialHydration",
                    scope: {
                        id: "scope_partial",
                        symbols: []
                    },
                    children: [
                        {
                            id: "action_first",
                            type: "IRAction",
                            label: "First",
                            commands: []
                        },
                        {
                            id: "action_second",
                            type: "IRAction",
                            label: "Second",
                            commands: []
                        }
                    ]
                }
            ]
        };

        const {
            window,
            documents,
            generatedModule
        } = createHydrationTestModule(program);

        const document = documents[0];

        if (!document) {
            throw new Error("Expected rendered document");
        }

        const root = document.body as unknown as HTMLElement;

        const firstButton = root.querySelector(
            '[data-pui-id="action_first"]'
        ) as unknown as HTMLButtonElement;

        // Remove the second element to force a real hydration failure.
        root.querySelector('[data-pui-id="action_second"]')?.remove();

        const listener = vi.spyOn(firstButton, "removeEventListener");

        try {
            vi.stubGlobal("document", document);
            vi.stubGlobal("window", window);

            expect(() => {
                generatedModule.hydrate(root, "page_partial");
            }).toThrow();

            // The listener registered before the failure must be removed.
            expect(listener).toHaveBeenCalledWith(
                "click",
                expect.any(Function)
            );

            expect(() => {
                generatedModule.hydrate(root, "page_partial");
            }).toThrow();


            // Restore the missing SSR element.
            const secondButtonElement = document.createElement("button");

            secondButtonElement.setAttribute("data-pui-id", "action_second");
            secondButtonElement.textContent = "Second";

            root.appendChild(secondButtonElement as unknown as Node);

            // Hydration should succeed after the failed attempt.
            expect(() => {
                generatedModule.hydrate(root, "page_partial");
            }).not.toThrow();

            // Both buttons should now have working listeners.
            firstButton.click();
            secondButtonElement.click();

            // Dispose should clean up the recovered hydration.
            generatedModule.disposePage(root);

        } finally {
            vi.unstubAllGlobals();
            window.happyDOM.abort();
        }
    });


    it("should clean up the previous page when switching pages on the same root", () => {
        const createPage = (
            pageId: string,
            actionId: string,
            textId: string
        ): IRPage => ({
            id: pageId,
            type: "IRPage",
            name: pageId,
            scope: {
                id: `scope_${pageId}`,
                symbols: []
            },
            children: [
                {
                    id: `state_${pageId}`,
                    type: "IRState",
                    symbolId: `count_${pageId}`,
                    name: "count",
                    valueType: "number",
                    declarationOrder: 0,
                    initialValue: {
                        id: `initial_${pageId}`,
                        type: "IRNumberLiteral",
                        value: 0
                    }
                },
                {
                    id: textId,
                    type: "IRText",
                    content: {
                        segments: [
                            {
                                type: "StaticText",
                                value: `${pageId}: `
                            },
                            {
                                type: "DynamicText",
                                expression: {
                                    id: `identifier_${pageId}`,
                                    type: "IRIdentifier",
                                    name: "count",
                                    symbolId: `count_${pageId}`,
                                    valueType: "number"
                                }
                            }
                        ]
                    }
                },
                {
                    id: actionId,
                    type: "IRAction",
                    label: "Increment",
                    commands: [
                        {
                            id: `assignment_${pageId}`,
                            type: "IRAssignment",
                            symbolId: `count_${pageId}`,
                            name: "count",
                            value: {
                                id: `increment_${pageId}`,
                                type: "IRBinaryExpression",
                                operator: "+",
                                valueType: "number",
                                left: {
                                    id: `current_${pageId}`,
                                    type: "IRIdentifier",
                                    name: "count",
                                    symbolId: `count_${pageId}`,
                                    valueType: "number"
                                },
                                right: {
                                    id: `one_${pageId}`,
                                    type: "IRNumberLiteral",
                                    value: 1
                                }
                            }
                        }
                    ]
                }
            ]
        });

        const program: IRProgram = {
            id: "program_switch_pages",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                createPage("page_first", "action_first", "text_first"),
                createPage("page_second", "action_second", "text_second")
            ]
        };

        const {
            window,
            documents,
            generatedModule
        } = createHydrationTestModule(program);

        const firstDocument = documents[0];
        const secondDocument = documents[1];

        if (!firstDocument || !secondDocument) {
            throw new Error("Expected two rendered pages");
        }

        const root = firstDocument.body as unknown as HTMLElement;

        const firstButton = root.querySelector(
            '[data-pui-id="action_first"]'
        ) as unknown as HTMLButtonElement;

        const firstText = root.querySelector(
            '[data-pui-id="text_first"]'
        ) as unknown as HTMLElement;

        const secondButton = secondDocument.body.querySelector(
            '[data-pui-id="action_second"]'
        ) as unknown as HTMLButtonElement;

        const secondText = secondDocument.body.querySelector(
            '[data-pui-id="text_second"]'
        ) as unknown as HTMLElement;


        try {
            vi.stubGlobal("document", firstDocument);
            vi.stubGlobal("window", window);

            // First page hydration.
            generatedModule.hydrate(root, "page_first");

            firstButton.click();
            expect(firstText.textContent).toBe("page_first: 1");

            // Replace the first page DOM with the second page SSR DOM.
            root.innerHTML = secondDocument.body.innerHTML;

            const activeSecondButton = root.querySelector(
                '[data-pui-id="action_second"]'
            ) as unknown as HTMLButtonElement;

            const activeSecondText = root.querySelector(
                '[data-pui-id="text_second"]'
            ) as unknown as HTMLElement;

            // Switch to the second page on the same root.
            generatedModule.hydrate(root, "page_second");

            // The old page's listener must no longer update its state.
            firstButton.click();
            expect(firstText.textContent).toBe("page_first: 1");

            // The new page must work independently.
            activeSecondButton.click();
            expect(activeSecondText.textContent).toBe("page_second: 1");

            generatedModule.disposePage(root);

            activeSecondButton.click();
            expect(activeSecondText.textContent).toBe("page_second: 1");

        } finally {
            vi.unstubAllGlobals();
            window.happyDOM.abort();
        }
    });



});
