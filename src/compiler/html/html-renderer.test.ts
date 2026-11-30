import { describe, it, expect } from "vitest";
import { HTMLRenderer } from "./html-renderer";
import type { IRProgram } from "../ir/ir";

let testId = 0;

function createTestId(): string {
    return `test_${testId++}`;
}

function addNodeIds(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(addNodeIds);
    }

    if (value === null || typeof value !== "object") {
        return value;
    }

    const source = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};

    for (const [key, item] of Object.entries(source)) {
        result[key] = addNodeIds(item);
    }

    if (
        typeof result.type === "string" &&
        result.type.startsWith("IR") &&
        typeof result.id !== "string"
    ) {
        result.id = createTestId();
    }

    return result;
}

function collectElementIds(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value.flatMap(collectElementIds);
    }

    if (value === null || typeof value !== "object") {
        return [];
    }

    const node = value as Record<string, unknown>;

    const ownIds =
        node.type === "IRElement" && typeof node.id === "string"
            ? [node.id]
            : [];

    return [
        ...ownIds,
        ...Object.values(node).flatMap(collectElementIds)
    ];
}

class TestHTMLRenderer extends HTMLRenderer {
    override render(program: unknown): ReturnType<HTMLRenderer["render"]> {
        const normalized = addNodeIds({
            ...(program as Record<string, unknown>),
            type: "IRProgram"
        }) as IRProgram;

        const elementIds = collectElementIds(normalized);
        const results = super.render(normalized);

        return results.map(result => {
            let html = result.html;

            for (const id of elementIds) {
                html = html.replaceAll(
                    ` data-pui-id="${id}"`,
                    ""
                );
            }

            html = html.replace(
                /\sdata-pui-text-id="[^"]*"/g,
                ""
            );

            html = html.replace(
                /<!--pui:(?:condition|text):[a-zA-Z0-9_-]+:(?:start|end)-->/g,
                ""
            );

            return {
                ...result,
                html
            };
        });
    }
}
describe("HTMLRenderer", () => {
    it("should render a complete HTML document", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            id: "program_0",
            sites: [],
            standalonePages: []
        });

        expect(result).toEqual([]);
    });

    it("should render a standalone page with HTML document structure", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    id: createTestId(),
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: []
                }
            ]
        });

        expect(result).toHaveLength(1);
        expect(result[0]!.html).toContain("<!DOCTYPE html>");
        expect(result[0]!.html).toContain('<html lang="en">');
        expect(result[0]!.html).toContain("<title>Home</title>");
        expect(result[0]!.html).toContain("</html>");
    });
    it("should render a heading", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRHeading",
                            level: 1,
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Welcome"
                                    }
                                ]
                            }
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<h1 data-pui-id="test_2">Welcome</h1>'
        );
    });
    it("should escape HTML in heading text", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRHeading",
                            level: 1,
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "<script>alert('XSS')</script>"
                                    }
                                ]
                            }
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            "&lt;script&gt;alert(&#39;XSS&#39;)&lt;/script&gt;"
        );

        expect(result[0]!.html).not.toContain("<script>");
    });
    it("should render dynamic text from state", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRState",
                            name: "username",
                            symbolId: "symbol_0",
                            valueType: "string",
                            declarationOrder: 0,
                            initialValue: {
                                type: "IRStringLiteral",
                                value: "Hamid"
                            }
                        },
                        {
                            type: "IRHeading",
                            level: 1,
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Hello "
                                    },
                                    {
                                        type: "DynamicText",
                                        expression: {
                                            type: "IRIdentifier",
                                            name: "username",
                                            symbolId: "symbol_0",
                                            valueType: "string"
                                        }
                                    }
                                ]
                            }
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<h1 data-pui-id="test_11">Hello Hamid</h1>'
        );
    });
    it("should evaluate binary expressions in dynamic text", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRText",
                            content: {
                                segments: [
                                    {
                                        type: "DynamicText",
                                        expression: {
                                            type: "IRBinaryExpression",
                                            operator: "+",
                                            left: {
                                                type: "IRNumberLiteral",
                                                value: 10
                                            },
                                            right: {
                                                type: "IRNumberLiteral",
                                                value: 5
                                            },
                                            valueType: "number"
                                        }
                                    }
                                ]
                            }
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain("15");
    });
    it("should render condition children when condition is true", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRCondition",
                            expression: {
                                type: "IRBooleanLiteral",
                                value: true
                            },
                            children: [
                                {
                                    type: "IRHeading",
                                    level: 2,
                                    content: {
                                        segments: [
                                            {
                                                type: "StaticText",
                                                value: "Visible Content"
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<h2 data-pui-id="test_21">Visible Content</h2>'
        );
    });
    it("should not render condition children when condition is false", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRCondition",
                            expression: {
                                type: "IRBooleanLiteral",
                                value: false
                            },
                            children: [
                                {
                                    type: "IRHeading",
                                    level: 2,
                                    content: {
                                        segments: [
                                            {
                                                type: "StaticText",
                                                value: "Hidden Content"
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).not.toContain("Hidden Content");
    });
    it("should render a paragraph", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRParagraph",
                            content: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Welcome to pakpourUI"
                                    }
                                ]
                            }
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<p data-pui-id="test_30">Welcome to pakpourUI</p>'
        );
    });
    it("should render a vertical layout", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRLayout",
                            direction: "vertical",
                            children: [
                                {
                                    type: "IRHeading",
                                    level: 1,
                                    content: {
                                        segments: [
                                            {
                                                type: "StaticText",
                                                value: "Title"
                                            }
                                        ]
                                    }
                                },
                                {
                                    type: "IRParagraph",
                                    content: {
                                        segments: [
                                            {
                                                type: "StaticText",
                                                value: "Description"
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            'class="pui-layout-1"'
        );

        expect(result[0]!.html).toContain(
            'flex-direction: column;'
        );
        expect(result[0]!.html).toContain(
            '<h1 data-pui-id="test_33">Title</h1>'
        );
        expect(result[0]!.html).toContain('<p data-pui-id="test_34">Description</p>');
    });
    it("should render a horizontal layout", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRLayout",
                            direction: "horizontal",
                            children: [
                                {
                                    type: "IRHeading",
                                    level: 2,
                                    content: {
                                        segments: [
                                            {
                                                type: "StaticText",
                                                value: "First"
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            'class="pui-layout-1"'
        );

        expect(result[0]!.html).toContain(
            'flex-direction: row;'
        );
        expect(result[0]!.html).toContain(
            '<h2 data-pui-id="test_38">First</h2>'
        );
    });
    it("should render an action button", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRAction",
                            label: "Submit",
                            commands: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<button type="button" data-pui-id="test_42">Submit</button>'
        );
    });
    it("should render an HTML element with children", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRElement",
                            name: "div",
                            text: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Container"
                                    }
                                ]
                            },
                            children: [
                                {
                                    type: "IRParagraph",
                                    content: {
                                        segments: [
                                            {
                                                type: "StaticText",
                                                value: "Child content"
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<div>Container<p data-pui-id="test_45">Child content</p></div>'
        );
    });
    it("should render pages inside a site", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [
                {
                    name: "MyWebsite",
                    pages: [
                        {
                            type: "IRPage",
                            name: "About",
                            scope: {
                                id: "scope_0",
                                symbols: []
                            },
                            children: [
                                {
                                    type: "IRHeading",
                                    level: 1,
                                    content: {
                                        segments: [
                                            {
                                                type: "StaticText",
                                                value: "About Us"
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    ]
                }
            ],
            standalonePages: []
        });

        expect(result).toHaveLength(1);
        expect(result[0]!.siteName).toBe("MyWebsite");
        expect(result[0]!.pageName).toBe("About");
        expect(result[0]!.html).toContain(
            '<h1 data-pui-id="test_49">About Us</h1>'
        );
    });
    it("should escape SEO metadata", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    seo: {
                        title: "<script>alert(1)</script>",
                        description: "<b>Unsafe description</b>"
                    },
                    children: []
                }
            ]
        });

        expect(result[0]!.html).toContain(
            "<title>&lt;script&gt;alert(1)&lt;/script&gt;</title>"
        );

        expect(result[0]!.html).toContain(
            'content="&lt;b&gt;Unsafe description&lt;/b&gt;"'
        );

        expect(result[0]!.html).not.toContain("<script>");
    });
    it("should render noindex robots meta when SEO index is false", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Private",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    seo: {
                        index: false
                    },
                    children: []
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<meta name="robots" content="noindex">'
        );
    });
    it("should escape canonical URL", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    seo: {
                        canonical: 'https://example.com/?a="test"&b=1'
                    },
                    children: []
                }
            ]
        });

        expect(result[0]!.html).toContain(
            'href="https://example.com/?a=&quot;test&quot;&amp;b=1"'
        );
    });
    it("should render HTML elements inside a layout", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRLayout",
                            direction: "vertical",
                            children: [
                                {
                                    type: "IRElement",
                                    name: "div",
                                    text: {
                                        segments: [
                                            {
                                                type: "StaticText",
                                                value: "Hello"
                                            }
                                        ]
                                    },
                                    children: []
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            "<div>Hello</div>"
        );
    });
    it("should render nested layouts", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRLayout",
                            direction: "vertical",
                            children: [
                                {
                                    type: "IRLayout",
                                    direction: "horizontal",
                                    children: [
                                        {
                                            type: "IRHeading",
                                            level: 1,
                                            content: {
                                                segments: [
                                                    {
                                                        type: "StaticText",
                                                        value: "Nested Layout"
                                                    }
                                                ]
                                            }
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<div class="pui-layout-1" data-pui-id="test_64">'
        );

        expect(result[0]!.html).toContain(
            '<div class="pui-layout-2" data-pui-id="test_63">'
        );

        expect(result[0]!.html).toContain(
            'flex-direction: column;'
        );

        expect(result[0]!.html).toContain(
            'flex-direction: row;'
        );

        expect(result[0]!.html).toContain(
            '<div class="pui-layout-2" data-pui-id="test_63">'
        );

        expect(result[0]!.html).toContain(
            'flex-direction: row;'
        );

        expect(result[0]!.html).toContain(
            '<h1 data-pui-id="test_62">Nested Layout</h1>'
        );
    });
    it("should render nested HTML elements", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRElement",
                            name: "div",
                            children: [
                                {
                                    type: "IRElement",
                                    name: "span",
                                    text: {
                                        segments: [
                                            {
                                                type: "StaticText",
                                                value: "Nested"
                                            }
                                        ]
                                    },
                                    children: []
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            "<div><span>Nested</span></div>"
        );
    });
    it("should escape HTML inside element text", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRElement",
                            name: "div",
                            text: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "<script>alert('XSS')</script>"
                                    }
                                ]
                            },
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            "<div>&lt;script&gt;alert(&#39;XSS&#39;)&lt;/script&gt;</div>"
        );

        expect(result[0]!.html).not.toContain("<script>");
    });
    it("should render void elements without closing tags", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRElement",
                            name: "br",
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain("<br>");
        expect(result[0]!.html).not.toContain("</br>");
    });
    it("should render img and input as void elements", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRElement",
                            name: "img",
                            children: []
                        },
                        {
                            type: "IRElement",
                            name: "input",
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain("<img>");
        expect(result[0]!.html).toContain("<input>");
        expect(result[0]!.html).not.toContain("</img>");
        expect(result[0]!.html).not.toContain("</input>");
    });
    it("should reject invalid HTML tag names", () => {
        const renderer = new TestHTMLRenderer();

        expect(() => {
            renderer.render({
                sites: [],
                standalonePages: [
                    {
                        type: "IRPage",
                        name: "Home",
                        scope: {
                            id: "scope_0",
                            symbols: []
                        },
                        children: [
                            {
                                type: "IRElement",
                                name: "div><script",
                                children: []
                            }
                        ]
                    }
                ]
            });
        }).toThrow("Invalid HTML tag name: div><script");
    });
    it("should render custom HTML elements", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRElement",
                            name: "my-component",
                            text: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Custom Content"
                                    }
                                ]
                            },
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            "<my-component>Custom Content</my-component>"
        );
    });
    it("should normalize HTML tag names to lowercase", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    scope: {
                        id: "scope_0",
                        symbols: []
                    },
                    children: [
                        {
                            type: "IRElement",
                            name: "DIV",
                            text: {
                                segments: [
                                    {
                                        type: "StaticText",
                                        value: "Hello"
                                    }
                                ]
                            },
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain("<div>Hello</div>");
        expect(result[0]!.html).not.toContain("<DIV>");
    });
    it("should render static HTML attributes", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            standalonePages: [
                {
                    id: createTestId(),
                    name: "Home",
                    children: [
                        {
                            id: createTestId(),
                            type: "IRElement",
                            name: "a",
                            attributes: [
                                {
                                    name: "href",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "/about"
                                    }
                                },
                                {
                                    name: "class",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "link"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ],
            sites: []
        });

        expect(result[0]!.html).toContain(
            '<a href="/about" class="link"></a>'
        );
    });

    it("should escape HTML in attribute values", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            standalonePages: [
                {
                    id: createTestId(),
                    name: "Home",
                    children: [
                        {
                            id: createTestId(),
                            type: "IRElement",
                            name: "div",
                            attributes: [
                                {
                                    name: "title",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: '"Hello" & World'
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ],
            sites: []
        });

        expect(result[0]!.html).toContain(
            'title="&quot;Hello&quot; &amp; World"'
        );
    });

    it("should render boolean HTML attributes", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            standalonePages: [
                {
                    id: createTestId(),
                    name: "Home",
                    children: [
                        {
                            id: createTestId(),
                            type: "IRElement",
                            name: "input",
                            attributes: [
                                {
                                    name: "disabled",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: ""
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ],
            sites: []
        });

        expect(result[0]!.html).toContain("<input disabled>");
    });
    it("should render dynamic string HTML attributes from state", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRState",
                            name: "placeholder",
                            symbolId: "symbol_0",
                            valueType: "string",
                            declarationOrder: 0,
                            initialValue: {
                                type: "IRStringLiteral",
                                value: "Enter your name"
                            }
                        },
                        {
                            type: "IRElement",
                            name: "input",
                            attributes: [
                                {
                                    name: "placeholder",
                                    value: {
                                        type: "DynamicAttributeValue",
                                        expression: {
                                            type: "IRIdentifier",
                                            name: "placeholder",
                                            symbolId: "symbol_0",
                                            valueType: "string"
                                        }
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<input placeholder="Enter your name">'
        );
    });

    it("should render dynamic number HTML attributes", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRState",
                            name: "count",
                            symbolId: "symbol_1",
                            valueType: "number",
                            declarationOrder: 0,
                            initialValue: {
                                type: "IRNumberLiteral",
                                value: 10
                            }
                        },
                        {
                            type: "IRElement",
                            name: "input",
                            attributes: [
                                {
                                    name: "value",
                                    value: {
                                        type: "DynamicAttributeValue",
                                        expression: {
                                            type: "IRIdentifier",
                                            name: "count",
                                            symbolId: "symbol_1",
                                            valueType: "number"
                                        }
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<input value="10">'
        );
    });

    it("should render dynamic boolean HTML attributes", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRState",
                            name: "isDisabled",
                            symbolId: "symbol_2",
                            valueType: "boolean",
                            declarationOrder: 0,
                            initialValue: {
                                type: "IRBooleanLiteral",
                                value: true
                            }
                        },
                        {
                            type: "IRElement",
                            name: "input",
                            attributes: [
                                {
                                    name: "disabled",
                                    value: {
                                        type: "DynamicAttributeValue",
                                        expression: {
                                            type: "IRIdentifier",
                                            name: "isDisabled",
                                            symbolId: "symbol_2",
                                            valueType: "boolean"
                                        }
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain("<input disabled>");
    });

    it("should omit dynamic boolean attributes when state is false", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRState",
                            name: "isDisabled",
                            symbolId: "symbol_3",
                            valueType: "boolean",
                            declarationOrder: 0,
                            initialValue: {
                                type: "IRBooleanLiteral",
                                value: false
                            }
                        },
                        {
                            type: "IRElement",
                            name: "input",
                            attributes: [
                                {
                                    name: "disabled",
                                    value: {
                                        type: "DynamicAttributeValue",
                                        expression: {
                                            type: "IRIdentifier",
                                            name: "isDisabled",
                                            symbolId: "symbol_3",
                                            valueType: "boolean"
                                        }
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain("<input>");
        expect(result[0]!.html).not.toContain("disabled");
    });

    it("should escape HTML in dynamic attribute values", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRState",
                            name: "userInput",
                            symbolId: "symbol_4",
                            valueType: "string",
                            declarationOrder: 0,
                            initialValue: {
                                type: "IRStringLiteral",
                                value: '"Hello" & <World>'
                            }
                        },
                        {
                            type: "IRElement",
                            name: "div",
                            attributes: [
                                {
                                    name: "title",
                                    value: {
                                        type: "DynamicAttributeValue",
                                        expression: {
                                            type: "IRIdentifier",
                                            name: "userInput",
                                            symbolId: "symbol_4",
                                            valueType: "string"
                                        }
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            'title="&quot;Hello&quot; &amp; &lt;World&gt;"'
        );

        expect(result[0]!.html).not.toContain(
            'title="\"Hello\" & <World>"'
        );
    });
    it("should reject javascript URLs in static attributes", () => {
        const renderer = new TestHTMLRenderer();

        expect(() => {
            renderer.render({
                sites: [],
                standalonePages: [
                    {
                        type: "IRPage",
                        name: "Home",
                        children: [
                            {
                                type: "IRElement",
                                name: "a",
                                attributes: [
                                    {
                                        name: "href",
                                        value: {
                                            type: "StaticAttributeValue",
                                            value: "javascript:alert(1)"
                                        }
                                    }
                                ],
                                children: []
                            }
                        ]
                    }
                ]
            });
        }).toThrow("Unsafe URL in HTML attribute 'href'");
    });

    it("should reject javascript URLs in dynamic attributes", () => {
        const renderer = new TestHTMLRenderer();

        expect(() => {
            renderer.render({
                sites: [],
                standalonePages: [
                    {
                        type: "IRPage",
                        name: "Home",
                        children: [
                            {
                                type: "IRState",
                                name: "target",
                                symbolId: "symbol_5",
                                valueType: "string",
                                declarationOrder: 0,
                                initialValue: {
                                    type: "IRStringLiteral",
                                    value: "javascript:alert(1)"
                                }
                            },
                            {
                                type: "IRElement",
                                name: "a",
                                attributes: [
                                    {
                                        name: "href",
                                        value: {
                                            type: "DynamicAttributeValue",
                                            expression: {
                                                type: "IRIdentifier",
                                                name: "target",
                                                symbolId: "symbol_5",
                                                valueType: "string"
                                            }
                                        }
                                    }
                                ],
                                children: []
                            }
                        ]
                    }
                ]
            });
        }).toThrow("Unsafe URL in HTML attribute 'href'");
    });

    it("should reject dangerous URL protocols regardless of case", () => {
        const renderer = new TestHTMLRenderer();

        expect(() => {
            renderer.render({
                sites: [],
                standalonePages: [
                    {
                        type: "IRPage",
                        name: "Home",
                        children: [
                            {
                                type: "IRElement",
                                name: "a",
                                attributes: [
                                    {
                                        name: "href",
                                        value: {
                                            type: "StaticAttributeValue",
                                            value: "JaVaScRiPt:alert(1)"
                                        }
                                    }
                                ],
                                children: []
                            }
                        ]
                    }
                ]
            });
        }).toThrow("Unsafe URL");
    });

    it("should allow safe URLs in HTML attributes", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRElement",
                            name: "a",
                            attributes: [
                                {
                                    name: "href",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "https://example.com/about"
                                    }
                                },
                                {
                                    name: "src",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "/images/logo.png"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            '<a href="https://example.com/about" src="/images/logo.png"></a>'
        );
    });
    it("should allow relative URLs", () => {
        const renderer = new TestHTMLRenderer();

        const urls = [
            "/about",
            "./image.png",
            "../page",
            "#section",
            "?page=2"
        ];

        for (const url of urls) {
            const result = renderer.render({
                sites: [],
                standalonePages: [
                    {
                        type: "IRPage",
                        name: "Home",
                        children: [
                            {
                                type: "IRElement",
                                name: "a",
                                attributes: [
                                    {
                                        name: "href",
                                        value: {
                                            type: "StaticAttributeValue",
                                            value: url
                                        }
                                    }
                                ],
                                children: []
                            }
                        ]
                    }
                ]
            });

            expect(result[0]!.html).toContain(`href="${url}"`);
        }
    });

    it("should allow safe URL protocols", () => {
        const renderer = new TestHTMLRenderer();

        const urls = [
            "https://example.com",
            "http://example.com",
            "mailto:test@example.com",
            "tel:+123456789",
            "ftp://example.com"
        ];

        for (const url of urls) {
            expect(() => renderer.render({
                sites: [],
                standalonePages: [
                    {
                        type: "IRPage",
                        name: "Home",
                        children: [
                            {
                                type: "IRElement",
                                name: "a",
                                attributes: [
                                    {
                                        name: "href",
                                        value: {
                                            type: "StaticAttributeValue",
                                            value: url
                                        }
                                    }
                                ],
                                children: []
                            }
                        ]
                    }
                ]
            })).not.toThrow();
        }
    });

    it("should reject unknown URL protocols", () => {
        const renderer = new TestHTMLRenderer();

        expect(() => renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRElement",
                            name: "a",
                            attributes: [
                                {
                                    name: "href",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "custom:payload"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        })).toThrow("Unsafe URL");
    });

    it("should reject encoded URL schemes", () => {
        const renderer = new TestHTMLRenderer();

        expect(() => renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRElement",
                            name: "a",
                            attributes: [
                                {
                                    name: "href",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "%6Aavascript:alert(1)"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        })).toThrow("Unsafe URL");
    });

    it("should reject URL values containing control characters", () => {
        const renderer = new TestHTMLRenderer();

        expect(() => renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRElement",
                            name: "a",
                            attributes: [
                                {
                                    name: "href",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "java\nscript:alert(1)"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        })).toThrow("Unsafe URL");
    });
    it("should render valid srcset with width descriptors", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRElement",
                            name: "img",
                            attributes: [
                                {
                                    name: "srcset",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "/small.jpg 480w, /large.jpg 1024w"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            'srcset="/small.jpg 480w, /large.jpg 1024w"'
        );
    });

    it("should render valid srcset with density descriptors", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRElement",
                            name: "img",
                            attributes: [
                                {
                                    name: "srcset",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "/image.png 1x, /image@2x.png 2x"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result[0]!.html).toContain(
            'srcset="/image.png 1x, /image@2x.png 2x"'
        );
    });

    it("should reject javascript URLs in srcset", () => {
        const renderer = new TestHTMLRenderer();

        expect(() => renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRElement",
                            name: "img",
                            attributes: [
                                {
                                    name: "srcset",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "/safe.jpg 1x, javascript:alert(1) 2x"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        })).toThrow("Unsafe URL");
    });

    it("should reject invalid srcset descriptors", () => {
        const renderer = new TestHTMLRenderer();

        expect(() => renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRElement",
                            name: "img",
                            attributes: [
                                {
                                    name: "srcset",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "/image.jpg invalid"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        })).toThrow("Unsafe URL");
    });

    it("should allow commas inside srcset URLs", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    children: [
                        {
                            type: "IRElement",
                            name: "img",
                            attributes: [
                                {
                                    name: "srcset",
                                    value: {
                                        type: "StaticAttributeValue",
                                        value: "/image,a.jpg 1x, /image,b.jpg 2x"
                                    }
                                }
                            ],
                            children: []
                        }
                    ]
                }
            ]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            'srcset="/image,a.jpg 1x, /image,b.jpg 2x"'
        );
    });

    it("should reject mixed width and density descriptors", () => {
        const renderer = new TestHTMLRenderer();

        expect(() =>
            renderer.render({
                standalonePages: [
                    {
                        name: "Home",
                        children: [
                            {
                                type: "IRElement",
                                name: "img",
                                attributes: [
                                    {
                                        name: "srcset",
                                        value: {
                                            type: "StaticAttributeValue",
                                            value: "/small.jpg 480w, /large.jpg 2x"
                                        }
                                    }
                                ],
                                children: []
                            }
                        ]
                    }
                ]
            } as unknown as IRProgram)
        ).toThrow();
    });

    it("should reject multiple descriptors for one srcset candidate", () => {
        const renderer = new TestHTMLRenderer();

        expect(() =>
            renderer.render({
                standalonePages: [
                    {
                        name: "Home",
                        children: [
                            {
                                type: "IRElement",
                                name: "img",
                                attributes: [
                                    {
                                        name: "srcset",
                                        value: {
                                            type: "StaticAttributeValue",
                                            value: "/image.jpg 480w 2x"
                                        }
                                    }
                                ],
                                children: []
                            }
                        ]
                    }
                ]
            } as unknown as IRProgram)
        ).toThrow();
    });

    it("should reject empty srcset candidates", () => {
        const renderer = new TestHTMLRenderer();

        expect(() =>
            renderer.render({
                standalonePages: [
                    {
                        name: "Home",
                        children: [
                            {
                                type: "IRElement",
                                name: "img",
                                attributes: [
                                    {
                                        name: "srcset",
                                        value: {
                                            type: "StaticAttributeValue",
                                            value: "/small.jpg 1x,, /large.jpg 2x"
                                        }
                                    }
                                ],
                                children: []
                            }
                        ],
                        seo: undefined
                    }
                ]
            } as unknown as IRProgram)
        ).toThrow();
    });

    it("should render Open Graph metadata", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        openGraph: {
                            title: "Darbastan",
                            description: "Scaffolding platform",
                            type: "website",
                            url: "https://example.com",
                            image: "https://example.com/image.jpg",
                            siteName: "Darbastan",
                            locale: "en_US"
                        }
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        const html = result[0]!.html;

        expect(html).toContain('property="og:title" content="Darbastan"');
        expect(html).toContain('property="og:description" content="Scaffolding platform"');
        expect(html).toContain('property="og:type" content="website"');
        expect(html).toContain('property="og:url" content="https://example.com"');
        expect(html).toContain('property="og:image" content="https://example.com/image.jpg"');
        expect(html).toContain('property="og:site_name" content="Darbastan"');
        expect(html).toContain('property="og:locale" content="en_US"');
    });

    it("should escape Open Graph metadata values", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        openGraph: {
                            title: 'Test "Title" <Page>',
                            description: "A & B"
                        }
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        const html = result[0]!.html;

        expect(html).toContain(
            'content="Test &quot;Title&quot; &lt;Page&gt;"'
        );

        expect(html).toContain('content="A &amp; B"');
    });

    it("should omit empty Open Graph metadata fields", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        openGraph: {
                            title: "",
                            description: undefined,
                            type: "website"
                        }
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        const html = result[0]!.html;

        expect(html).toContain('property="og:type" content="website"');
        expect(html).not.toContain('property="og:title"');
        expect(html).not.toContain('property="og:description"');
    });

    it("should render Twitter Card metadata", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        twitter: {
                            card: "summary_large_image",
                            title: "Darbastan",
                            description: "Scaffolding platform",
                            image: "https://example.com/image.jpg",
                            site: "@darbastan",
                            creator: "@pakpour"
                        }
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        const html = result[0]!.html;

        expect(html).toContain('name="twitter:card" content="summary_large_image"');
        expect(html).toContain('name="twitter:title" content="Darbastan"');
        expect(html).toContain('name="twitter:description" content="Scaffolding platform"');
        expect(html).toContain('name="twitter:image" content="https://example.com/image.jpg"');
        expect(html).toContain('name="twitter:site" content="@darbastan"');
        expect(html).toContain('name="twitter:creator" content="@pakpour"');
    });

    it("should escape Twitter Card metadata values", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        twitter: {
                            title: 'Test "Title" <Page>',
                            description: "A & B"
                        }
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        const html = result[0]!.html;

        expect(html).toContain(
            'content="Test &quot;Title&quot; &lt;Page&gt;"'
        );

        expect(html).toContain('content="A &amp; B"');
    });

    it("should omit empty Twitter Card metadata fields", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        twitter: {
                            card: "summary",
                            title: "",
                            description: undefined
                        }
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        const html = result[0]!.html;

        expect(html).toContain('name="twitter:card" content="summary"');
        expect(html).not.toContain('name="twitter:title"');
        expect(html).not.toContain('name="twitter:description"');
    });
    it("should render favicon metadata", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        favicon: "/favicon.ico"
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            '<link rel="icon" href="/favicon.ico">'
        );
    });

    it("should render theme color metadata", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        themeColor: "#212529"
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            '<meta name="theme-color" content="#212529">'
        );
    });

    it("should escape favicon and theme color values", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        favicon: '/icon"><script>alert(1)</script>',
                        themeColor: '" onload="alert(1)'
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        const html = result[0]!.html;

        expect(html).toContain(
            '<link rel="icon" href="/icon&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;">'
        );

        expect(html).toContain(
            '<meta name="theme-color" content="&quot; onload=&quot;alert(1)">'
        );
    });
    it("should render JSON-LD structured data", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        structuredData: {
                            "@context": "https://schema.org",
                            "@type": "WebSite",
                            name: "pakpourUI"
                        }
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            '<script type="application/ld+json">'
        );

        expect(result[0]!.html).toContain(
            '"@type":"WebSite"'
        );

        expect(result[0]!.html).toContain(
            '"name":"pakpourUI"'
        );
    });

    it("should render multiple JSON-LD structured data objects", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        structuredData: [
                            {
                                "@type": "WebSite",
                                name: "pakpourUI"
                            },
                            {
                                "@type": "Organization",
                                name: "pakpourUI"
                            }
                        ]
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        const html = result[0]!.html;

        expect(
            html.match(/<script type="application\/ld\+json">/g)
        ).toHaveLength(2);

        expect(html).toContain('"@type":"WebSite"');
        expect(html).toContain('"@type":"Organization"');
    });

    it("should escape dangerous characters in JSON-LD data", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        structuredData: {
                            "@type": "WebSite",
                            name: '</script><script>alert("XSS")</script>'
                        }
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        const html = result[0]!.html;

        expect(html).toContain("\\u003c/script\\u003e");
        expect(html).toContain("\\u003cscript\\u003e");
        expect(html).not.toContain('</script><script>alert');
    });

    it("should not render JSON-LD when structured data is empty", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    name: "Home",
                    seo: {
                        structuredData: []
                    },
                    children: []
                }
            ]
        } as unknown as IRProgram);

        expect(result[0]!.html).not.toContain(
            'application/ld+json'
        );
    });
    it("should reject unsafe canonical URLs", () => {
        const renderer = new TestHTMLRenderer();

        expect(() =>
            renderer.render({
                sites: [],
                standalonePages: [{
                    name: "Home",
                    seo: {
                        canonical: "javascript:alert(1)"
                    },
                    children: []
                }]
            } as unknown as IRProgram)
        ).toThrow("Unsafe canonical URL");
    });

    it("should reject unsafe Open Graph URLs", () => {
        const renderer = new TestHTMLRenderer();

        expect(() =>
            renderer.render({
                sites: [],
                standalonePages: [{
                    name: "Home",
                    seo: {
                        openGraph: {
                            url: "javascript:alert(1)"
                        }
                    },
                    children: []
                }]
            } as unknown as IRProgram)
        ).toThrow("Unsafe Open Graph URL");
    });

    it("should reject unsafe Open Graph image URLs", () => {
        const renderer = new TestHTMLRenderer();

        expect(() =>
            renderer.render({
                sites: [],
                standalonePages: [{
                    name: "Home",
                    seo: {
                        openGraph: {
                            image: "data:text/html,<script>alert(1)</script>"
                        }
                    },
                    children: []
                }]
            } as unknown as IRProgram)
        ).toThrow("Unsafe Open Graph image URL");
    });

    it("should reject unsafe Twitter image URLs", () => {
        const renderer = new TestHTMLRenderer();

        expect(() =>
            renderer.render({
                sites: [],
                standalonePages: [{
                    name: "Home",
                    seo: {
                        twitter: {
                            image: "javascript:alert(1)"
                        }
                    },
                    children: []
                }]
            } as unknown as IRProgram)
        ).toThrow("Unsafe Twitter image URL");
    });

    it("should reject unsafe favicon URLs", () => {
        const renderer = new TestHTMLRenderer();

        expect(() =>
            renderer.render({
                sites: [],
                standalonePages: [{
                    name: "Home",
                    seo: {
                        favicon: "vbscript:alert(1)"
                    },
                    children: []
                }]
            } as unknown as IRProgram)
        ).toThrow("Unsafe favicon URL");
    });

    it("should allow safe canonical URLs", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [{
                name: "Home",
                seo: {
                    canonical: "https://example.com/page"
                },
                children: []
            }]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            'href="https://example.com/page"'
        );
    });

    it("should allow relative favicon URLs", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [{
                name: "Home",
                seo: {
                    favicon: "/favicon.ico"
                },
                children: []
            }]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            'href="/favicon.ico"'
        );
    });

    it("should allow safe Open Graph image URLs", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [{
                name: "Home",
                seo: {
                    openGraph: {
                        image: "https://example.com/images/preview.jpg"
                    }
                },
                children: []
            }]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            'content="https://example.com/images/preview.jpg"'
        );
    });

    it("should allow safe Twitter image URLs", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [{
                name: "Home",
                seo: {
                    twitter: {
                        image: "/images/twitter-card.jpg"
                    }
                },
                children: []
            }]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            'content="/images/twitter-card.jpg"'
        );
    });

    it("should allow safe Open Graph URLs", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [{
                name: "Home",
                seo: {
                    openGraph: {
                        url: "https://example.com"
                    }
                },
                children: []
            }]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            'content="https://example.com"'
        );
    });
    it("should generate independent CSS for multiple pages", () => {
        const renderer = new TestHTMLRenderer();

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: [
                        {
                            type: "IRLayout",
                            direction: "vertical",
                            children: []
                        }
                    ]
                },
                {
                    type: "IRPage",
                    name: "About",
                    children: [
                        {
                            type: "IRLayout",
                            direction: "horizontal",
                            children: []
                        }
                    ]
                }
            ]
        });

        expect(result).toHaveLength(2);

        expect(result[0]!.html).toContain(
            "flex-direction: column;"
        );

        expect(result[0]!.html).not.toContain(
            "flex-direction: row;"
        );

        expect(result[1]!.html).toContain(
            "flex-direction: row;"
        );

        expect(result[1]!.html).not.toContain(
            "flex-direction: column;"
        );

        expect(result[0]!.html).toContain(
            'class="pui-layout-1"'
        );

        expect(result[1]!.html).toContain(
            'class="pui-layout-1"'
        );
    });
    it("should render external stylesheet link", () => {
        const renderer = new HTMLRenderer(
            new Map(),
            "",
            "/assets/css/home.css"
        );

        const result = renderer.render({
            sites: [],
            standalonePages: [
                {
                    type: "IRPage",
                    name: "Home",
                    children: []
                }
            ]
        } as unknown as IRProgram);

        expect(result[0]!.html).toContain(
            '<link rel="stylesheet" href="/assets/css/home.css">'
        );

        expect(result[0]!.html).not.toContain("<style>");
    });

    it("should reject unsafe external stylesheet URLs", () => {
        expect(() => {
            new HTMLRenderer(
                new Map(),
                "",
                "javascript:alert(1)"
            );
        }).toThrow("Unsafe stylesheet URL");
    });
    

});