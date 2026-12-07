# pakpourUI

**One Language. Websites & Web Applications.**

pakpourUI is an experimental, independent UI programming language and compiler built with TypeScript.

It introduces a custom, readable programming language for building websites and interactive web applications. Developers describe their interfaces using `.pui` source files, which are processed by a dedicated compiler and rendered into semantic HTML, CSS, and JavaScript.

Unlike frameworks built around a Virtual DOM, pakpourUI explores a compiler-first architecture that generates HTML before client-side JavaScript runs and uses a lightweight signal-based runtime for interactivity.

pakpourUI is not a wrapper around React, Vue, Svelte, or another JavaScript framework. It has its own language, compiler, intermediate representation, rendering system, and reactive runtime.

The long-term vision is to create an independent ecosystem for building websites and web applications with one language.

---

## Project Vision

The goal of pakpourUI is to provide an independent programming language for building modern websites and interactive web applications.

The project follows these principles:

- **Independent Language:** A custom syntax and language specification.
- **Compiler-First Architecture:** A dedicated compiler pipeline with parsing, semantic analysis, and intermediate representation.
- **SEO-First Development:** SEO metadata and meaningful HTML are built into the language and compiler.
- **HTML-First Rendering:** Generate essential page content as HTML before client-side JavaScript execution.
- **Reactive Runtime:** Use a lightweight signal-based system for interactive behavior.
- **No Virtual DOM:** Update the DOM directly through reactive dependencies.
- **Unified Development:** Use one language for websites and web applications.
- **Minimal Dependencies:** Keep the core architecture independent of large UI frameworks.

These principles guide both the current implementation and future development.

---

## Current Features

### 1. Language and Compiler

pakpourUI includes a custom language implementation with the following capabilities:

- Custom lexer and tokenization system
- Parser and Abstract Syntax Tree (AST)
- Site declarations
- Page declarations
- Page routing
- SEO metadata declarations
- Layout declarations
- UI element declarations
- State declarations
- Variable assignments
- Arithmetic expressions
- Comparison expressions
- Conditional declarations using `when`
- Actions and navigation
- Basic reusable component declarations
- Component usage through `use`
- Source location tracking
- Character-level source position tracking

### 2. Semantic Analysis

The semantic analyzer validates program structure and declarations before code generation.

Implemented capabilities include:

- State declaration validation
- Duplicate declaration detection
- Undefined variable detection
- Declaration-order validation
- Independent page scopes
- Symbol table and semantic model
- Identifier-to-symbol binding
- Expression type inference
- Semantic diagnostics with source positions
- Component declaration validation
- Duplicate component detection
- Unknown component detection
- Recursive component usage detection
- Page route validation

### 3. Intermediate Representation (IR)

pakpourUI uses a dedicated Intermediate Representation as a common model for its compiler backends.

Current IR capabilities include:

- Program representation
- Site and page representation
- Page scopes and symbols
- SEO metadata representation
- Layout and element representation
- Static and dynamic text segments
- Static and dynamic attribute values
- Action and navigation nodes
- Conditional rendering nodes
- Assignment nodes
- Expression representation
- Semantic symbol references

The IR Builder converts semantically analyzed AST programs into the intermediate representation.

The basic component system is expanded during IR construction. Component declarations are resolved into their corresponding layout structures, without requiring a separate component runtime.

### 4. JavaScript Code Generation

The IR-based JavaScript generator produces JavaScript modules for interactive pages.

Implemented capabilities include:

- JavaScript module generation
- Page-specific rendering functions
- Page selection by page ID
- State variable generation
- Expression generation
- DOM element creation
- Reactive text binding
- Event handling
- Navigation actions
- State assignments inside action handlers
- Conditional rendering
- Hydration functions
- Hydration of existing HTML elements
- Conditional hydration using HTML comment anchors
- Page-level lifecycle and cleanup integration

The generated JavaScript uses the pakpourUI runtime rather than depending on an external UI framework.

### 5. Reactive Runtime

pakpourUI includes an experimental signal-based reactive runtime.

Implemented capabilities include:

