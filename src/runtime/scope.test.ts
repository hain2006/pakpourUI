import { describe, it, expect, vi } from "vitest";
import { signal, effect, onCleanup } from "./reactive";
import {
    createScope,
    createPageScope,
    createHydrationPageScope,
    createHydrationConditionScope
} from "./scope.js";

describe("pakpourUI Scope Runtime", () => {

    it("should dispose scope and its child effects", () => {
        const child = signal(0);
        const childValues: number[] = [];

        const parentElement = {
            children: [] as any[],

            appendChild(element: any) {
                this.children.push(element);
            }
        };

        const scopeElement = {
            children: [] as any[],
            removed: false,

            replaceChildren() {
                this.children = [];
            },

            remove() {
                this.removed = true;
            }
        };

        vi.stubGlobal("document", {
            createElement: () => scopeElement
        });

        const scope = createScope(
            parentElement as unknown as HTMLElement,
            () => {
                effect(() => {
                    childValues.push(child.value);
                });
            }
        );

        expect(parentElement.children).toContain(scopeElement);
        expect(childValues).toEqual([0]);

        scope.dispose();

        child.value = 1;

        expect(childValues).toEqual([0]);
        expect(scopeElement.removed).toBe(true);

        scope.dispose();

        expect(scopeElement.removed).toBe(true);

        vi.unstubAllGlobals();
    });

    it("should rerender scope when its reactive dependencies change", () => {
        const enabled = signal(true);
        const child = signal(0);

        const childValues: number[] = [];
        let renderCount = 0;

        const scopeElement = {
            children: [] as any[],
            removed: false,

            appendChild(element: any) {
                this.children.push(element);
            },

            replaceChildren() {
                this.children = [];
            },

            remove() {
                this.removed = true;
            }
        };

        const parentElement = {
            appendChild() { }
        };

        vi.stubGlobal("document", {
            createElement: () => scopeElement,
            createTextNode: (text: string) => ({ text })
        });

        const scope = createScope(
            parentElement as unknown as HTMLElement,
            (element) => {
                renderCount++;

                if (enabled.value) {
                    element.appendChild(
                        document.createTextNode("Conditional Content")
                    );

                    effect(() => {
                        childValues.push(child.value);
                    });
                }
            }
        );

        expect(renderCount).toBe(1);
        expect(childValues).toEqual([0]);
        expect(scope.element.children).toHaveLength(1);

        enabled.value = false;

        expect(scope.element.children).toHaveLength(0);
        expect(renderCount).toBe(2);

        child.value = 1;

        expect(childValues).toEqual([0]);

        enabled.value = true;

        expect(scope.element.children).toHaveLength(1);
        expect(renderCount).toBe(3);
        expect(childValues).toEqual([0, 1]);

        child.value = 2;

        expect(childValues).toEqual([0, 1, 2]);

        scope.dispose();

        vi.unstubAllGlobals();
    });

    it("should dispose previous page effects when rendering a new page", () => {
        const firstPageState = signal(0);
        const secondPageState = signal(0);

        const firstPageValues: number[] = [];
        const secondPageValues: number[] = [];

        const root = {
            children: [] as any[],

            replaceChildren() {
                this.children = [];
            }
        };

        const page = createPageScope(
            root as unknown as HTMLElement
        );

        page.render(() => {
            effect(() => {
                firstPageValues.push(firstPageState.value);
            });
        });

        expect(firstPageValues).toEqual([0]);

        page.render(() => {
            effect(() => {
                secondPageValues.push(secondPageState.value);
            });
        });

        firstPageState.value = 1;

        expect(firstPageValues).toEqual([0]);

        secondPageState.value = 1;

        expect(secondPageValues).toEqual([0, 1]);

        page.dispose();

        secondPageState.value = 2;

        expect(secondPageValues).toEqual([0, 1]);
        expect(root.children).toHaveLength(0);
    });
    it("should remove child scope elements when rendering a new page", () => {
        const root = {
            children: [] as any[],

            appendChild(element: any) {
                this.children.push(element);
            },

            replaceChildren() {
                this.children = [];
            }
        };

        const scopeElement = {
            children: [] as any[],
            removed: false,

            replaceChildren() {
                this.children = [];
            },

            remove() {
                this.removed = true;
            }
        };

        vi.stubGlobal("document", {
            createElement: () => scopeElement
        });

        const page = createPageScope(
            root as unknown as HTMLElement
        );

        page.render(() => {
            createScope(
                root as unknown as HTMLElement,
                () => { }
            );
        });

        expect(root.children).toContain(scopeElement);
        expect(scopeElement.removed).toBe(false);

        page.render(() => { });

        expect(scopeElement.removed).toBe(true);

        page.dispose();

        vi.unstubAllGlobals();
    });
    it("should preserve existing DOM during hydration and dispose effects", () => {
        const state = signal(0);
        const values: number[] = [];

        const existingNode = {
            textContent: "SSR Content"
        };

        const root = {
            children: [existingNode],

            replaceChildren() {
                this.children = [];
            }
        };



        const page = createHydrationPageScope(
            root as unknown as HTMLElement
        );

        page.hydrate(() => {
            effect(() => {
                values.push(state.value);
            });
        });

        expect(root.children).toContain(existingNode);
        expect(existingNode.textContent).toBe("SSR Content");
        expect(values).toEqual([0]);

        state.value = 1;

        expect(values).toEqual([0, 1]);

        page.dispose();

        state.value = 2;

        expect(values).toEqual([0, 1]);
        expect(root.children).toContain(existingNode);
    });

    it("should dispose previous hydration effects when hydrating again", () => {
        const firstState = signal(0);
        const secondState = signal(0);

        const firstValues: number[] = [];
        const secondValues: number[] = [];

        const root = {
            children: [{ textContent: "Existing SSR DOM" }]
        };



        const page = createHydrationPageScope(
            root as unknown as HTMLElement
        );

        page.hydrate(() => {
            effect(() => {
                firstValues.push(firstState.value);
            });
        });

        page.hydrate(() => {
            effect(() => {
                secondValues.push(secondState.value);
            });
        });

        firstState.value = 1;
        secondState.value = 1;

        expect(firstValues).toEqual([0]);
        expect(secondValues).toEqual([0, 1]);

        page.dispose();
    });
    it("should dispose hydrated child effects when condition becomes false", () => {
        const visible = signal(true);
        const child = signal(0);
        const childValues: number[] = [];

        const parent: any = {
            children: [],

            removeChild(node: any) {
                const index = this.children.indexOf(node);

                if (index !== -1) {
                    this.children.splice(index, 1);
                }

                return node;
            }
        };

        const start: any = { parentNode: parent };
        const content: any = { parentNode: parent };
        const end: any = { parentNode: parent };

        parent.children = [start, content, end];

        const getNextSibling = (node: any) => {
            const index = parent.children.indexOf(node);

            return index === -1
                ? null
                : parent.children[index + 1] ?? null;
        };

        Object.defineProperty(start, "nextSibling", {
            get: () => getNextSibling(start)
        });

        Object.defineProperty(content, "nextSibling", {
            get: () => getNextSibling(content)
        });

        Object.defineProperty(end, "nextSibling", {
            get: () => getNextSibling(end)
        });

        const stop = createHydrationConditionScope(
            start as Comment,
            end as Comment,
            () => visible.value,
            () => {
                effect(() => {
                    childValues.push(child.value);
                });
            },
            () => { }
        );

        expect(childValues).toEqual([0]);
        expect(parent.children).toEqual([start, content, end]);

        visible.value = false;

        expect(parent.children).toEqual([start, end]);

        child.value = 1;

        expect(childValues).toEqual([0]);

        stop();

        child.value = 2;

        expect(childValues).toEqual([0]);
    });
    it("should dispose rendered child effects when condition becomes false", () => {
        const visible = signal(false);
        const child = signal(0);
        const childValues: number[] = [];

        const parent: any = {
            children: [],

            insertBefore(fragment: any, reference: any) {
                const index = this.children.indexOf(reference);

                const nodes = [...fragment.children];

                this.children.splice(index, 0, ...nodes);

                nodes.forEach((node: any) => {
                    node.parentNode = this;

                    Object.defineProperty(node, "nextSibling", {
                        configurable: true,
                        get: () => {
                            const currentIndex =
                                this.children.indexOf(node);

                            return currentIndex === -1
                                ? null
                                : this.children[currentIndex + 1] ?? null;
                        }
                    });
                });

                fragment.children = [];

                return reference;
            },

            removeChild(node: any) {
                const index = this.children.indexOf(node);

                if (index !== -1) {
                    this.children.splice(index, 1);
                }

                node.parentNode = null;

                return node;
            }
        };

        const start: any = { parentNode: parent };
        const end: any = { parentNode: parent };

        parent.children = [start, end];

        const getNextSibling = (node: any) => {
            const index = parent.children.indexOf(node);

            return index === -1
                ? null
                : parent.children[index + 1] ?? null;
        };

        Object.defineProperty(start, "nextSibling", {
            get: () => getNextSibling(start)
        });

        Object.defineProperty(end, "nextSibling", {
            get: () => getNextSibling(end)
        });

        const fragment: {
            children: any[];
            appendChild: (node: any) => void;
        } = {
            children: [],
            appendChild(node: any) {
                this.children.push(node);
            }
        };
        vi.stubGlobal("document", {
            createDocumentFragment: () => {
                const fragment: {
                    children: any[];
                    appendChild: (node: any) => any;
                } = {
                    children: [],
                    appendChild(node: any) {
                        this.children.push(node);
                        node.parentNode = this;
                        return node;
                    }
                };

                return fragment;
            }
        });

        const stop = createHydrationConditionScope(
            start as Comment,
            end as Comment,
            () => visible.value,
            () => { },
            (target) => {
                effect(() => {
                    childValues.push(child.value);
                });

                (target as any).appendChild({
                    textContent: "CSR Content"
                });
            }
        );

        expect(childValues).toEqual([]);
        expect(parent.children).toHaveLength(2);

        visible.value = true;

        expect(childValues).toEqual([0]);
        expect(parent.children).toHaveLength(3);

        child.value = 1;

        expect(childValues).toEqual([0, 1]);

        // Hide the condition and dispose its child effects.
        visible.value = false;

        expect(parent.children).toHaveLength(2);

        child.value = 2;

        // The previous child effect must no longer run.
        expect(childValues).toEqual([0, 1]);

        // Show the condition again and create a new child effect.
        visible.value = true;

        expect(childValues).toEqual([0, 1, 2]);
        expect(parent.children).toHaveLength(3);

        child.value = 3;

        expect(childValues).toEqual([0, 1, 2, 3]);
        expect(parent.children).toHaveLength(3);

        // Dispose the condition scope.
        stop();

        expect(parent.children).toEqual([start, end]);

        child.value = 4;

        // The child effect must remain inactive.
        expect(childValues).toEqual([0, 1, 2, 3]);

        expect(parent.children).toEqual([start, end]);

        vi.unstubAllGlobals();
    });

    it("should isolate effects and disposal between independent hydration pages", () => {
        const firstState = signal(0);
        const secondState = signal(0);

        const firstValues: number[] = [];
        const secondValues: number[] = [];

        const firstRoot = {
            children: [{ textContent: "First SSR Page" }]
        };

        const secondRoot = {
            children: [{ textContent: "Second SSR Page" }]
        };

        const firstPage = createHydrationPageScope(
            firstRoot as unknown as HTMLElement
        );

        const secondPage = createHydrationPageScope(
            secondRoot as unknown as HTMLElement
        );

        firstPage.hydrate(() => {
            effect(() => {
                firstValues.push(firstState.value);
            });
        });

        secondPage.hydrate(() => {
            effect(() => {
                secondValues.push(secondState.value);
            });
        });

        expect(firstValues).toEqual([0]);
        expect(secondValues).toEqual([0]);

        // Both pages must react independently.
        firstState.value = 1;
        secondState.value = 1;

        expect(firstValues).toEqual([0, 1]);
        expect(secondValues).toEqual([0, 1]);

        // Disposing the first page must not affect the second.
        firstPage.dispose();

        firstState.value = 2;
        secondState.value = 2;

        expect(firstValues).toEqual([0, 1]);
        expect(secondValues).toEqual([0, 1, 2]);

        // Disposing the second page must stop only its own effects.
        secondPage.dispose();

        secondState.value = 3;

        expect(secondValues).toEqual([0, 1, 2]);

        // Both SSR roots must remain untouched.
        expect(firstRoot.children).toHaveLength(1);
        expect(secondRoot.children).toHaveLength(1);

        // Repeated disposal must be safe.
        firstPage.dispose();
        secondPage.dispose();
    });

    it("should run child effect cleanups on rerun and scope disposal", () => {
        const state = signal(0);

        const values: number[] = [];
        const cleanup = vi.fn();

        const scopeElement = {
            children: [] as any[],

            replaceChildren() {
                this.children = [];
            },

            remove() { }
        };

        const parentElement = {
            appendChild() { }
        };

        vi.stubGlobal("document", {
            createElement: () => scopeElement
        });

        const scope = createScope(
            parentElement as unknown as HTMLElement,
            () => {
                effect(() => {
                    values.push(state.value);

                    onCleanup(cleanup);
                });
            }
        );

        // Initial execution
        expect(values).toEqual([0]);
        expect(cleanup).toHaveBeenCalledTimes(0);

        // Child effect reruns and previous cleanup executes.
        state.value = 1;

        expect(values).toEqual([0, 1]);
        expect(cleanup).toHaveBeenCalledTimes(1);

        // Disposing parent scope must dispose child effect.
        scope.dispose();

        expect(cleanup).toHaveBeenCalledTimes(2);

        // Disposed child must no longer react.
        state.value = 2;

        expect(values).toEqual([0, 1]);
        expect(cleanup).toHaveBeenCalledTimes(2);

        // Repeated disposal must not execute cleanup again.
        scope.dispose();

        expect(cleanup).toHaveBeenCalledTimes(2);

        vi.unstubAllGlobals();
    });

    it("should clean up failed hydration and allow retry", () => {
        const child = signal(0);
        const childValues: number[] = [];
        const cleanup = vi.fn();

        const scope = createHydrationPageScope(
            {} as HTMLElement
        );

        const hydrationError = new Error("Hydration failed");

        expect(() => {
            scope.hydrate(() => {
                effect(() => {
                    childValues.push(child.value);
                    onCleanup(cleanup);
                });

                throw hydrationError;
            });
        }).toThrow(hydrationError);

        expect(childValues).toEqual([0]);
        expect(cleanup).toHaveBeenCalledTimes(1);

        // Failed child effects must no longer react.
        child.value = 1;

        expect(childValues).toEqual([0]);

        // The same page scope must support another hydration attempt.
        scope.hydrate(() => {
            effect(() => {
                childValues.push(child.value);
            });
        });

        expect(childValues).toEqual([0, 1]);

        child.value = 2;

        expect(childValues).toEqual([0, 1, 2]);

        scope.dispose();
    });


    it("should clean up child effects when initial condition hydration fails", () => {
        const visible = signal(true);
        const child = signal(0);
        const childValues: number[] = [];
        const cleanup = vi.fn();

        const parent: any = {
            children: [],

            removeChild(node: any) {
                const index = this.children.indexOf(node);

                if (index !== -1) {
                    this.children.splice(index, 1);
                }

                node.parentNode = null;
                return node;
            }
        };

        const start: any = { parentNode: parent };
        const content: any = { parentNode: parent };
        const end: any = { parentNode: parent };

        parent.children = [start, content, end];

        const getNextSibling = (node: any) => {
            const index = parent.children.indexOf(node);

            return index === -1
                ? null
                : parent.children[index + 1] ?? null;
        };

        Object.defineProperty(start, "nextSibling", {
            get: () => getNextSibling(start)
        });

        Object.defineProperty(content, "nextSibling", {
            get: () => getNextSibling(content)
        });

        Object.defineProperty(end, "nextSibling", {
            get: () => getNextSibling(end)
        });

        const hydrationError = new Error("Initial hydration failed");

        expect(() => {
            createHydrationConditionScope(
                start as Comment,
                end as Comment,
                () => visible.value,
                () => {
                    effect(() => {
                        childValues.push(child.value);
                        onCleanup(cleanup);
                    });

                    throw hydrationError;
                },
                () => { }
            );
        }).toThrow(hydrationError);

        // Failed hydration must dispose child effects.
        expect(cleanup).toHaveBeenCalledTimes(1);

        // SSR content must be cleared.
        expect(parent.children).toEqual([start, end]);

        child.value = 1;

        // Failed child effect must not run again.
        expect(childValues).toEqual([0]);
    });
    it("should clean up child effects when condition rerender fails", () => {
        const visible = signal(false);
        const child = signal(0);
        const childValues: number[] = [];
        const cleanup = vi.fn();

        const parent: any = {
            children: [],

            removeChild(node: any) {
                const index = this.children.indexOf(node);

                if (index !== -1) {
                    this.children.splice(index, 1);
                }

                node.parentNode = null;
                return node;
            }
        };

        const start: any = { parentNode: parent };
        const end: any = { parentNode: parent };

        parent.children = [start, end];

        const getNextSibling = (node: any) => {
            const index = parent.children.indexOf(node);

            return index === -1
                ? null
                : parent.children[index + 1] ?? null;
        };

        Object.defineProperty(start, "nextSibling", {
            get: () => getNextSibling(start)
        });

        Object.defineProperty(end, "nextSibling", {
            get: () => getNextSibling(end)
        });

        vi.stubGlobal("document", {
            createDocumentFragment: () => ({})
        });

        try {
            createHydrationConditionScope(
                start as Comment,
                end as Comment,
                () => visible.value,
                () => { },
                () => {
                    effect(() => {
                        childValues.push(child.value);
                        onCleanup(cleanup);
                    });

                    throw new Error("Condition render failed");
                }
            );

            expect(() => {
                visible.value = true;
            }).toThrow("Condition render failed");

            expect(cleanup).toHaveBeenCalledTimes(1);
            expect(parent.children).toEqual([start, end]);

            child.value = 1;

            expect(childValues).toEqual([0]);
        } finally {
            vi.unstubAllGlobals();
        }
    });



});