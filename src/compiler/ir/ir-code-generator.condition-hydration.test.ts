
import { describe, it, expect, vi } from "vitest";
import { IRCodeGenerator } from "./ir-code-generator";
import * as runtime from "../../runtime";

class MockNode {
    nodeType: number;
    parentNode: MockNode | null = null;
    childNodes: MockNode[] = [];

    constructor(nodeType: number) {
        this.nodeType = nodeType;
    }

    get firstChild(): MockNode | null {
        return this.childNodes[0] ?? null;
    }

    get nextSibling(): MockNode | null {
        if (!this.parentNode) return null;

        const siblings = this.parentNode.childNodes;
        const index = siblings.indexOf(this);

        return siblings[index + 1] ?? null;
    }

    appendChild<T extends MockNode>(child: T): T {
        if (child.nodeType === 11) {
            for (const item of [...child.childNodes]) {
                this.appendChild(item);
            }
            return child;
        }

        if (child.parentNode) {
            child.parentNode.removeChild(child);
        }

        child.parentNode = this;
        this.childNodes.push(child);

        return child;
    }

    insertBefore<T extends MockNode>(
        child: T,
        reference: MockNode | null
    ): T {
        if (child.nodeType === 11) {
            for (const item of [...child.childNodes]) {
                this.insertBefore(item, reference);
            }
            return child;
        }

        if (child.parentNode) {
            child.parentNode.removeChild(child);
        }

        const index = reference
            ? this.childNodes.indexOf(reference)
            : -1;

        child.parentNode = this;

        if (index === -1) {
            this.childNodes.push(child);
        } else {
            this.childNodes.splice(index, 0, child);
        }

        return child;
    }

    removeChild<T extends MockNode>(child: T): T {
        const index = this.childNodes.indexOf(child);

        if (index === -1) {
            throw new Error("Node is not a child");
        }

        this.childNodes.splice(index, 1);
        child.parentNode = null;

        return child;
    }
}

class MockComment extends MockNode {
    constructor(public data: string) {
        super(8);
    }
}

class MockText extends MockNode {
    constructor(public data: string) {
        super(3);
    }

    get textContent(): string {
        return this.data;
    }
}

class MockDocumentFragment extends MockNode {
    constructor() {
        super(11);
    }
}

class MockElement extends MockNode {
    tagName: string;
    attributes: Record<string, string> = {};

    private listeners = new Map<string, EventListener>();
    private ownText = "";

    constructor(tagName: string) {
        super(1);
        this.tagName = tagName.toUpperCase();
    }

    get textContent(): string {
        if (this.childNodes.length) {
            return this.childNodes
                .map(node => {
                    if (node instanceof MockElement) {
                        return node.textContent;
                    }

                    if (node instanceof MockText) {
                        return node.data;
                    }

                    return "";
                })
                .join("");
        }

        return this.ownText;
    }

    set textContent(value: string) {
        this.childNodes = [];
        this.ownText = value;
    }

    setAttribute(name: string, value: string): void {
        this.attributes[name] = value;
    }

    getAttribute(name: string): string | null {
        return this.attributes[name] ?? null;
    }

    addEventListener(event: string, handler: EventListener): void {
        this.listeners.set(event, handler);
    }

    removeEventListener(event: string, handler: EventListener): void {
        if (this.listeners.get(event) === handler) {
            this.listeners.delete(event);
        }
    }

    click(): void {
        this.listeners.get("click")?.call(
            this,
            { type: "click" } as Event
        );
    }

    querySelectorAll<T extends Element = Element>(
        selector: string
    ): NodeListOf<T> {
        const matches: MockElement[] = [];

        const visit = (node: MockNode): void => {
            if (
                node instanceof MockElement &&
                selector === "[data-pui-id]" &&
                node.getAttribute("data-pui-id") !== null
            ) {
                matches.push(node);
            }

            for (const child of node.childNodes) {
                visit(child);
            }
        };

        for (const child of this.childNodes) {
            visit(child);
        }

        return matches as unknown as NodeListOf<T>;
    }
}

function installMockDocument(): void {
    vi.stubGlobal("document", {
        createElement: (tag: string) => new MockElement(tag),
        createComment: (data: string) => new MockComment(data),
        createTextNode: (data: string) => new MockText(data),
        createDocumentFragment: () => new MockDocumentFragment()
    });
}