- Reactive `signal()` values
- Reactive `effect()` execution
- Automatic dependency tracking
- Dynamic dependency updates
- Dependency cleanup
- Effect disposal through stop functions
- Nested effect support
- Effect stack management
- Cleanup registration
- Prevention of direct recursive execution of the same effect
- Error handling and effect stack restoration
- Scoped effect ownership

The runtime is designed to update dependent DOM content without using a Virtual DOM.

### 6. DOM Runtime

The DOM runtime provides the foundational operations required by generated JavaScript.

Implemented capabilities include:

- DOM element creation
- Attribute handling
- Class and style handling
- Event registration
- Static child rendering
- Reactive text binding
- Reactive text range binding
- Reactive child binding
- Scope creation
- Page-level scope management
- Hydration page scopes
- Conditional hydration scopes
- Cleanup registration and disposal

### 7. HTML Renderer and Server-Side Rendering

The IR-based HTML Renderer generates complete HTML documents from an `IRProgram`.

It supports:

- Complete HTML document generation
- Pages inside sites
- Page-specific output
- Semantic HTML generation
- Heading and text rendering
- Layout rendering
- Nested layouts and elements
- Static and dynamic text rendering
- Initial-state evaluation of conditional content
- HTML tag-name validation
- Void element handling
- HTML attribute rendering
- Static and dynamic attribute values
- Boolean HTML attributes
- Attribute-name validation
- HTML escaping
- Rejection of inline event-handler attributes
- URL protocol validation
- Rejection of unsafe URLs
- `srcset` validation and rendering
- External stylesheet links

The renderer generates the initial HTML before client-side JavaScript executes.

This allows essential page content and SEO metadata to be present in the initial document.

### 8. SEO Support

SEO metadata is part of the language and HTML rendering system.

Current SEO output includes:

- Page title
- Meta description
- Canonical URL
- Robots `noindex` directive
- Open Graph metadata
- Twitter Card metadata
- JSON-LD structured data
- Favicon metadata
- Theme color metadata

Dynamic text and attributes can be evaluated using the renderer's initial state model.

### 9. CSS Generator

pakpourUI includes a CSS generator integrated into the compiler build pipeline.

The CSS generator produces stylesheet output for page layouts and supported styling structures.

Generated CSS files are linked to their corresponding HTML documents.

The CSS system is intentionally basic in the MVP. More advanced styling capabilities and optimizations remain future work.

### 10. Basic Component System

pakpourUI supports basic reusable components declared at the site level.

Components can be used across pages belonging to the same site.

Example:

```pui
site "Darbastan" {
    component Header {
        layout horizontal {
            heading 1 "Darbastan"
            text "Scaffolding Services"
        }
    }

    component Footer {
        layout horizontal {
            text "© Darbastan"
        }
    }

    page "Home" {
        layout vertical {
            use Header
            heading 1 "Find Professional Scaffolders"
            use Footer
        }
    }
}
```

The current component system focuses on simple reusable layouts.

Advanced component properties, slots, composition, and plugin-based extensions are outside the current MVP scope.

### 11. Integrated Build Pipeline

pakpourUI includes an integrated compiler build pipeline.

The pipeline connects the major compiler stages:

1. Lexing
2. Parsing
3. Semantic analysis
4. AST to IR construction
5. Page and route collection
6. CSS generation
7. JavaScript code generation
8. Server-side HTML rendering
9. Runtime compilation
10. Output file generation

The build pipeline supports:

- Multiple pages
- Multiple sites
- Page-specific HTML output
- Site-specific output directories
- Separate CSS files
- Shared JavaScript output
- Runtime module generation
- Duplicate route validation
- Output path validation
- Build diagnostics
- Source filename reporting
- Cleanup of temporary runtime compilation files

The build process stops when compilation or semantic validation fails.

### 12. Hydration

The generated HTML can be connected to the client-side runtime through hydration.

Instead of recreating the entire page, the generated hydration functions locate existing server-rendered elements and attach reactive bindings and event listeners.

The current implementation supports:

- Page identification
- Hydration of existing DOM elements
- Reactive text binding
- Event listener registration
- Conditional hydration
- Hydration comment anchors
- Page-level cleanup

