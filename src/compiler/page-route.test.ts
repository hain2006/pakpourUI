
import { describe, expect, it } from "vitest";

import {
    normalizePageRoute,
    isValidPageRoute,
    getPageRoute,
    routeToHTMLPath
} from "./page-route";

describe("Page Route", () => {
    describe("normalizePageRoute", () => {
        it("normalizes explicit routes", () => {
            expect(normalizePageRoute("About", "About"))
                .toBe("/about/");
        });

        it("normalizes trailing slash", () => {
            expect(normalizePageRoute("About", "/about"))
                .toBe("/about/");
        });

        it("normalizes home", () => {
            expect(normalizePageRoute("Home"))
                .toBe("/");
        });

        it("generates route from page name", () => {
            expect(normalizePageRoute("About Us"))
                .toBe("/about-us/");
        });

        it("normalizes Unicode", () => {
            expect(normalizePageRoute("صفحه اصلی", "/صفحه اصلی"))
                .toBe("/صفحه اصلی/");
        });

        it("preserves empty explicit route for validation", () => {
            expect(normalizePageRoute("Home", ""))
                .toBe("");
        });
    });

    describe("isValidPageRoute", () => {
        it.each([
            "/",
            "/about/",
            "/company/team/",
            "/صفحه/",
            "/page_1/",
            "/page-1/"
        ])("accepts valid route %s", route => {
            expect(isValidPageRoute(route)).toBe(true);
        });

        it.each([
            "",
            "about/",
            "//about/",
            "/about",
            "/about//team/",
            "/../",
            "/./",
            "/about\\team/",
            "/about?x=1/",
            "/about#section/",
            "/about%2Fteam/",
            "/CON/",
            "/NUL/",
            "/page.name/"
        ])("rejects invalid route %s", route => {
            expect(isValidPageRoute(route)).toBe(false);
        });
    });

    describe("getPageRoute", () => {
        it("returns normalized valid route", () => {
            expect(getPageRoute("About", "/ABOUT"))
                .toBe("/about/");
        });

        it("throws for invalid route", () => {
            expect(() => getPageRoute("About", "/../"))
                .toThrow();
        });
    });

    describe("routeToHTMLPath", () => {
        it("maps root route", () => {
            expect(routeToHTMLPath("/"))
                .toBe("index.html");
        });

        it("maps nested route", () => {
            expect(routeToHTMLPath("/company/team/"))
                .toBe("company/team/index.html");
        });

        it("rejects invalid route", () => {
            expect(() => routeToHTMLPath("/../"))
                .toThrow();
        });
    });
});