function createGeneratedModule(initiallyVisible = false) {
    const generator = new IRCodeGenerator();

    const generatedCode = generator.generate({
        id: "program_condition_hydration",
        type: "IRProgram",
        sites: [],
        standalonePages: [
            {
                id: "page_condition_hydration",
                type: "IRPage",
                name: "ConditionHydration",
                scope: {
                    id: "scope_condition_hydration",
                    symbols: []
                },
                children: [
                    {
                        id: "state_visible",
                        type: "IRState",
                        symbolId: "visible_symbol",
                        name: "visible",
                        valueType: "boolean",
                        declarationOrder: 0,
                        initialValue: {
                            id: "initial_visible",
                            type: "IRBooleanLiteral",
                            value: initiallyVisible
                        }
                    },
                    {
                        id: "condition_content",
                        type: "IRCondition",
                        expression: {
                            id: "visible_identifier",
                            type: "IRIdentifier",
                            name: "visible",
                            symbolId: "visible_symbol",
                            valueType: "boolean"
                        },
                        children: [
                            {
                                id: "conditional_heading",
                                type: "IRHeading",
                                level: 1,
                                content: {
                                    segments: [
                                        {
                                            type: "StaticText",
                                            value: "Conditional content"
                                        }
                                    ]
                                }
                            }
                        ]
                    },
                    {
                        id: "action_show",
                        type: "IRAction",
                        label: "Show",
                        commands: [
                            {
                                id: "assignment_show",
                                type: "IRAssignment",
                                symbolId: "visible_symbol",
                                name: "visible",
                                value: {
                                    id: "value_true",
                                    type: "IRBooleanLiteral",
                                    value: true
                                }
                            }
                        ]
                    },
                    {
                        id: "action_hide",
                        type: "IRAction",
                        label: "Hide",
                        commands: [
                            {
                                id: "assignment_hide",
                                type: "IRAssignment",
                                symbolId: "visible_symbol",
                                name: "visible",
                                value: {
                                    id: "value_false",
                                    type: "IRBooleanLiteral",
                                    value: false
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

    return new Function(
        "signal",
        "createElement",
        "bindText",
        "bindTextRange",
        "createScope",
        "createPageScope",
        "createHydrationPageScope",
        "findHydrationElement",
        "findHydrationRange",
        "createHydrationConditionScope",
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
        runtime.createHydrationConditionScope,
        runtime.onCleanup
    ) as {
        hydrate: (root: HTMLElement, pageId: string) => void;
        disposePage: (root: HTMLElement) => void;
    };
}

function createSSRRoot(initiallyVisible: boolean) {
    const root = new MockElement("main");

    root.appendChild(
        new MockComment("pui:condition:condition_content:start")
    );

    let originalHeading: MockElement | null = null;

    if (initiallyVisible) {
        originalHeading = new MockElement("h1");
        originalHeading.setAttribute(
            "data-pui-id",
            "conditional_heading"
        );
        originalHeading.textContent = "Conditional content";

        root.appendChild(originalHeading);
    }

    root.appendChild(
        new MockComment("pui:condition:condition_content:end")
    );

    const showButton = new MockElement("button");
    showButton.setAttribute("data-pui-id", "action_show");
    showButton.textContent = "Show";

    const hideButton = new MockElement("button");
    hideButton.setAttribute("data-pui-id", "action_hide");
    hideButton.textContent = "Hide";

    root.appendChild(showButton);
    root.appendChild(hideButton);

    return {
        root,
        showButton,
        hideButton,
        originalHeading
    };
}

describe("pakpourUI Conditional Hydration", () => {
    it("should render and remove conditional content reactively", () => {
        installMockDocument();

        try {
            const generatedModule = createGeneratedModule();

            const {
                root,
                showButton,
                hideButton
            } = createSSRRoot(false);

            generatedModule.hydrate(
                root as unknown as HTMLElement,
                "page_condition_hydration"
            );

            // Initially false: no conditional heading.
            expect(
                root.childNodes.filter(
                    node => node instanceof MockElement &&
                        node.tagName === "H1"
                )
            ).toHaveLength(0);

            // false -> true
            showButton.click();

            let headings = root.childNodes.filter(
                node => node instanceof MockElement &&
                    node.tagName === "H1"
            ) as MockElement[];

            expect(headings).toHaveLength(1);
            expect(headings[0]?.textContent).toBe(
                "Conditional content"
            );

            const firstHeading = headings[0];

            // true -> false
            hideButton.click();

            headings = root.childNodes.filter(
                node => node instanceof MockElement &&
                    node.tagName === "H1"
            ) as MockElement[];

            expect(headings).toHaveLength(0);
            expect(firstHeading?.parentNode).toBeNull();

            // false -> true again
            showButton.click();

            headings = root.childNodes.filter(
                node => node instanceof MockElement &&
                    node.tagName === "H1"
            ) as MockElement[];

            expect(headings).toHaveLength(1);
            expect(headings[0]).not.toBe(firstHeading);

            generatedModule.disposePage(
                root as unknown as HTMLElement
            );

            // Disposal should clean the conditional scope.
            expect(
                root.childNodes.filter(
                    node => node instanceof MockElement &&
                        node.tagName === "H1"
                )
            ).toHaveLength(0);

            // Actions must no longer change the DOM after disposal.
            showButton.click();

            expect(
                root.childNodes.filter(
                    node => node instanceof MockElement &&
                        node.tagName === "H1"
                )
            ).toHaveLength(0);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it("should hydrate existing SSR content when the condition starts true", () => {
        installMockDocument();

        try {
            const generatedModule = createGeneratedModule(true);

            const {
                root,
                hideButton,
                originalHeading
            } = createSSRRoot(true);

            generatedModule.hydrate(
                root as unknown as HTMLElement,
                "page_condition_hydration"
            );

            const headings = root.childNodes.filter(
                node => node instanceof MockElement &&
                    node.tagName === "H1"
            );

            // Existing SSR element must be preserved.
            expect(headings).toHaveLength(1);
            expect(headings[0]).toBe(originalHeading);

            // true -> false
            hideButton.click();

            expect(
                root.childNodes.filter(
                    node => node instanceof MockElement &&
                        node.tagName === "H1"
                )
            ).toHaveLength(0);

            generatedModule.disposePage(
                root as unknown as HTMLElement
            );
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
