
import type {
    ProgramNode,
    SiteNode,
    SitePageNode,
    PageNode,
    ExpressionNode,
    StatementNode,
    ElementNode,
    ComponentNode,
    LayoutContentNode
} from "../ast";

import type { SemanticModel } from "../semantic-model";

import type {
    IRProgram,
    IRSite,
    IRPage,
    IRExpression,
    IRLayout,
    IRLayoutContent,
    IRHeading,
    IRParagraph,
    IRTextNode,
    IRIdentifier,
    IRAction,
    IRNavigate,
    IRCondition,
    IRSymbol,
    IRPageContent,
    IRElement,
    IRActionCommand,
    IRAssignment,
    IRState
} from "./ir";

function assertNever(value: never): never {
    throw new Error(
        `Unexpected expression: ${JSON.stringify(value)}`
    );
}

export class IRBuilder {
    constructor(
        private semanticModel: SemanticModel
    ) { }

    private nodeCounter = 0;
    private siteComponents = new Map<string, ComponentNode>();
    private componentStack: string[] = [];

    private createNodeId(prefix: string): string {
        return `${prefix}_${++this.nodeCounter}`;
    }


    public build(program: ProgramNode): IRProgram {
        this.nodeCounter = 0;
        const sites: IRSite[] = [];
        const standalonePages: IRPage[] = [];

        for (const statement of program.body) {
            switch (statement.type) {
                case "Site":
                    sites.push(this.buildSite(statement));
                    break;

                case "Page":
                    standalonePages.push(
                        this.buildLegacyPage(statement)
                    );
                    break;
            }
        }

        return {
            id: "ir_program",
            type: "IRProgram",
            sites,
            standalonePages
        };
    }




    private buildTextNode(
        text: import("../ast").TextNode,
        symbols: IRSymbol[]
    ): IRTextNode {
        const segments: IRTextNode["content"]["segments"] = [];
        const bindings = this.semanticModel.getTextBindings(text);
        const pattern = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;

        let lastIndex = 0;
        let match: RegExpExecArray | null;

        while ((match = pattern.exec(text.text)) !== null) {
            const name = match[1];
            if (!name) {
                continue;
            }
            const offset = match.index + 1;

            if (match.index > lastIndex) {
                segments.push({
                    type: "StaticText",
                    value: text.text.slice(lastIndex, match.index)
                });
            }

            const binding = bindings.find(
                item => item.name === name && item.offset === offset
            );

            if (!binding) {
                throw new Error(
                    `Missing semantic binding for text identifier: ${name}`
                );
            }

            const symbol = symbols.find(item => item.name === name);

            if (!symbol) {
                throw new Error(
                    `Missing page symbol for text identifier: ${name}`
                );
            }

            segments.push({
                type: "DynamicText",
                expression: {
                    id: this.createNodeId("text_identifier"),
                    type: "IRIdentifier",
                    name,
                    symbolId: symbol.id,
                    valueType: symbol.valueType
                }
            });

            lastIndex = pattern.lastIndex;
        }

        if (lastIndex < text.text.length) {
            segments.push({
                type: "StaticText",
                value: text.text.slice(lastIndex)
            });
        }

        if (segments.length === 0) {
            segments.push({
                type: "StaticText",
                value: text.text
            });
        }

        return {
            id: this.createNodeId("text"),
            type: "IRText",
            content: { segments },
            ...(text.span && { span: text.span })
        };
    }

    private buildSite(site: SiteNode): IRSite {
        this.siteComponents.clear();
        this.componentStack = [];

        for (const component of site.components) {
            if (!this.siteComponents.has(component.name)) {
                this.siteComponents.set(component.name, component);
            }
        }

        return {
            id: this.createNodeId("site"),
            type: "IRSite",
            name: site.name,
            pages: site.pages.map(page =>
                this.buildSitePage(page)
            )
        };
    }



