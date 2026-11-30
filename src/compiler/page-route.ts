
export function normalizePageRoute(
    name: string,
    route?: string
): string {
    if (route !== undefined) {
        let normalized = route
            .trim()
            .normalize("NFC")
            .toLowerCase()
            .normalize("NFC");

        if (!normalized) {
            return "";
        }

        if (!normalized.startsWith("/")) {
            normalized = `/${normalized}`;
        }

        if (normalized !== "/" && !normalized.endsWith("/")) {
            normalized += "/";
        }

        return normalized;
    }

    const slug = name
        .trim()
        .normalize("NFC")
        .toLowerCase()
        .replace(/\s+/gu, "-");

    return slug === "home" ? "/" : `/${slug}/`;
}

export function isValidPageRoute(route: string): boolean {
    if (
        !route ||
        !route.startsWith("/") ||
        route.startsWith("//")
    ) {
        return false;
    }

    if (
        route.includes("\\") ||
        route.includes("?") ||
        route.includes("#") ||
        route.includes("%") ||
        /[\u0000-\u001F\u007F]/u.test(route)
    ) {
        return false;
    }

    if (route !== "/" && !route.endsWith("/")) {
        return false;
    }

    if (route === "/") {
        return true;
    }

    const segments = route.split("/").slice(1, -1);

    if (segments.length === 0) {
        return false;
    }

    const validSegmentPattern = /^[\p{L}\p{N}_-]+$/u;

    const reservedWindowsNames =
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/iu;

    return segments.every(segment =>
        validSegmentPattern.test(segment) &&
        !reservedWindowsNames.test(segment)
    );
}

export function getPageRoute(
    name: string,
    route?: string
): string {
    const normalized = normalizePageRoute(name, route);

    if (!isValidPageRoute(normalized)) {
        throw new Error(`Invalid page route: '${normalized}'`);
    }

    return normalized;
}

export function routeToHTMLPath(route: string): string {
    if (!isValidPageRoute(route)) {
        throw new Error(`Invalid route: '${route}'`);
    }

    const segments = route
        .split("/")
        .filter(Boolean);

    return segments.length === 0
        ? "index.html"
        : [...segments, "index.html"].join("/");
}
