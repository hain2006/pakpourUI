
import type {
    IRProgram,
    IRPage,
    IRExpression,
    IRText,
    IRPageContent,
    IRLayoutContent
} from "./ir";

export class IRCodeGenerator {
    private lines: string[] = [];
    private stateVariables = new Map<string, string>();
    private layoutClasses = new Map<string, string>();
    private stateCounter = 0;
    private elementCounter = 0;

    private emit(code: string): void {
        this.lines.push(code);
    }

    public generate(
        program: IRProgram,
        layoutClasses?: Map<string, string>
    ): string {
        this.lines = [];
        this.stateVariables.clear();
        this.stateCounter = 0;
        this.elementCounter = 0;
        this.layoutClasses = new Map(layoutClasses);

        this.emit(
            'import { signal, createElement, bindText, bindTextRange, createScope, createPageScope, createHydrationPageScope, createHydrationConditionScope, findHydrationElement, findHydrationRange, onCleanup } from "./runtime.js";'
        );
        this.emit("");
        this.emit("const pageScopes = new WeakMap();");
        this.emit("const hydrationPageScopes = new WeakMap();");
        this.emit("");

        const pages: IRPage[] = [
            ...program.standalonePages,
            ...program.sites.flatMap(site => site.pages)
        ];

        pages.forEach((page, index) => {
            this.generatePage(page, index);
            this.emit("");
            this.generateHydrationPage(page, index);
            this.emit("");
        });

        // CSR entry point
        this.emit("export function render(root, pageId) {");
        this.emit("  let pageScope = pageScopes.get(root);");
        this.emit("  if (!pageScope) {");
        this.emit("    pageScope = createPageScope(root);");
        this.emit("    pageScopes.set(root, pageScope);");
        this.emit("  }");
        this.emit("");
        this.emit("  switch (pageId) {");

        pages.forEach((page, index) => {
            this.emit(`    case ${JSON.stringify(page.id)}:`);
            this.emit("      pageScope.render(() => {");
            this.emit(`        renderPage${index}(root);`);
            this.emit("      });");
            this.emit("      break;");
        });

        this.emit("    default:");
        this.emit('      throw new Error(`Unknown page: ${pageId}`);');
        this.emit("  }");
        this.emit("}");
        this.emit("");

        // SSR hydration entry point
        this.emit("export function hydrate(root, pageId) {");
        this.emit("  let pageScope = hydrationPageScopes.get(root);");
        this.emit("  if (!pageScope) {");
        this.emit("    pageScope = createHydrationPageScope(root);");
        this.emit("    hydrationPageScopes.set(root, pageScope);");
        this.emit("  }");
        this.emit("");
        this.emit("  switch (pageId) {");

        pages.forEach((page, index) => {
            this.emit(`    case ${JSON.stringify(page.id)}:`);
            this.emit("      pageScope.hydrate(() => {");
            this.emit(`        hydratePage${index}(root);`);
            this.emit("      });");
            this.emit("      break;");
        });

        this.emit("    default:");
        this.emit('      throw new Error(`Unknown page: ${pageId}`);');
        this.emit("  }");
        this.emit("}");
        this.emit("");

        // Dispose both kinds of page scopes.
        this.emit("export function disposePage(root) {");
        this.emit("  const pageScope = pageScopes.get(root);");
        this.emit("  if (pageScope) {");
        this.emit("    pageScope.dispose();");
        this.emit("    pageScopes.delete(root);");
        this.emit("  }");
        this.emit("");
        this.emit("  const hydrationScope = hydrationPageScopes.get(root);");
        this.emit("  if (hydrationScope) {");
        this.emit("    hydrationScope.dispose();");
        this.emit("    hydrationPageScopes.delete(root);");
        this.emit("  }");
        this.emit("}");

        return this.lines.join("\n");
    }

    private generatePage(page: IRPage, index: number): void {
        this.emit(`export function renderPage${index}(root) {`);
        this.emit(`  // Page: ${page.name}`);

        this.stateVariables.clear();
        this.generateStateDeclarations(page);

        this.generateChildren(page.children, "root");

        this.emit("}");
    }

    private generateHydrationPage(
        page: IRPage,
        index: number
    ): void {
        this.emit(`export function hydratePage${index}(root) {`);
        this.emit(`  // Hydrate page: ${page.name}`);

        this.stateVariables.clear();
        this.generateStateDeclarations(page);

        this.generateHydrationChildren(page.children);

        this.emit("}");
    }