    private buildSitePage(page: SitePageNode): IRPage {
        const scope = this.semanticModel.getPageScope(page);
        const route = this.semanticModel.getPageRoute(page);

        if (!scope) {
            throw new Error(
                `Missing semantic scope for page: ${page.name}`
            );
        }

        const symbols: IRSymbol[] = scope.symbols.map(symbol => ({
            id: symbol.id,
            name: symbol.name,
            kind: symbol.kind,
            valueType: symbol.valueType,
            declarationOrder: symbol.declarationOrder
        }));

        const seoNode = page.children.find(
            child => child.type === "Seo"
        );


        const children: IRPage["children"] = [];
        for (const child of page.children) {
            if (child.type === "State") {
                const symbol = this.semanticModel.getStateSymbol(child);

                if (!symbol) {
                    throw new Error(
                        `Missing semantic symbol for state: ${child.name}`
                    );
                }

                children.push({
                    id: symbol.id,
                    type: "IRState",
                    symbolId: symbol.id,
                    name: symbol.name,
                    valueType: symbol.valueType,
                    declarationOrder: symbol.declarationOrder,
                    initialValue: this.buildExpression(child.value, symbols)
                });
            }

            if (child.type === "Layout") {
                children.push(this.buildLayout(child, symbols));
            }
        }



        return {
            id: this.createNodeId("page"),
            type: "IRPage",
            name: page.name,
            ...(route !== undefined ? { route } : {}),
            scope: {
                id: scope.id,
                symbols: scope.symbols.map(symbol => ({
                    id: symbol.id,
                    name: symbol.name,
                    kind: symbol.kind,
                    valueType: symbol.valueType,
                    declarationOrder: symbol.declarationOrder
                }))
            },
            ...(seoNode && {
                seo: {
                    id: this.createNodeId("seo"),
                    type: "IRSeo" as const,
                    ...(seoNode.title !== undefined && {
                        title: seoNode.title
                    }),
                    ...(seoNode.description !== undefined && {
                        description: seoNode.description
                    }),
                    ...(seoNode.canonical !== undefined && {
                        canonical: seoNode.canonical
                    }),
                    ...(seoNode.index !== undefined && {
                        index: seoNode.index
                    })
                }
            }),
            children
        };
    }


    private buildHeading(
        heading: import("../ast").HeadingNode
    ): IRHeading {
        return {
            id: this.createNodeId("heading"),
            type: "IRHeading",
            level: heading.level,
            content: {
                segments: [
                    {
                        type: "StaticText",
                        value: heading.text
                    }
                ]
            },
            ...(heading.span && {
                span: heading.span
            })
        };
    }


    private buildParagraph(
        paragraph: import("../ast").ParagraphNode
    ): IRParagraph {
        return {
            id: this.createNodeId("paragraph"),
            type: "IRParagraph",
            content: {
                segments: [
                    {
                        type: "StaticText",
                        value: paragraph.text
                    }
                ]
            },
            ...(paragraph.span && {
                span: paragraph.span
            })
        };
    }




    private buildLayout(
        layout: import("../ast").LayoutNode,
        symbols: IRSymbol[]
    ): IRLayout {
        return {
            id: this.createNodeId("layout"),
            type: "IRLayout",
            direction: layout.direction,
            children: layout.children.flatMap(child =>
                this.buildLayoutContent(child, symbols)
            )
        };
    }

    private buildLayoutContent(
        child: LayoutContentNode,
        symbols: IRSymbol[]
    ): IRLayoutContent[] {
        switch (child.type) {
            case "Heading":
                return [this.buildHeading(child)];

            case "Paragraph":
                return [this.buildParagraph(child)];

            case "Text":
                return [this.buildTextNode(child, symbols)];

            case "Action":
                return [this.buildAction(child, symbols)];

            case "When":
                return [this.buildCondition(child, symbols)];

            case "Element":
                return [this.buildLegacyElement(child, symbols)];

            case "ComponentUse": {
                const component = this.siteComponents.get(child.name);

                if (!component) {
                    throw new Error(
                        `Unknown component: ${child.name}`
                    );
                }

                if (this.componentStack.includes(child.name)) {
                    throw new Error(
                        `Recursive component usage: ${[
                            ...this.componentStack,
                            child.name
                        ].join(" -> ")}`
                    );
                }

                this.componentStack.push(child.name);

                try {
                    const result = this.buildLayout(
                        component.layout,
                        symbols
                    );

                    return [result];
                } finally {
                    this.componentStack.pop();
                }
            }

            default:
                return assertNever(child);
        }
    }