Hydration connects the server-rendered HTML with the interactive runtime.

---

## Language Examples

### 1. Building a Website

```pui
site "Darbastan" {
    page "Home" {
        seo {
            title "Scaffolding Services | Darbastan"
            description "Find scaffolding services worldwide."
            canonical "/"
            index true
        }

        layout vertical {
            heading 1 "Find Professional Scaffolders"
            text "Connect with scaffolding companies worldwide."

            action "Find Scaffolders" {
                navigate "/scaffolders"
            }
        }
    }
}
```

### 2. Building an Interactive Application

```pui
site "pakpourUI Demo" {
    page "Counter" {
        seo {
            title "Counter | pakpourUI"
            description "A simple interactive counter."
            index false
        }

        state count = 0

        layout vertical {
            heading 1 "Counter"
            text "Current value: {count}"

            action "Increase" {
                count = count + 1
            }

            action "Decrease" {
                count = count - 1
            }

            when count >= 10 {
                text "You reached 10!"
            }
        }
    }
}
```

These examples demonstrate the current language syntax and implemented compiler capabilities.

---

## Compiler Architecture

The current build architecture follows this pipeline:

```text
                  .pui Source
                       |
                       v
                     Lexer
                       |
                       v
                     Parser
                       |
                       v
                      AST
                       |
                       v
              Semantic Analyzer
                       |
                       v
                Semantic Model
                       |
                       v
              Intermediate Representation
                       |
                       v
                  IR Builder
                       |
             +---------+----------+
             |                    |
             v                    v
        CSS Generator       JavaScript Generator
             |                    |
             v                    v
        CSS Output          JavaScript Output
                                  |
                                  v
                            Runtime Modules

              Intermediate Representation
                       |
                       v
                  HTML Renderer
                       |
                       v
                  HTML Output
                       |
                       v
                Build Pipeline
                       |
                       v
                 Generated Site
                       |
                       v
                Client Hydration
                       |
                       v
                Reactive DOM Updates
```

The Intermediate Representation provides a shared foundation for the compiler backends.

The build pipeline coordinates the generation of HTML, CSS, JavaScript, and runtime files.

---

## Technology Stack

- **TypeScript** – Language implementation, compiler, and runtime
- **JavaScript** – Generated application code
- **Node.js** – Build environment
- **Vitest** – Automated testing
- **Vite** – Development server
- **happy-dom** – DOM testing environment

pakpourUI does not depend on React, Vue, Svelte, or another UI framework.

---

## Project Structure

High-level overview of the current source architecture:

```text
pakpourUI/
│
├── examples/
│   └── counter.pui
│
├── src/
│   ├── compiler/
│   │   ├── ast.ts
│   │   ├── diagnostics.ts
│   │   ├── generator.ts
│   │   ├── lexer.ts
│   │   ├── parser.ts
│   │   ├── routes.ts
│   │   ├── semantic-model.ts
│   │   ├── semantic.ts
│   │   ├── source-location.ts
│   │   ├── token.ts
│   │   ├── page-route.ts
│   │   │
│   │   ├── build/
│   │   │   ├── build-pipeline.ts
│   │   │   ├── build-pipeline.test.ts
│   │   │   └── build-pipeline.integration.test.ts
│   │   │
│   │   ├── css/
│   │   │   ├── css-generator.ts
│   │   │   └── css-generator.test.ts
│   │   │
│   │   ├── html/
│   │   │   ├── html-renderer.ts
│   │   │   ├── html-renderer.test.ts
│   │   │   └── html-renderer.hydration.test.ts
│   │   │
│   │   └── ir/
│   │       ├── ir.ts
│   │       ├── ir-builder.ts
│   │       ├── ir-builder.test.ts
│   │       ├── ir-code-generator.ts
│   │       └── ir-code-generator.test.ts
│   │
│   ├── runtime/
│   │   ├── index.ts
│   │   ├── reactive.ts
│   │   ├── reactive.test.ts
│   │   ├── dom.ts
│   │   ├── dom.test.ts
│   │   ├── scope.ts
│   │   ├── scope.test.ts
│   │   ├── hydration.ts
│   │   └── hydration.test.ts
│   │
│   ├── index.ts
│   └── runtime.ts
│
├── tests/
├── LANGUAGE-DESIGN.md
├── README.md
├── package.json
├── tsconfig.json
└── vite.config.ts
```

