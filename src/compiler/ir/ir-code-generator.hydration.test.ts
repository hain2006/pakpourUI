
import { describe, it, expect, vi } from "vitest";
import { IRCodeGenerator } from "./ir-code-generator";
import * as runtime from "../../runtime";

class MockElement {
    tagName: string;
    attributes: Record<string, string> = {};
    children: MockElement[] = [];
    parentNode: MockElement | null = null;
    textContent = "";

    private eventListeners = new Map<string, EventListener>();

    addEventListener(event: string, handler: EventListener): void {
        this.eventListeners.set(event, handler);
    }

    removeEventListener(event: string, handler: EventListener): void {
        if (this.eventListeners.get(event) === handler) {
            this.eventListeners.delete(event);
        }
    }

    click(): void {
        this.eventListeners.get("click")?.call(
            this,
            { type: "click" } as Event
        );
    }

    constructor(tagName: string) {
        this.tagName = tagName.toUpperCase();
    }

    setAttribute(name: string, value: string): void {
        this.attributes[name] = value;
    }

    getAttribute(name: string): string | null {
        return this.attributes[name] ?? null;
    }

    appendChild(child: MockElement): MockElement {
        child.parentNode = this;
        this.children.push(child);
        return child;
    }

    querySelectorAll<T extends Element = Element>(
        selector: string
    ): NodeListOf<T> {
        const matches: MockElement[] = [];

        const visit = (element: MockElement): void => {
            if (
                selector === "[data-pui-id]" &&
                element.getAttribute("data-pui-id") !== null
            ) {
                matches.push(element);
            }

            for (const child of element.children) {
                visit(child);
            }
        };

        for (const child of this.children) {
            visit(child);
        }

        return matches as unknown as NodeListOf<T>;
    }
}

