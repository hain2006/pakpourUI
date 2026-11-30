
import { describe, it, expect, vi } from "vitest";
import {
    createElement,
    bindText,
    bindTextRange,
    bindChildren
} from "./dom";
import { signal, effect } from "./reactive";


class MockElement {
    tagName: string;
    className = "";
    textContent = "";
    style: Record<string, string> = {};
    attributes: Record<string, string> = {};
    children: unknown[] = [];
    events: Record<string, EventListener> = {};
    parentNode: MockElement | null = null;

    constructor(tag: string) {
        this.tagName = tag.toUpperCase();
    }

    setAttribute(name: string, value: string) {
        this.attributes[name] = value;
    }

    appendChild(child: Node) {
        const mockChild = child as unknown as {
            parentNode: MockElement | null;
        };

        mockChild.parentNode = this;
        this.children.push(child);

        return child;
    }

    removeChild(child: Node) {
        const index = this.children.indexOf(child);

        if (index !== -1) {
            this.children.splice(index, 1);

            const mockChild = child as unknown as {
                parentNode: MockElement | null;
            };

            mockChild.parentNode = null;
        }

        return child;
    }

    addEventListener(event: string, handler: EventListener) {
        this.events[event] = handler;
    }
    removeEventListener(event: string, handler: EventListener) {
        if (this.events[event] === handler) {
            delete this.events[event];
        }
    }
    insertBefore(child: Node, reference: Node) {
        const index = this.children.indexOf(reference);

        if (index === -1) {
            throw new Error("Reference node was not found.");
        }

        const mockChild = child as unknown as {
            parentNode: MockElement | null;
        };

        mockChild.parentNode = this;
        this.children.splice(index, 0, child);

        return child;
    }
}

function createMockRangeNode(text: string) {
    const node = {
        textContent: text,
        parentNode: null as MockElement | null,

        get nextSibling(): typeof node | null {
            if (!this.parentNode) return null;

            const siblings = this.parentNode.children;
            const index = siblings.indexOf(this);

            if (index === -1 || index + 1 >= siblings.length) {
                return null;
            }

            return siblings[index + 1] as typeof node | null;
        }
    };

    return node;
}


function setupMockDocument() {
    const documentMock = {
        createElement: vi.fn((tag: string) => new MockElement(tag)),
        createTextNode: vi.fn((text: string) =>
            createMockRangeNode(text)
        )
    };

    vi.stubGlobal("document", documentMock);

    return documentMock;
}