    private generateStateDeclarations(page: IRPage): void {
        const states = page.children.filter(
            child => child.type === "IRState"
        );

        // First pass: register state variables.
        for (const state of states) {
            const variableName = `state${this.stateCounter++}`;

            this.stateVariables.set(
                state.symbolId,
                variableName
            );
        }

        // Second pass: generate state declarations.
        for (const state of states) {
            const variableName = this.stateVariables.get(
                state.symbolId
            )!;

            const initialValue = this.generateExpression(
                state.initialValue
            );

            this.emit(
                `  const ${variableName} = signal(${initialValue});`
            );
        }
    }

    private generateChildren(
        children: (IRPageContent | IRLayoutContent)[],
        parent: string
    ): void {
        for (const child of children) {
            switch (child.type) {
                case "IRState":
                    break;

                case "IRAssignment": {
                    const variableName = this.stateVariables.get(
                        child.symbolId
                    );

                    if (!variableName) {
                        throw new Error(
                            `Unknown state symbol: ${child.symbolId}`
                        );
                    }

                    const value = this.generateExpression(child.value);

                    this.emit(
                        `  ${variableName}.value = ${value};`
                    );
                    break;
                }

                case "IRLayout": {
                    const element = `element${this.elementCounter++}`;

                    this.emit(
                        `  const ${element} = createElement("div");`
                    );

                    const className = this.layoutClasses.get(child.id);

                    if (className) {
                        this.emit(
                            `  ${element}.className = ${JSON.stringify(className)};`
                        );
                    } else {
                        this.emit(
                            `  ${element}.style.display = "flex";`
                        );

                        this.emit(
                            `  ${element}.style.flexDirection = "${child.direction === "vertical" ? "column" : "row"}";`
                        );
                    }

                    this.emit(
                        `  ${parent}.appendChild(${element});`
                    );

                    this.generateChildren(child.children, element);
                    break;


                }

                case "IRHeading": {
                    const element = `element${this.elementCounter++}`;

                    this.emit(
                        `  const ${element} = createElement("h${child.level}");`
                    );
                    this.emit(
                        `  bindText(${element}, ${this.generateText(child.content)});`
                    );
                    this.emit(
                        `  ${parent}.appendChild(${element});`
                    );
                    break;
                }

                case "IRParagraph": {
                    const element = `element${this.elementCounter++}`;

                    this.emit(
                        `  const ${element} = createElement("p");`
                    );
                    this.emit(
                        `  bindText(${element}, ${this.generateText(child.content)});`
                    );
                    this.emit(
                        `  ${parent}.appendChild(${element});`
                    );
                    break;
                }

                case "IRText": {
                    const element = `text${this.elementCounter++}`;

                    this.emit(
                        `  const ${element} = createElement("span");`
                    );
                    this.emit(
                        `  bindText(${element}, ${this.generateText(child.content)});`
                    );
                    this.emit(
                        `  ${parent}.appendChild(${element});`
                    );
                    break;
                }

                case "IRAction":
                    this.generateAction(child, parent);
                    break;

                case "IRCondition": {
                    const condition = this.generateExpression(
                        child.expression
                    );

                    const scopeId = this.elementCounter++;
                    const scopeName = `scope${scopeId}`;
                    const scopeElement = `scopeElement${scopeId}`;

                    this.emit(
                        `  const ${scopeName} = createScope(${parent}, ${scopeElement} => {`
                    );
                    this.emit(`    if (${condition}) {`);

                    this.generateChildren(
                        child.children,
                        scopeElement
                    );

                    this.emit("    }");
                    this.emit("  });");
                    break;
                }

                case "IRElement": {
                    const element = `element${this.elementCounter++}`;

                    this.emit(
                        `  const ${element} = createElement(${JSON.stringify(child.name)});`
                    );

                    if (child.text) {
                        this.emit(
                            `  bindText(${element}, ${this.generateText(child.text)});`
                        );
                    }

                    this.emit(
                        `  ${parent}.appendChild(${element});`
                    );

                    this.generateChildren(child.children, element);
                    break;
                }

                default: {
                    const exhaustiveCheck: never = child;

                    throw new Error(
                        `Unknown IR node: ${exhaustiveCheck}`
                    );
                }
            }
        }
    }