    private buildAction(
        action: import("../ast").ActionNode,
        symbols: IRSymbol[]
    ): IRAction {
        const commands: IRActionCommand[] = action.children.map(
            command => {
                if (command.type === "Navigate") {
                    return {
                        id: this.createNodeId("navigate"),
                        type: "IRNavigate",
                        path: command.path,
                        ...(command.span && {
                            span: command.span
                        })
                    };
                }

                const symbol = symbols.find(
                    item => item.name === command.name
                );

                if (!symbol) {
                    throw new Error(
                        `Missing semantic symbol for assignment: ${command.name}`
                    );
                }

                return {
                    id: this.createNodeId("assignment"),
                    type: "IRAssignment",
                    symbolId: symbol.id,
                    name: command.name,
                    value: this.buildExpression(command.value, symbols),
                    ...(command.span && {
                        span: command.span
                    })
                };
            }
        );

        return {
            id: this.createNodeId("action"),
            type: "IRAction",
            label: action.label,
            commands,
            ...(action.span && {
                span: action.span
            })
        };
    }


    private buildCondition(
        condition: import("../ast").WhenNode,
        symbols: IRSymbol[]
    ): IRCondition {
        const children: IRLayoutContent[] =
            condition.children.flatMap(child =>
                this.buildLayoutContent(child, symbols)
            );

        return {
            id: this.createNodeId("condition"),
            type: "IRCondition",
            expression: this.buildExpression(condition.condition, symbols),
            children,
            ...(condition.span && {
                span: condition.span
            })
        };
    }



    private buildLegacyStatement(
        statement: StatementNode,
        symbols: IRSymbol[]
    ): IRPageContent {
        switch (statement.type) {
            case "State": {
                const symbol = this.semanticModel.getStateSymbol(statement);

                if (!symbol) {
                    throw new Error(
                        `Missing semantic symbol for state: ${statement.name}`
                    );
                }

                return {
                    id: symbol.id,
                    type: "IRState",
                    symbolId: symbol.id,
                    name: symbol.name,
                    valueType: symbol.valueType,
                    declarationOrder: symbol.declarationOrder,
                    initialValue: this.buildExpression(statement.value),
                    ...(statement.span && {
                        span: statement.span
                    })
                };
            }

            case "Assignment": {
                const symbol = symbols.find(
                    item => item.name === statement.name
                );

                if (!symbol) {
                    throw new Error(
                        `Missing semantic symbol for assignment: ${statement.name}`
                    );
                }

                return {
                    id: this.createNodeId("assignment"),
                    type: "IRAssignment",
                    symbolId: symbol.id,
                    name: statement.name,
                    value: this.buildExpression(statement.value),
                    ...(statement.span && {
                        span: statement.span
                    })
                };
            }

            case "Element":
                return this.buildLegacyElement(statement, symbols);

            default:
                throw new Error(
                    `Unsupported legacy statement: ${statement.type}`
                );
        }
    }


