export type HydrationRangeKind = "text" | "condition";

export type HydrationRange = {
    start: Comment;
    end: Comment;
};

/**
 * Finds an existing SSR element by its pakpourUI node ID.
 * Does not create or modify DOM elements.
 */
export function findHydrationElement(
    root: HTMLElement,
    id: string
): HTMLElement {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
        throw new Error(
            `pakpourUI: Invalid hydration element ID "${id}".`
        );
    }

    const matches = Array.from(
        root.querySelectorAll<HTMLElement>("[data-pui-id]")
    ).filter(
        element => element.getAttribute("data-pui-id") === id
    );

    if (root.getAttribute("data-pui-id") === id) {
        matches.unshift(root);
    }

    if (matches.length > 1) {
        throw new Error(
            `pakpourUI: Duplicate hydration element ID "${id}".`
        );
    }

    const element = matches[0];

    if (element === undefined) {
        throw new Error(
            `pakpourUI: Hydration element "${id}" was not found.`
        );
    }

    return element;
}

/**
 * Finds an existing pair of SSR comment anchors.
 * Supports text and condition ranges.
 */
export function findHydrationRange(
    root: Node,
    kind: HydrationRangeKind,
    id: string
): HydrationRange {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
        throw new Error(
            `pakpourUI: Invalid hydration marker ID "${id}".`
        );
    }

    const startMarker = `pui:${kind}:${id}:start`;
    const endMarker = `pui:${kind}:${id}:end`;

    const comments: Comment[] = [];

    const visit = (node: Node): void => {
        if (node.nodeType === 8) {
            comments.push(node as Comment);
        }

        let child = node.firstChild;

        while (child) {
            visit(child);
            child = child.nextSibling;
        }
    };

    visit(root);

    const starts = comments.filter(
        comment => comment.data === startMarker
    );

    const ends = comments.filter(
        comment => comment.data === endMarker
    );

    if (starts.length !== 1 || ends.length !== 1) {
        throw new Error(
            `pakpourUI: Invalid or missing ${kind} hydration anchors for "${id}".`
        );
    }

    const start = starts[0];
    const end = ends[0];

    if (start === undefined || end === undefined) {
        throw new Error(
            `pakpourUI: Missing hydration anchors for "${id}".`
        );
    }

    if (start.parentNode !== end.parentNode) {
        throw new Error(
            `pakpourUI: Hydration anchors for "${id}" must share the same parent.`
        );
    }

    // Verify that the end anchor is actually reachable
    // from the start anchor through the same parent's children.
    let current: Node | null = start;

    while (current && current !== end) {
        current = current.nextSibling;
    }

    if (current !== end) {
        throw new Error(
            `pakpourUI: Hydration end anchor for "${id}" must follow its start anchor.`
        );
    }

    return { start, end };
}
