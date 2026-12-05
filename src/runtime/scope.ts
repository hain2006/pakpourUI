import {
    effect,
    onCleanup,
    registerCleanup
} from "./reactive.js";
import { createElement } from "./dom.js";


export function createHydrationConditionScope(
    start: Comment,
    end: Comment,
    condition: () => boolean,
    hydrate: () => void,
    render: (parent: DocumentFragment) => void
): () => void {
    const parent = start.parentNode;

    if (!parent || end.parentNode !== parent) {
        throw new Error(
            "pakpourUI: Invalid hydration condition range."
        );
    }

    // Validate that the end anchor follows the start anchor.
    let current: Node | null = start.nextSibling;
    let foundEnd = false;

    while (current) {
        if (current === end) {
            foundEnd = true;
            break;
        }

        current = current.nextSibling;
    }

    if (!foundEnd) {
        throw new Error(
            "pakpourUI: Invalid hydration condition range order."
        );
    }

    const clearRange = (): void => {
        let node = start.nextSibling;

        while (node && node !== end) {
            const next = node.nextSibling;
            parent.removeChild(node);
            node = next;
        }

        if (node !== end) {
            throw new Error(
                "pakpourUI: Hydration condition end anchor was lost."
            );
        }
    };

    let isInitial = true;

    const stop = effect(
        () => {
            const visible = condition();

            // Runs before the next execution and on disposal.
            // Also disposes child effects owned by this scope.
            onCleanup(clearRange);

            if (isInitial) {
                isInitial = false;

                // Reuse existing SSR nodes on the first pass.
                if (visible) {
                    hydrate();
                }

                return;
            }

            if (!visible) {
                return;
            }

            // Render new nodes into a detached fragment.
            const fragment = document.createDocumentFragment();

            render(fragment);

            // Insert the generated content before the end anchor.
            parent.insertBefore(fragment, end);
        },
        {
            scope: true,
            onError: "throw"
        }
    );

    return stop;
}


export function createScope(
    parent: HTMLElement,
    render: (element: HTMLElement) => void
): {
    element: HTMLElement;
    dispose: () => void;
} {
    const element = createElement("div");

    parent.appendChild(element);

    const stop = effect(() => {
        element.replaceChildren();

        render(element);
    }, { scope: true });


    let disposed = false;
    const dispose = () => {
        if (disposed) return;

        disposed = true;

        stop();
        element.remove();
    };

    registerCleanup(dispose);

    return {
        element,
        dispose
    };
}

export function createPageScope(root: HTMLElement): {
    render: (callback: () => void) => void;
    dispose: () => void;
} {
    let stopRender: (() => void) | undefined;
    let disposed = false;

    return {
        render(callback) {
            if (disposed) {
                throw new Error(
                    "Cannot render a disposed page scope."
                );
            }

            stopRender?.();

            root.replaceChildren();

            stopRender = effect(callback, {
                scope: true
            });
        },

        dispose() {
            if (disposed) return;

            disposed = true;

            stopRender?.();
            stopRender = undefined;

            root.replaceChildren();
        }
    };
}

export function createHydrationPageScope(_root: HTMLElement): {
    hydrate: (callback: () => void) => void;
    dispose: () => void;
} {
    let stopHydration: (() => void) | undefined;
    let disposed = false;

    return {
        hydrate(callback) {
            if (disposed) {
                throw new Error(
                    "Cannot hydrate a disposed page scope."
                );
            }

            stopHydration?.();

            stopHydration = effect(callback, {
                scope: true,
                onError: "throw"
            });
        },

        dispose() {
            if (disposed) return;

            disposed = true;

            stopHydration?.();
            stopHydration = undefined;
        }
    };
}