    private buildLegacyElement(
        element: ElementNode,
        symbols: IRSymbol[]
    ): IRElement {
        const children: IRPageContent[] = element.children.map(
            statement => this.buildLegacyStatement(statement, symbols)
        );

        let text: IRElement["text"];

        if (element.text !== undefined) {
            const segments: NonNullable<IRElement["text"]>["segments"] = [];
            const bindings = this.semanticModel.getTextBindings(element);
            const pattern = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;

            let lastIndex = 0;
            let match: RegExpExecArray | null;

            while ((match = pattern.exec(element.text)) !== null) {
                const name = match[1];
                const offset = match.index + 1;

                if (match.index > lastIndex) {
                    segments.push({
                        type: "StaticText",
                        value: element.text.slice(lastIndex, match.index)
                    });
                }

                const binding = bindings.find(
                    item => item.name === name && item.offset === offset
                );

                if (!binding) {
                    throw new Error(
                        `Missing semantic binding for text identifier: ${name}`
                    );
                }

                segments.push({
                    type: "DynamicText",
                    expression: {
                        id: this.createNodeId("text_identifier"),
                        type: "IRIdentifier",
                        name: binding.name,
                        symbolId: binding.symbol.id,
                        valueType: binding.symbol.valueType
                    }
                });

                lastIndex = pattern.lastIndex;
            }

            if (lastIndex < element.text.length) {
                segments.push({
                    type: "StaticText",
                    value: element.text.slice(lastIndex)
                });
            }

            if (segments.length === 0) {
                segments.push({
                    type: "StaticText",
                    value: element.text
                });
            }

            text = { segments };
        }

        return {
            id: this.createNodeId("element"),
            type: "IRElement",
            name: element.name,
            ...(text !== undefined && { text }),
            children,
            ...(element.span && {
                span: element.span
            })
        };
    }




    private buildLegacyPage(page: PageNode): IRPage {
        const scope = this.semanticModel.getPageScope(page);
        const route = this.semanticModel.getPageRoute(page);

        if (!scope) {
            throw new Error(
                `Missing semantic scope for page: ${page.name}`
            );
        }

        const symbols: IRSymbol[] = scope.symbols.map(symbol => ({
            id: symbol.id,
            name: symbol.name,
            kind: symbol.kind,
            valueType: symbol.valueType,
            declarationOrder: symbol.declarationOrder
        }));

        const children: IRPageContent[] = page.children.map(
            statement => this.buildLegacyStatement(statement, symbols)
        );

        return {
            id: this.createNodeId("legacy_page"),
            type: "IRPage",
            name: page.name,
            ...(route !== undefined ? { route } : {}),
            scope: {
                id: scope.id,
                symbols
            },
            children
        };
    }




    private buildExpression(
        expression: ExpressionNode,
        symbols?: IRSymbol[]
    ): IRExpression {
        switch (expression.type) {
            case "NumberLiteral":
                return {
                    id: this.createNodeId("number"),
                    type: "IRNumberLiteral",
                    value: expression.value,
                    ...(expression.span && {
                        span: expression.span
                    })
                };

            case "StringLiteral":
                return {
                    id: this.createNodeId("string"),
                    type: "IRStringLiteral",
                    value: expression.value,
                    ...(expression.span && {
                        span: expression.span
                    })
                };

            case "BooleanLiteral":
                return {
                    id: this.createNodeId("boolean"),
                    type: "IRBooleanLiteral",
                    value: expression.value,
                    ...(expression.span && {
                        span: expression.span
                    })
                };
            case "Identifier": {
                const symbol = symbols
                    ? symbols.find(item => item.name === expression.name)
                    : this.semanticModel.getIdentifierSymbol(expression);

                if (!symbol) {
                    throw new Error(
                        `Missing semantic symbol for identifier: ${expression.name}`
                    );
                }

                return {
                    id: this.createNodeId("identifier"),
                    type: "IRIdentifier",
                    name: expression.name,
                    symbolId: symbol.id,
                    valueType: symbol.valueType,
                    ...(expression.span && {
                        span: expression.span
                    })
                };
            }
            case "BinaryExpression":
                return {
                    id: this.createNodeId("binary"),
                    type: "IRBinaryExpression",
                    operator: expression.operator,
                    left: this.buildExpression(expression.left, symbols),
                    right: this.buildExpression(expression.right, symbols),
                    valueType: this.semanticModel.getExpressionType(expression),
                    ...(expression.span && {
                        span: expression.span
                    })
                };
            case "UnaryExpression":
                return {
                    id: this.createNodeId("unary"),
                    type: "IRUnaryExpression",
                    operator: expression.operator,
                    argument: this.buildExpression(expression.argument, symbols),
                    valueType: this.semanticModel.getExpressionType(expression),
                    ...(expression.span && {
                        span: expression.span
                    })
                };

            default:
                return assertNever(expression);
        }
    }

}
