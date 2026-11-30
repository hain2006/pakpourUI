export function normalizePageRoute(
    name: string,
    route?: string
): string {
    if (route !== undefined) {
        let normalizedRoute = route
            .trim()
            .normalize("NFC")
            .toLowerCase()
            .normalize("NFC");

        if (!normalizedRoute) {
            return "";
        }

        if (!normalizedRoute.startsWith("/")) {
            normalizedRoute = `/${normalizedRoute}`;
        }

        if (
            normalizedRoute !== "/" &&
            !normalizedRoute.endsWith("/")
        ) {
            normalizedRoute += "/";
        }

        return normalizedRoute;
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
    const validSegmentPattern = /^[\p{L}\p{N}_-]+$/u;

    return (
        segments.length > 0 &&
        segments.every(segment => validSegmentPattern.test(segment))
    );
}