    private generateHydrationChildren(
        children: (IRPageContent | IRLayoutContent)[]
    ): void {
        for (const child of children) {
            switch (child.type) {
                case "IRState":
                    break;

                case "IRAssignment": {
                    const variableName = this.stateVariables.get(
                        child.symbolId
                    );

                    if (!variableName) {
                        throw new Error(
                            `Unknown state symbol: ${child.symbolId}`
                        );
                    }

                    const value = this.generateExpression(child.value);

                    this.emit(
                        `  ${variableName}.value = ${value};`
                    );
                    break;
                }

                case "IRLayout": {
                    const element = `element${this.elementCounter++}`;

                    this.emit(
                        `  const ${element} = findHydrationElement(root, ${JSON.stringify(child.id)});`
                    );

                    this.generateHydrationChildren(child.children);
                    break;
                }

                case "IRHeading":
                case "IRParagraph":
                case "IRText": {
                    const element = `element${this.elementCounter++}`;

                    this.emit(
                        `  const ${element} = findHydrationElement(root, ${JSON.stringify(child.id)});`
                    );

                    this.emit(
                        `  bindText(${element}, ${this.generateText(child.content)});`
                    );
                    break;
                }

                case "IRAction":
                    this.generateHydrationAction(child);
                    break;

                case "IRCondition": {
                    const condition = this.generateExpression(
                        child.expression
                    );

                    const range = `conditionRange${this.elementCounter++}`;

                    this.emit(
                        `  const ${range} = findHydrationRange(root, "condition", ${JSON.stringify(child.id)});`
                    );

                    this.emit(
                        `  createHydrationConditionScope(${range}.start, ${range}.end,`
                    );

                    this.emit(
                        `    () => ${condition},`
                    );

                    this.emit(
                        `    () => {`
                    );

                    this.generateHydrationChildren(child.children);

                    this.emit(
                        `    },`
                    );

                    this.emit(
                        `    fragment => {`
                    );

                    this.generateChildren(
                        child.children,
                        "fragment"
                    );

                    this.emit(
                        `    }`
                    );

                    this.emit(
                        `  );`
                    );

                    break;
                }

                case "IRElement": {
                    const element = `element${this.elementCounter++}`;

                    this.emit(
                        `  const ${element} = findHydrationElement(root, ${JSON.stringify(child.id)});`
                    );

                    if (child.text) {
                        const range = `range${this.elementCounter++}`;

                        this.emit(
                            `  const ${range} = findHydrationRange(root, "text", ${JSON.stringify(child.id)});`
                        );

                        this.emit(
                            `  bindTextRange(${range}.start, ${range}.end, ${this.generateText(child.text)});`
                        );
                    }

                    if (child.name.toLowerCase() === "button") {
                        this.generateElementAction(element, child.children);
                    } else {
                        this.generateHydrationChildren(child.children);
                    }
                    break;
                }

                default: {
                    const exhaustiveCheck: never = child;

                    throw new Error(
                        `Unknown hydration IR node: ${exhaustiveCheck}`
                    );
                }
            }
        }
    }

    private generateHydrationAction(
        action: Extract<IRPageContent, { type: "IRAction" }>
    ): void {
        const element = `element${this.elementCounter++}`;
        const handler = `handler${this.elementCounter++}`;

        this.emit(
            `  const ${element} = findHydrationElement(root, ${JSON.stringify(action.id)});`
        );

        this.emit(`  const ${handler} = () => {`);

        for (const command of action.commands) {
            switch (command.type) {
                case "IRNavigate":
                    this.emit(
                        `    window.location.href = ${JSON.stringify(command.path)};`
                    );
                    break;

                case "IRAssignment": {
                    const variableName = this.stateVariables.get(
                        command.symbolId
                    );

                    if (!variableName) {
                        throw new Error(
                            `Unknown state symbol: ${command.symbolId}`
                        );
                    }

                    const value = this.generateExpression(command.value);

                    this.emit(
                        `    ${variableName}.value = ${value};`
                    );
                    break;
                }

                default: {
                    const exhaustiveCheck: never = command;

                    throw new Error(
                        `Unsupported action command: ${exhaustiveCheck}`
                    );
                }
            }
        }

        this.emit("  };");

        this.emit(
            `  ${element}.addEventListener("click", ${handler});`
        );

        this.emit(
            `  onCleanup(() => ${element}.removeEventListener("click", ${handler}));`
        );
    }