This is a high-level overview and does not list every test file.

---

## Development

### Requirements

- Node.js
- npm

### Install Dependencies

```bash
npm install
```

### Run Tests

```bash
npx vitest run
```

### TypeScript Validation

```bash
npx tsc --noEmit
```

### Build

```bash
npm run build
```

The build command compiles the example application and generates HTML, CSS, JavaScript, and runtime files inside the `dist/` directory.

### Run Development Server

```bash
npm run dev
```

The development command builds the example application and starts the Vite development server using the generated `dist/` directory.

Open the Counter demo:

```text
http://localhost:5173/sites/pakpourui-demo-1/counter/
```

The Counter example demonstrates:

- Server-rendered HTML
- SEO metadata
- Client-side hydration
- Reactive state updates
- Event handling
- Conditional rendering

---

## Testing Status

Latest verified local test run:

| Metric | Result |
|---|---:|
| Test files passed | 20 |
| Tests passed | 326 |
| TypeScript validation | Passed |

The test suite covers major compiler and runtime areas, including:

- Lexer
- Parser
- Semantic Analyzer
- Intermediate Representation
- JavaScript Code Generator
- HTML Renderer
- CSS Generator
- Build Pipeline
- SSR and Hydration
- Reactive Runtime
- DOM Runtime
- Scope and Lifecycle Management

These figures reflect the latest reported local test run and may change as development continues.

---

## MVP Scope

The current MVP focuses on delivering a working foundation for building multi-page websites and interactive web applications.

### Included in the MVP

- Custom `.pui` language
- Lexer, parser, and semantic analyzer
- Site and page declarations
- Page routing
- SEO metadata
- Server-side HTML rendering
- CSS generation
- JavaScript code generation
- Signal-based reactive runtime
- Client-side hydration
- Basic reusable component system
- Integrated build pipeline
- Multiple pages and multiple sites

### Outside the Current MVP Scope

The following capabilities are deferred until after the MVP:

- Advanced component properties and composition
- Slots and advanced component APIs
- Plugin ecosystem
- Advanced HMR and DevTools
- Streaming SSR
- Complex type system
- Advanced production optimization

The goal is to complete a reliable, usable compiler workflow before expanding the language and tooling.

---

## Roadmap

| Area | Status |
|---|---|
| Language foundation | Implemented |
| Lexer and Parser | Implemented |
| Semantic Analysis | Implemented |
| Intermediate Representation | Implemented |
| HTML Renderer and SEO | Implemented |
| Reactive Runtime | Implemented |
| CSS Generator | Integrated |
| Hydration | Implemented |
| Page Routing | Implemented |
| Basic Component System | Implemented |
| Integrated Build Pipeline | Implemented |
| Demo and Documentation | In progress |
| MVP Release | Planned |

### Future Development

After the MVP, potential development areas include:

- Advanced component system
- Improved developer experience
- Advanced HMR and debugging tools
- Plugin ecosystem
- More advanced type checking
- Streaming rendering
- Production build optimizations
- Accessibility diagnostics
- Sitemap generation
- Expanded CSS capabilities

These are future development goals, not claims about current functionality.

---

## Project Status

**Experimental – MVP Development**

pakpourUI has progressed beyond an initial compiler prototype.

It now includes a working compiler pipeline that generates server-rendered HTML, CSS, JavaScript, and runtime modules. It also supports client-side hydration and reactive interactions.

The current development focus is completing and validating the MVP, improving documentation, and preparing a usable demonstration of the language.

The language syntax, compiler architecture, and APIs may evolve during development.

---

## Author

Created and developed by **Hamidreza Pakpour**.

GitHub: https://github.com/hain2006/pakpourUI

---

**pakpourUI — One Language. Websites & Web Applications.**