describe("pakpourUI DOM Runtime", () => {

    it("should create a DOM element", () => {
        const documentMock = setupMockDocument();

        const element = createElement("div");

        expect(element).toBeInstanceOf(MockElement);
        expect(documentMock.createElement).toHaveBeenCalledWith("div");

        vi.unstubAllGlobals();
    });

    it("should set element attributes", () => {
        setupMockDocument();

        const element = createElement("input", {
            attributes: {
                type: "text",
                placeholder: "Enter name",
                disabled: true,
                hidden: false
            }
        }) as unknown as MockElement;

        expect(element.attributes).toEqual({
            type: "text",
            placeholder: "Enter name",
            disabled: ""
        });

        vi.unstubAllGlobals();
    });

    it("should set element classes", () => {
        setupMockDocument();

        const element = createElement("div", {
            class: ["container", "active"]
        }) as unknown as MockElement;

        expect(element.className).toBe("container active");

        vi.unstubAllGlobals();
    });

    it("should set element styles", () => {
        setupMockDocument();

        const element = createElement("div", {
            style: {
                color: "red",
                backgroundColor: "blue"
            }
        }) as unknown as MockElement;

        expect(element.style).toEqual({
            color: "red",
            backgroundColor: "blue"
        });

        vi.unstubAllGlobals();
    });

    it("should register event listeners", () => {
        setupMockDocument();

        const handler = vi.fn();

        const element = createElement("button", {
            events: {
                click: handler
            }
        }) as unknown as MockElement;

        expect(element.events.click).toBe(handler);

        vi.unstubAllGlobals();
    });

    it("should append text and element children", () => {
        const documentMock = setupMockDocument();

        const childElement = new MockElement("span");

        const element = createElement("div", {
            children: ["Hello", 123, childElement as unknown as Node]
        }) as unknown as MockElement;

        expect(element.children).toHaveLength(3);
        expect(documentMock.createTextNode).toHaveBeenCalledWith("Hello");
        expect(documentMock.createTextNode).toHaveBeenCalledWith("123");
        expect(element.children[2]).toBe(childElement);

        vi.unstubAllGlobals();
    });

    it("should bind reactive text to a DOM element", () => {
        const count = signal(0);

        const element = {
            textContent: ""
        };

        bindText(
            element as unknown as HTMLElement,
            () => `Count: ${count.value}`
        );

        expect(element.textContent).toBe("Count: 0");

        count.value = 5;

        expect(element.textContent).toBe("Count: 5");
    });


    it("should update children when signal changes", () => {
        const count = signal(0);

        const documentMock = setupMockDocument();
        const element = new MockElement("div") as unknown as HTMLElement;

        const stop = bindChildren(element, () => [
            `Count: ${count.value}`
        ]);

        const mockElement = element as unknown as MockElement;

        expect(mockElement.children).toHaveLength(1);
        expect(documentMock.createTextNode)
            .toHaveBeenLastCalledWith("Count: 0");

        count.value = 5;

        expect(mockElement.children).toHaveLength(1);
        expect(documentMock.createTextNode)
            .toHaveBeenLastCalledWith("Count: 5");

        stop();

        expect(mockElement.children).toHaveLength(0);

        vi.unstubAllGlobals();
    });

    it("should preserve static children when updating reactive children", () => {
        const count = signal(0);

        const documentMock = setupMockDocument();
        const element = new MockElement("div");

        const staticChild = new MockElement("span");

        element.appendChild(staticChild as unknown as Node);

        const stop = bindChildren(
            element as unknown as HTMLElement,
            () => [`Count: ${count.value}`]
        );

        expect(element.children).toHaveLength(2);
        expect(element.children[0]).toBe(staticChild);

        count.value = 1;

        expect(element.children).toHaveLength(2);
        expect(element.children[0]).toBe(staticChild);
        expect(documentMock.createTextNode)
            .toHaveBeenLastCalledWith("Count: 1");

        stop();

        expect(element.children).toHaveLength(1);
        expect(element.children[0]).toBe(staticChild);

        vi.unstubAllGlobals();
    });
    it("should remove event listeners when their owning effect is stopped", () => {
        setupMockDocument();

        const handler = vi.fn();

        let element: MockElement | undefined;

        const stop = effect(() => {
            element = createElement("button", {
                events: {
                    click: handler
                }
            }) as unknown as MockElement;
        });

        expect(element?.events.click).toBe(handler);

        stop();

        expect(element?.events.click).toBeUndefined();

        vi.unstubAllGlobals();
    });
    it("should render text inside an anchored range", () => {
        setupMockDocument();

        const parent = new MockElement("div");

        const start = createMockRangeNode("start");
        const end = createMockRangeNode("end");

        parent.appendChild(start as unknown as Node);
        parent.appendChild(end as unknown as Node);

        bindTextRange(
            start as unknown as Comment,
            end as unknown as Comment,
            () => "Hello Hydration"
        );

        expect(parent.children).toHaveLength(3);
        expect(
            (parent.children[1] as { textContent: string }).textContent
        ).toBe("Hello Hydration");
    });

    it("should update only the content inside the anchored range", () => {
        setupMockDocument();

        const parent = new MockElement("div");

        const before = createMockRangeNode("before");
        const start = createMockRangeNode("start");
        const end = createMockRangeNode("end");
        const after = createMockRangeNode("after");

        parent.appendChild(before as unknown as Node);
        parent.appendChild(start as unknown as Node);
        parent.appendChild(createMockRangeNode("SSR content") as unknown as Node);
        parent.appendChild(end as unknown as Node);
        parent.appendChild(after as unknown as Node);

        const count = signal(0);

        bindTextRange(
            start as unknown as Comment,
            end as unknown as Comment,
            () => `Count: ${count.value}`
        );

        expect(parent.children).toHaveLength(5);
        expect(parent.children[0]).toBe(before);
        expect(parent.children[1]).toBe(start);
        expect(parent.children[3]).toBe(end);
        expect(parent.children[4]).toBe(after);

        expect(
            (parent.children[2] as { textContent: string }).textContent
        ).toBe("Count: 0");

        count.value = 5;

        expect(parent.children).toHaveLength(5);
        expect(parent.children[0]).toBe(before);
        expect(parent.children[1]).toBe(start);
        expect(parent.children[3]).toBe(end);
        expect(parent.children[4]).toBe(after);

        expect(
            (parent.children[2] as { textContent: string }).textContent
        ).toBe("Count: 5");
    });

    it("should preserve the last rendered text after stopping the binding", () => {
        setupMockDocument();

        const parent = new MockElement("div");

        const start = createMockRangeNode("start");
        const end = createMockRangeNode("end");

        parent.appendChild(start as unknown as Node);
        parent.appendChild(end as unknown as Node);

        const count = signal(1);

        const stop = bindTextRange(
            start as unknown as Comment,
            end as unknown as Comment,
            () => `Value: ${count.value}`
        );

        count.value = 2;

        expect(
            (parent.children[1] as { textContent: string }).textContent
        ).toBe("Value: 2");

        stop();

        count.value = 3;

        expect(parent.children).toHaveLength(3);

        expect(
            (parent.children[1] as { textContent: string }).textContent
        ).toBe("Value: 2");
    });

    it("should replace multiple nodes inside the anchored range", () => {
        setupMockDocument();

        const parent = new MockElement("div");

        const start = createMockRangeNode("start");
        const end = createMockRangeNode("end");

        const first = createMockRangeNode("First");
        const second = createMockRangeNode("Second");

        parent.appendChild(start as unknown as Node);
        parent.appendChild(first as unknown as Node);
        parent.appendChild(second as unknown as Node);
        parent.appendChild(end as unknown as Node);

        bindTextRange(
            start as unknown as Comment,
            end as unknown as Comment,
            () => "Updated"
        );

        expect(parent.children).toHaveLength(3);
        expect(parent.children[0]).toBe(start);
        expect(parent.children[2]).toBe(end);

        expect(
            (parent.children[1] as { textContent: string }).textContent
        ).toBe("Updated");
    });

});