describe("pakpourUI Hydration Integration", () => {
    it("should hydrate existing SSR elements without recreating them", () => {
        const generator = new IRCodeGenerator();

        const generatedCode = generator.generate({
            id: "program_hydration_integration",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                {
                    id: "page_hydration_integration",
                    type: "IRPage",
                    name: "HydrationIntegration",
                    scope: {
                        id: "scope_hydration_integration",
                        symbols: []
                    },
                    children: [
                        {
                            id: "heading_ssr",
                            type: "IRHeading",
                            level: 1,
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Hello from SSR"
                                    }
                                ]
                            }
                        },
                        {
                            id: "paragraph_ssr",
                            type: "IRParagraph",
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "SSR paragraph"
                                    }
                                ]
                            }
                        }
                    ]
                }
            ]
        });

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

        // Simulate HTML already rendered by the server.
        const root = new MockElement("main");

        const heading = new MockElement("h1");
        heading.setAttribute("data-pui-id", "heading_ssr");
        heading.textContent = "Hello from SSR";

        const paragraph = new MockElement("p");
        paragraph.setAttribute("data-pui-id", "paragraph_ssr");
        paragraph.textContent = "SSR paragraph";

        root.appendChild(heading);
        root.appendChild(paragraph);

        const originalHeading = heading;
        const originalParagraph = paragraph;

        // Run actual generated hydration code.
        generatedModule.hydrate(
            root as unknown as HTMLElement,
            "page_hydration_integration"
        );

        // Existing SSR elements must remain unchanged by identity.
        expect(root.children).toHaveLength(2);
        expect(root.children[0]).toBe(originalHeading);
        expect(root.children[1]).toBe(originalParagraph);

        // Hydration must preserve the existing content.
        expect(heading.textContent).toBe("Hello from SSR");
        expect(paragraph.textContent).toBe("SSR paragraph");

        generatedModule.disposePage(
            root as unknown as HTMLElement
        );
    });

    it("should update hydrated SSR text reactively and clean up after disposal", () => {
        const generator = new IRCodeGenerator();

        const generatedCode = generator.generate({
            id: "program_hydration_reactive",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                {
                    id: "page_hydration_reactive",
                    type: "IRPage",
                    name: "ReactiveHydration",
                    scope: {
                        id: "scope_hydration_reactive",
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
        });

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

        vi.stubGlobal("document", {
            createElement: (tag: string) => new MockElement(tag)
        });

        try {
            // Simulate existing server-rendered HTML.
            const root = new MockElement("main");

            const text = new MockElement("span");
            text.setAttribute("data-pui-id", "text_count");
            text.textContent = "Count: 0";

            const button = new MockElement("button");
            button.setAttribute("data-pui-id", "action_increment");
            button.textContent = "Increment";

            root.appendChild(text);
            root.appendChild(button);

            const originalText = text;
            const originalButton = button;

            // Hydrate the existing SSR DOM.
            generatedModule.hydrate(
                root as unknown as HTMLElement,
                "page_hydration_reactive"
            );

            expect(text.textContent).toBe("Count: 0");

            // Trigger the generated action.
            button.click();

            // Signal should update the existing text node's element.
            expect(text.textContent).toBe("Count: 1");

            // Hydration must not replace existing elements.
            expect(root.children[0]).toBe(originalText);
            expect(root.children[1]).toBe(originalButton);

            // Dispose the hydration scope.
            generatedModule.disposePage(
                root as unknown as HTMLElement
            );

            // The event listener must have been removed.
            button.click();

            // State must no longer update the DOM.
            expect(text.textContent).toBe("Count: 1");

            // Existing SSR elements remain in place.
            expect(root.children).toHaveLength(2);
        } finally {
            vi.unstubAllGlobals();
        }
    });
    it("should update hydrated SSR text when an action changes state", () => {
        const generator = new IRCodeGenerator();

        const generatedCode = generator.generate({
            id: "program_reactive_hydration",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                {
                    id: "page_reactive_hydration",
                    type: "IRPage",
                    name: "ReactiveHydration",
                    scope: {
                        id: "scope_reactive_hydration",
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
                            id: "heading_count",
                            type: "IRHeading",
                            level: 1,
                            content: {
                                segments: [
                                    {
                                        type: "DynamicText",
                                        expression: {
                                            id: "identifier_count",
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
                                        id: "value_one",
                                        type: "IRNumberLiteral",
                                        value: 1
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        });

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
            `${executableCode}
        return { hydrate, disposePage };`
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
            hydrate: (
                root: HTMLElement,
                pageId: string
            ) => void;
            disposePage: (root: HTMLElement) => void;
        };

        // Simulate HTML already rendered by the server.
        const root = new MockElement("main");

        const heading = new MockElement("h1");
        heading.setAttribute("data-pui-id", "heading_count");
        heading.textContent = "0";

        const button = new MockElement("button");
        button.setAttribute("data-pui-id", "action_increment");
        button.textContent = "Increment";

        root.appendChild(heading);
        root.appendChild(button);

        const originalHeading = heading;
        const originalButton = button;

        // Hydrate existing SSR elements.
        generatedModule.hydrate(
            root as unknown as HTMLElement,
            "page_reactive_hydration"
        );

        // Initial reactive value must be reflected in the existing heading.
        expect(heading.textContent).toBe("0");

        // Existing DOM nodes must not be replaced.
        expect(root.children).toHaveLength(2);
        expect(root.children[0]).toBe(originalHeading);
        expect(root.children[1]).toBe(originalButton);

        // Trigger the hydrated action.
        button.click();

        // State changes from 0 to 1 and updates the existing heading.
        expect(heading.textContent).toBe("1");

        // Hydration must not recreate DOM nodes.
        expect(root.children).toHaveLength(2);
        expect(root.children[0]).toBe(originalHeading);
        expect(root.children[1]).toBe(originalButton);

        // Dispose all reactive effects and event listeners.
        generatedModule.disposePage(
            root as unknown as HTMLElement
        );

        // Clicking after disposal must not update the state or DOM.
        button.click();

        expect(heading.textContent).toBe("1");
    });
    it("should reject unknown page IDs before creating hydration scope", () => {
        const generator = new IRCodeGenerator();

        const generatedCode = generator.generate({
            id: "program_invalid_page",
            type: "IRProgram",
            sites: [],
            standalonePages: [
                {
                    id: "valid_page",
                    type: "IRPage",
                    name: "ValidPage",
                    scope: {
                        id: "valid_scope",
                        symbols: []
                    },
                    children: []
                }
            ]
        });

        const executableCode = generatedCode
            .replace(/^import .*;\r?\n/m, "")
            .replace(/^export function /gm, "function ");

        const createHydrationPageScopeSpy = vi.fn(
            runtime.createHydrationPageScope
        );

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
            `${executableCode}
        return { hydrate, disposePage };`
        )(
            runtime.signal,
            runtime.createElement,
            runtime.bindText,
            runtime.bindTextRange,
            runtime.createScope,
            runtime.createPageScope,
            createHydrationPageScopeSpy,
            runtime.findHydrationElement,
            runtime.findHydrationRange,
            runtime.onCleanup
        ) as {
            hydrate: (
                root: HTMLElement,
                pageId: string
            ) => void;
            disposePage: (root: HTMLElement) => void;
        };

        const root = new MockElement("main");

        expect(() => {
            generatedModule.hydrate(
                root as unknown as HTMLElement,
                "unknown_page"
            );
        }).toThrow("Unknown page: unknown_page");

        expect(createHydrationPageScopeSpy).not.toHaveBeenCalled();
    });

});