    private generateExpression(
        expression: IRExpression
    ): string {
        switch (expression.type) {
            case "IRNumberLiteral":
                return String(expression.value);

            case "IRStringLiteral":
                return JSON.stringify(expression.value);

            case "IRBooleanLiteral":
                return String(expression.value);

            case "IRIdentifier": {
                const variableName = this.stateVariables.get(
                    expression.symbolId
                );

                if (!variableName) {
                    throw new Error(
                        `Unknown state symbol: ${expression.symbolId}`
                    );
                }

                return `${variableName}.value`;
            }

            case "IRBinaryExpression": {
                const allowedOperators = [
                    "+", "-", "*", "/", "%",
                    "==", "!=", "===", "!==",
                    "<", ">", "<=", ">=",
                    "&&", "||"
                ];

                if (!allowedOperators.includes(expression.operator)) {
                    throw new Error(
                        `Unsupported binary operator: ${expression.operator}`
                    );
                }

                const left = this.generateExpression(expression.left);
                const right = this.generateExpression(expression.right);

                return `(${left} ${expression.operator} ${right})`;
            }

            case "IRUnaryExpression": {
                const allowedOperators = ["!", "+", "-"];

                if (!allowedOperators.includes(expression.operator)) {
                    throw new Error(
                        `Unsupported unary operator: ${expression.operator}`
                    );
                }

                const argument = this.generateExpression(
                    expression.argument
                );

                return `(${expression.operator}${argument})`;
            }

            default: {
                const exhaustiveCheck: never = expression;

                throw new Error(
                    `Unknown expression: ${exhaustiveCheck}`
                );
            }
        }
    }

    private generateText(text: IRText): string {
        const segments = text.segments.map(segment => {
            if (segment.type === "StaticText") {
                return segment.value
                    .replace(/`/g, "\\`")
                    .replace(/\$\{/g, "\\${");
            }

            return `\${${this.generateExpression(segment.expression)}}`;
        });

        return `() => \`${segments.join("")}\``;
    }

    private generateElementAction(
        element: string,
        children: IRPageContent[]
    ): void {
        const assignments = children.filter(
            child => child.type === "IRAssignment"
        );

        if (assignments.length === 0) {
            return;
        }

        const handler = `handler${this.elementCounter++}`;

        this.emit(`  const ${handler} = () => {`);

        for (const assignment of assignments) {
            if (assignment.type !== "IRAssignment") {
                continue;
            }

            const variableName = this.stateVariables.get(
                assignment.symbolId
            );

            if (!variableName) {
                throw new Error(
                    `Unknown state symbol: ${assignment.symbolId}`
                );
            }

            const value = this.generateExpression(assignment.value);

            this.emit(
                `    ${variableName}.value = ${value};`
            );
        }

        this.emit("  };");

        this.emit(
            `  ${element}.addEventListener("click", ${handler});`
        );

        this.emit(
            `  onCleanup(() => ${element}.removeEventListener("click", ${handler}));`
        );
    }

    private generateAction(
        action: Extract<IRPageContent, { type: "IRAction" }>,
        parent: string
    ): void {
        const element = `element${this.elementCounter++}`;

        this.emit(
            `  const ${element} = createElement("button");`
        );
        this.emit(
            `  ${element}.textContent = ${JSON.stringify(action.label)};`
        );
        this.emit(
            `  ${element}.addEventListener("click", () => {`
        );

        for (const command of action.commands) {
            switch (command.type) {
                case "IRNavigate":
                    this.emit(
                        `    window.location.href = ${JSON.stringify(command.path)};`
                    );
                    break;

                case "IRAssignment": {
                    const variableName = this.stateVariables.get(
                        command.symbolId
                    );

                    if (!variableName) {
                        throw new Error(
                            `Unknown state symbol: ${command.symbolId}`
                        );
                    }

                    const value = this.generateExpression(command.value);

                    this.emit(
                        `    ${variableName}.value = ${value};`
                    );
                    break;
                }

                default: {
                    const exhaustiveCheck: never = command;

                    throw new Error(
                        `Unsupported action command: ${exhaustiveCheck}`
                    );
                }
            }
        }

        this.emit("  });");
        this.emit(
            `  ${parent}.appendChild(${element});`
        );
    }
}
