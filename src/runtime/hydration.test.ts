import { describe, it, expect } from "vitest";
import {
    findHydrationElement,
    findHydrationRange
} from "./hydration.js";

class MockNode {
    nodeType: number;
    parentNode: MockElement | null = null;

    constructor(nodeType: number) {
        this.nodeType = nodeType;
    }

    get firstChild(): MockNode | null {
        if (this instanceof MockElement) {
            return this.children[0] ?? null;
        }

        return null;
    }

    get nextSibling(): MockNode | null {
        if (!this.parentNode) return null;

        const siblings = this.parentNode.children;
        const index = siblings.indexOf(this);

        if (index === -1) return null;

        return siblings[index + 1] ?? null;
    }
}

class MockComment extends MockNode {
    data: string;

    constructor(data: string) {
        super(8);
        this.data = data;
    }
}

class MockElement extends MockNode {
    tagName: string;
    attributes: Record<string, string> = {};
    children: MockNode[] = [];

    constructor(tagName: string) {
        super(1);
        this.tagName = tagName.toUpperCase();
    }

    setAttribute(name: string, value: string): void {
        this.attributes[name] = value;
    }

    getAttribute(name: string): string | null {
        return this.attributes[name] ?? null;
    }

    appendChild(child: MockNode): MockNode {
        child.parentNode = this;
        this.children.push(child);
        return child;
    }

    querySelectorAll<T extends Element = Element>(
        selector: string
    ): NodeListOf<T> {
        const matches: MockElement[] = [];

        const visit = (node: MockNode): void => {
            if (!(node instanceof MockElement)) return;

            if (
                selector === "[data-pui-id]" &&
                node.getAttribute("data-pui-id") !== null
            ) {
                matches.push(node);
            }

            for (const child of node.children) {
                visit(child);
            }
        };

        for (const child of this.children) {
            visit(child);
        }

        return matches as unknown as NodeListOf<T>;
    }
}

function createElement(tagName: string): MockElement {
    return new MockElement(tagName);
}

function createComment(data: string): MockComment {
    return new MockComment(data);
}

function createRoot(): MockElement {
    return createElement("main");
}

describe("pakpourUI Hydration Runtime", () => {
    it("should find an existing SSR element by ID", () => {
        const root = createRoot();
        const heading = createElement("h1");

        heading.setAttribute("data-pui-id", "heading-1");
        root.appendChild(heading);

        const element = findHydrationElement(
            root as unknown as HTMLElement,
            "heading-1"
        );

        expect(element).toBe(heading);
        expect(element.tagName).toBe("H1");
    });

    it("should find the root element itself", () => {
        const root = createRoot();
        root.setAttribute("data-pui-id", "root-1");

        const element = findHydrationElement(
            root as unknown as HTMLElement,
            "root-1"
        );

        expect(element).toBe(root);
    });

    it("should throw when an element does not exist", () => {
        const root = createRoot();

        expect(() =>
            findHydrationElement(
                root as unknown as HTMLElement,
                "missing"
            )
        ).toThrow(/was not found/);
    });

    it("should reject duplicate element IDs", () => {
        const root = createRoot();

        const first = createElement("div");
        const second = createElement("span");

        first.setAttribute("data-pui-id", "duplicate");
        second.setAttribute("data-pui-id", "duplicate");

        root.appendChild(first);
        root.appendChild(second);

        expect(() =>
            findHydrationElement(
                root as unknown as HTMLElement,
                "duplicate"
            )
        ).toThrow(/Duplicate hydration element ID/);
    });

    it("should reject invalid element IDs", () => {
        const root = createRoot();

        expect(() =>
            findHydrationElement(
                root as unknown as HTMLElement,
                "invalid id!"
            )
        ).toThrow(/Invalid hydration element ID/);
    });

    it("should find text range anchors", () => {
        const root = createRoot();

        const start = createComment("pui:text:text-1:start");
        const end = createComment("pui:text:text-1:end");

        root.appendChild(start);
        root.appendChild(createElement("span"));
        root.appendChild(end);

        const range = findHydrationRange(
            root as unknown as Node,
            "text",
            "text-1"
        );

        expect(range.start).toBe(start);
        expect(range.end).toBe(end);
    });

    it("should find condition range anchors", () => {
        const root = createRoot();

        const start = createComment("pui:condition:condition-1:start");
        const end = createComment("pui:condition:condition-1:end");

        root.appendChild(start);
        root.appendChild(createElement("div"));
        root.appendChild(end);

        const range = findHydrationRange(
            root as unknown as Node,
            "condition",
            "condition-1"
        );

        expect(range.start).toBe(start);
        expect(range.end).toBe(end);
    });

    it("should find nested anchors", () => {
        const root = createRoot();
        const section = createElement("section");

        const start = createComment("pui:text:nested-1:start");
        const end = createComment("pui:text:nested-1:end");

        section.appendChild(start);
        section.appendChild(end);
        root.appendChild(section);

        const range = findHydrationRange(
            root as unknown as Node,
            "text",
            "nested-1"
        );

        expect(range.start).toBe(start);
        expect(range.end).toBe(end);
    });

    it("should reject missing anchors", () => {
        const root = createRoot();

        root.appendChild(
            createComment("pui:text:missing-1:start")
        );

        expect(() =>
            findHydrationRange(
                root as unknown as Node,
                "text",
                "missing-1"
            )
        ).toThrow(/Invalid or missing text hydration anchors/);
    });

    it("should reject anchors with different parents", () => {
        const root = createRoot();
        const firstParent = createElement("div");
        const secondParent = createElement("section");

        firstParent.appendChild(
            createComment("pui:text:split-1:start")
        );

        secondParent.appendChild(
            createComment("pui:text:split-1:end")
        );

        root.appendChild(firstParent);
        root.appendChild(secondParent);

        expect(() =>
            findHydrationRange(
                root as unknown as Node,
                "text",
                "split-1"
            )
        ).toThrow(/must share the same parent/);
    });

    it("should reject invalid marker IDs", () => {
        const root = createRoot();

        expect(() =>
            findHydrationRange(
                root as unknown as Node,
                "text",
                "invalid marker!"
            )
        ).toThrow(/Invalid hydration marker ID/);
    });

    it("should not modify existing DOM", () => {
        const root = createRoot();
        const start = createComment("pui:text:stable-1:start");
        const content = createElement("span");
        const end = createComment("pui:text:stable-1:end");

        root.appendChild(start);
        root.appendChild(content);
        root.appendChild(end);

        const originalChildren = [...root.children];

        findHydrationRange(
            root as unknown as Node,
            "text",
            "stable-1"
        );

        expect(root.children).toEqual(originalChildren);
        expect(root.children).toHaveLength(3);
        expect(root.children[0]).toBe(start);
        expect(root.children[1]).toBe(content);
        expect(root.children[2]).toBe(end);
    });
});
