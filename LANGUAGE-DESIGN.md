# pakpourUI — Language Design

**Version:** 0.2 Draft  
**Status:** Under Active Development

---

## 1. Vision

pakpourUI is an independent programming language for building modern websites and interactive web applications.

Its goal is to provide a unified language and compiler architecture that combines:

- SEO-first development
- Semantic HTML generation
- Build-time HTML rendering
- Native reactive capabilities
- Direct DOM updates
- A basic reusable component system
- An integrated compilation pipeline
- Minimal runtime dependencies

pakpourUI is developed independently of existing UI frameworks such as React, Vue, and Svelte.

It has its own language syntax, lexer, parser, semantic analyzer, Intermediate Representation, compiler backends, HTML renderer, CSS generator, and reactive runtime.

**Core idea: One Language. Websites & Web Applications.**

---

## 2. Core Principles

The language and compiler architecture follow these principles:

1. SEO should be a native language feature.
2. Initial HTML should contain essential page content and SEO metadata.
3. Websites and interactive applications should share the same language.
4. The compiler should generate meaningful and efficient output.
5. Semantic HTML should be encouraged by design.
6. Language syntax should remain simple and independent.
7. Runtime dependencies should be minimal.
8. A shared Intermediate Representation should support multiple compiler backends.
9. Language semantics should remain independent of rendering implementation.
10. Reactive updates should target affected DOM output directly rather than requiring a Virtual DOM.
11. Components should provide basic reuse without introducing unnecessary complexity.
12. Server-rendered HTML and client-side interactivity should work together.

---

## 3. Source Files and Project Organization

### 3.1 Source Files

The primary source file extension is:

- `.pui` — pakpourUI source files.

### 3.2 Current Project Structure

The current development workflow uses an example `.pui` file as the input to the build pipeline.

The compiler processes the source and generates the application output.

### 3.3 Future Project Organization

The following capabilities remain under design:

- Multiple source files
- Component source files
- Module imports and exports
- Module resolution
- Project configuration
- `pakpour.config`
- Dependency management

The exact conventions and configuration schema have not yet been finalized.

---

## 4. Language Syntax

This section describes the currently supported language structure and representative syntax.

### 4.1 Site

A `site` declaration defines a website or application and contains its pages and reusable component declarations.

```pui
site "Darbastan" {
    page "Home" {
        layout vertical {
            heading 1 "Find Professional Scaffolders"
            text "Connect with scaffolding companies worldwide."
        }
    }
}
```

### 4.2 Page

A `page` declaration defines a page within a site.

A page can contain:

- SEO metadata
- State declarations
- Layout structures
- Actions
- Conditional content

Each page has its own state scope.

```pui
site "Darbastan" {
    page "Home" {
        state count = 0

        layout vertical {
            heading 1 "Welcome"
            text "Current count: {count}"
        }
    }
}
```

### 4.3 SEO

The `seo` block defines page-level search and document metadata.

```pui
seo {
    title "Scaffolding Services | Darbastan"
    description "Find scaffolding services worldwide."
    canonical "/"
    index true
}
```

Supported metadata structures include:

- Title
- Description
- Canonical URL
- Indexing configuration
- Open Graph metadata
- Twitter Card metadata
- JSON-LD structured data
- Favicon metadata
- Theme color metadata

### 4.4 Layout

The `layout` declaration defines the structural organization of page content.

Current layout directions include:

- `vertical`
- `horizontal`

Layouts can contain nested layouts and supported UI elements.

### 4.5 State

The `state` declaration creates reactive page state.

```pui
state count = 0
```

State declarations follow a sequential declaration-order model.

A state variable must be declared before it is referenced.

Each page maintains its own state declarations.

### 4.6 Text Interpolation

Text elements can reference state variables and supported expressions.

```pui
text "Current value: {count}"
```

The compiler represents dynamic text using the Intermediate Representation and generates reactive bindings for the client runtime.

### 4.7 Action

The `action` declaration defines user-triggered operations.

```pui
action "Increase" {
    count = count + 1
}
```

The current implementation supports:

- State assignments
- Arithmetic expressions in assignments
- Navigation commands

The IR Code Generator produces event handlers for generated JavaScript.

### 4.8 When

The `when` declaration represents conditional content.

```pui
when count >= 10 {
    text "You reached 10!"
}
```

The condition is evaluated during initial HTML generation.

During client hydration, the runtime connects the condition to its reactive dependencies.

The current implementation supports conditional hydration and reactive insertion and removal of conditional content.

### 4.9 Navigate

The `navigate` command represents browser navigation.

```pui
action "Find Scaffolders" {
    navigate "/scaffolders"
}
```

The generated JavaScript performs browser navigation to the specified path.

### 4.10 Component

The `component` declaration defines a reusable UI structure at the site level.

```pui
component Header {
    layout horizontal {
        heading 1 "Darbastan"
        text "Scaffolding Services"
    }
}
```

A component can be used inside page layouts through the `use` declaration.

```pui
use Header
```

Current component rules:

- Components are declared directly inside a site.
- Components can be used by pages belonging to the same site.
- A component contains exactly one layout.
- Component usage is expanded during IR construction.
- Each component usage produces fresh IR nodes.
- Components can reference the consuming page's state.
- Unknown components are reported during semantic analysis.
- Duplicate component declarations are rejected.
- Recursive component usage is detected.

The current MVP component system does not include properties, slots, advanced composition, or a component runtime.

---

## 5. Core Language Constructs

### Site

Defines a website or application and contains its pages and reusable components.

### Page

Defines a page, its metadata, state, and content.

Each page has an independent state scope.

### SEO

Defines page-level search metadata and indexing configuration.

SEO metadata is represented in the IR and rendered into the generated HTML document.

### Layout

Defines the structural organization of page content.

Layouts can contain elements, nested layouts, and component usage.

### State

Declares reactive state within a page.

State declarations must precede their references.

### Action

Defines user-triggered operations such as state assignments and navigation.

### When

Defines conditional content.

The condition is evaluated during initial rendering and connected to the reactive runtime through hydration.

### Component

Defines a reusable layout structure at the site level.

Component declarations are expanded statically during IR construction.

### Use

References a previously declared component within a layout.

### Navigate

Defines browser navigation to an application path.

---

## 6. Semantic Analysis

Semantic analysis validates a program before IR construction and code generation.

The current semantic analyzer supports:

- State declaration validation
- Duplicate declaration detection
- Undefined identifier detection
- Declaration-order validation
- Independent page scopes
- Symbol and scope management
- Identifier-to-symbol binding
- Expression type inference
- Source-aware diagnostics
- Component declaration validation
- Duplicate component detection
- Unknown component detection
- Recursive component usage detection
- Page route validation

The Semantic Model stores structured information about:

- Symbols
- Scopes
- Identifier bindings
- Inferred expression types
- Semantic relationships

The IR Builder consumes the Semantic Model to preserve relevant semantic information during AST-to-IR conversion.

---

## 7. Intermediate Representation

The Intermediate Representation provides a structured model between semantic analysis and compiler backends.

Its purpose is to separate language semantics from individual output-generation implementations.

### 7.1 Current IR Structures

Current IR structures include:

- Program nodes
- Site nodes
- Page nodes
- Page scopes and symbols
- SEO metadata
- Layout nodes
- Element nodes
- Static and dynamic text segments
- Static and dynamic attribute values
- Action nodes
- Navigation nodes
- Conditional nodes
- Assignment nodes
- Literal expressions
- Identifier expressions
- Unary expressions
- Binary expressions
- Semantic symbol references

### 7.2 IR Builder

The IR Builder translates semantically analyzed AST programs into the intermediate representation.

Its responsibilities include:

- Program construction
- Site and page construction
- Layout and element construction
- Expression conversion
- Semantic symbol reference preservation
- State scope construction
- SEO metadata conversion
- Component expansion
- Conditional structure construction

Component expansion takes place during IR construction.

There is no separate runtime component representation in the current MVP.

### 7.3 IR Code Generator

The IR-based JavaScript Code Generator produces JavaScript modules for interactive pages.

Current capabilities include:

- JavaScript module generation
- Page-specific rendering functions
- Page selection by page ID
- State variable generation
- Expression generation
- DOM element creation
- Reactive text bindings
- Event handling
- Navigation actions
- State assignments
- Conditional rendering
- Hydration functions
- Hydration element lookup
- Hydration range lookup
- Conditional hydration scopes
- Cleanup registration

### 7.4 Integration Status

The IR Builder, HTML Renderer, JavaScript Code Generator, CSS Generator, and Build Pipeline are integrated into the current compiler workflow.

The main build pipeline consumes `.pui` source and coordinates the compiler stages required to generate application output.

The older AST-based generator remains in the project during the transition toward a fully unified IR-based architecture.

---

## 8. HTML Rendering Architecture

HTML generation is a core part of pakpourUI.

The objective is to generate meaningful semantic HTML directly from the Intermediate Representation.

### 8.1 HTML Renderer

The HTML Renderer accepts an `IRProgram` and generates complete HTML documents.

Current rendering capabilities include:

- Complete HTML document structure
- Document type declaration
- HTML document element
- Head and body sections
- Pages contained in sites
- Heading rendering
- Text and paragraph rendering
- Layout rendering
- HTML element rendering
- Nested layouts and elements
- Static text rendering
- Dynamic text initial-value rendering
- Initial-state evaluation of conditional content
- External stylesheet links

### 8.2 HTML Elements and Attributes

The renderer supports HTML elements with validated attributes.

Current capabilities include:

- Static attribute values
- Dynamic string attribute values
- Dynamic numeric attribute values
- Dynamic boolean attribute values
- Boolean HTML attributes
- Attribute-name validation
- HTML escaping
- Void element handling
- `srcset` validation and rendering
- External stylesheet links
- Rejection of inline event-handler attributes

Dynamic attribute values can be evaluated during initial HTML generation using initial state values.

Client-side reactive updates are handled by the generated JavaScript and runtime where supported.

### 8.3 Security Considerations

Generated HTML is treated as security-sensitive output.

Current renderer protections include:

- Escaping HTML text content
- Escaping metadata values
- Escaping attribute values
- Validating HTML tag names
- Validating attribute names
- Rejecting inline event-handler attributes
- Rejecting unsafe URL protocols
- Validating URL values in relevant metadata fields
- Validating `srcset` candidates and descriptors

Additional security validation may be required as the language gains more dynamic HTML capabilities.

---

## 9. SEO and Document Metadata

SEO is intended to be a first-class feature of pakpourUI.

### 9.1 Current Capabilities

The HTML Renderer currently generates:

- Page titles
- Meta descriptions
- Canonical URLs
- Robots `noindex` directives
- Open Graph metadata
- Twitter Card metadata
- JSON-LD structured data
- Favicon metadata
- Theme color metadata

Metadata is represented in the Intermediate Representation and consumed by the HTML Renderer.

### 9.2 Planned Capabilities

Future SEO capabilities include:

- Sitemap generation
- Semantic heading validation
- SEO diagnostics during compilation
- More advanced canonical URL management
- Additional indexing directives
- A comprehensive SEO analysis engine

### 9.3 SEO Design Goals

Essential SEO metadata should be included in the initial HTML output without depending on client-side JavaScript.

SEO generation should remain independent of the specific rendering backend.

The long-term goal is to make SEO rules part of the language and compiler rather than relying entirely on external plugins or manual configuration.

---

## 10. CSS Generation

pakpourUI includes a foundational CSS Generator.

The CSS Generator is integrated into the Build Pipeline.

Current responsibilities include:

- Generating CSS from supported layout structures
- Producing page-specific stylesheet output
- Generating layout-related CSS rules
- Linking generated stylesheets to HTML documents

The current CSS system is intentionally basic.

More advanced styling features, responsive styling APIs, optimization, and expanded CSS language support remain future work.

---

## 11. Rendering Strategies

The rendering architecture is designed to support different rendering strategies.

These strategies have different implementation statuses.

### 11.1 Build-Time HTML Generation

**Current implementation: Available**

The Build Pipeline generates HTML documents during compilation.

The resulting files contain the initial page content and document metadata.

This approach provides the foundation for static site generation.

### 11.2 Static Site Generation (SSG)

**Current implementation: Basic foundation available**

The current Build Pipeline generates HTML files for site pages and writes the generated assets to the output directory.

More advanced static site generation capabilities remain future work.

### 11.3 Server-Side Rendering (SSR)

**Current implementation: Build-time HTML rendering**

The HTML Renderer generates the initial HTML from the IR during the build process.

Request-time server-side rendering for incoming HTTP requests is not currently implemented.

### 11.4 Client-Side Rendering (CSR)

**Current implementation: Interactive runtime available**

Generated JavaScript creates or hydrates page content and connects reactive state to DOM updates.

### 11.5 Hydration

**Current implementation: Available**

Hydration connects the generated JavaScript runtime to existing server-rendered HTML.

The generated code locates existing elements and attaches reactive bindings and event listeners.

Conditional content can also be connected to the reactive runtime.

### 11.6 Hybrid Rendering

**Target architecture: Planned**

The long-term architecture aims to combine pre-rendered HTML with interactive client-side regions.

Further work is required before describing this as a complete production rendering strategy.

---

## 12. Hydration Architecture

Hydration connects initial HTML output to the client-side runtime.

Instead of recreating the entire server-rendered page, generated hydration functions locate existing DOM elements and attach reactive behavior.

### 12.1 Hydration Identifiers

The HTML Renderer generates identifiers required by the hydration process.

The current implementation uses attributes and comment markers to locate:

- Page roots
- DOM elements
- Dynamic text
- Conditional content ranges

### 12.2 Hydration Functions

The JavaScript Code Generator produces page-specific hydration functions.

These functions:

- Identify the page
- Locate existing DOM elements
- Connect reactive text bindings
- Register event listeners
- Locate conditional comment ranges
- Create conditional hydration scopes
- Register cleanup operations

### 12.3 Conditional Hydration

Conditional content uses comment anchors in the generated HTML.

During hydration, the runtime:

1. Locates the conditional range.
2. Evaluates its initial condition.
3. Connects the existing content when appropriate.
4. Tracks reactive dependencies.
5. Updates the conditional DOM range when the condition changes.
6. Cleans up generated content when it is no longer needed.

The implementation is designed to avoid replacing unrelated DOM nodes outside the conditional range.

### 12.4 Lifecycle and Cleanup

The runtime provides effect disposal and cleanup registration.

Hydration scopes use these mechanisms to manage event listeners and reactive dependencies.

More advanced component lifecycle semantics remain outside the current MVP.

---

## 13. Reactive Runtime

pakpourUI implements a signal-based reactive runtime.

The goal is to update only the DOM output affected by state changes.

### 13.1 Signals

A signal stores a reactive value.

When its value changes, subscribed effects are notified.

The implementation also checks whether the new value differs from the previous value.

### 13.2 Effects

An effect executes a callback and tracks the signals read during its execution.

Implemented capabilities include:

- Automatic dependency tracking
- Dynamic dependency updates
- Dependency cleanup
- Effect disposal through stop functions
- Nested effect support
- Effect stack management
- Prevention of direct recursive execution of the same effect
- Error handling
- Cleanup registration
- Scoped effect ownership

### 13.3 DOM Bindings

The DOM runtime provides reactive bindings including:

- `bindText`
- `bindTextRange`
- `bindChildren`

These operations connect reactive computations to DOM output.

### 13.4 Scope Management

The runtime includes:

- `createScope`
- `createPageScope`
- `createHydrationPageScope`
- `createHydrationConditionScope`

Scopes provide ownership and cleanup boundaries for reactive operations.

### 13.5 Runtime Design Goals

The runtime aims to remain:

- Lightweight
- Independent of Virtual DOM architecture
- Based on direct DOM operations
- Driven by reactive dependencies
- Explicit about lifecycle and cleanup

More advanced scheduling, error boundaries, and lifecycle APIs may be considered after the MVP.

---

## 14. Basic Component System

The current MVP includes a basic reusable component system.

### 14.1 Component Declaration

Components are declared directly inside a site.

```pui
site "Darbastan" {
    component Header {
        layout horizontal {
            heading 1 "Darbastan"
            text "Scaffolding Services"
        }
    }
}
```

### 14.2 Component Usage

A component can be used inside a page layout.

```pui
site "Darbastan" {
    component Header {
        layout horizontal {
            heading 1 "Darbastan"
            text "Scaffolding Services"
        }
    }

    page "Home" {
        layout vertical {
            use Header
            heading 1 "Welcome"
        }
    }
}
```

### 14.3 Component Semantics

Current rules:

- A component belongs to its containing site.
- Components can be reused by pages in that site.
- A component contains exactly one layout.
- Components are expanded during IR construction.
- Each usage creates independent IR nodes.
- Components can reference state from the consuming page.
- Component declarations are validated by semantic analysis.
- Unknown, duplicate, and recursive components are rejected.

### 14.4 Current Limitations

The current component system intentionally excludes:

- Component properties
- Slots
- Advanced composition
- Dynamic component resolution
- Independent component source files
- Component plugins
- A dedicated component runtime

These capabilities are deferred until after the MVP.

---

## 15. Routing

Routing is part of the current site and page model.

The compiler derives page routes from page declarations and supported route configuration.

Current routing responsibilities include:

- Page route generation
- Route normalization
- Page output path generation
- Duplicate route detection
- Route validation within a site
- Independent route namespaces for separate sites
- Site-specific output directories

The Build Pipeline generates HTML output for the corresponding page routes.

More advanced routing capabilities, including dynamic route parameters and runtime navigation infrastructure, remain future work unless explicitly implemented later.

---

## 16. Integrated Build Pipeline

The Build Pipeline connects the compiler stages into one workflow.

### 16.1 Pipeline Stages

The current build process includes:

1. Source loading
2. Lexing
3. Parsing
4. Semantic analysis
5. AST-to-IR construction
6. Page and route collection
7. CSS generation
8. JavaScript code generation
9. HTML rendering
10. Runtime TypeScript compilation
11. Output file generation

### 16.2 Generated Output

The current build process generates:

- Page-specific HTML files
- CSS files
- Shared JavaScript output
- Runtime entry module
- Runtime modules

### 16.3 Build Validation

The pipeline includes:

- Syntax diagnostics
- Semantic diagnostics
- Duplicate route detection
- Output path validation
- Source filename reporting
- Build failure handling
- Temporary compilation directory cleanup

The build process stops when compilation or semantic validation fails.

### 16.4 Multiple Sites

The pipeline supports multiple sites in one source program.

Each site has its own output directory and route namespace.

### 16.5 Output Organization

The generated output is written to the configured output directory.

The current example workflow uses `dist/`.

The exact output structure depends on the configured site and page routes.

---

## 17. Compiler Architecture

The current compiler architecture follows this pipeline:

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
              +----------+----------+
              |          |          |
              v          v          v
         HTML Renderer  JS Generator  CSS Generator
              |          |          |
              v          v          v
          HTML Output  JS Output   CSS Output
                         |
                         v
                  Runtime Modules
                         |
                         v
                   Build Pipeline
                         |
                         v
                  Generated Website
                         |
                         v
                    Hydration
                         |
                         v
                 Reactive DOM Updates
```

### Lexer

Converts source characters into tokens and tracks source positions.

### Parser

Builds the Abstract Syntax Tree from the token stream.

### Abstract Syntax Tree (AST)

Represents the syntactic structure of the source program.

### Semantic Analyzer

Validates declarations, scopes, identifiers, expressions, routes, and component usage.

### Semantic Model

Stores symbols, scopes, bindings, and inferred expression types.

### Intermediate Representation

Provides a shared structured representation for downstream compiler stages.

### HTML Renderer

Generates complete HTML documents from the IR.

### JavaScript Code Generator

Generates rendering and hydration modules for interactive pages.

### CSS Generator

Generates stylesheet output for supported layout structures.

### Reactive Runtime

Provides signals, effects, DOM bindings, scopes, and cleanup operations.

### Build Pipeline

Coordinates compilation, rendering, runtime compilation, and output generation.

---

## 18. Testing and Verification

The project uses Vitest for automated testing.

The test suite covers:

- Lexer
- Parser
- Semantic Analyzer
- Intermediate Representation
- IR Builder
- JavaScript Code Generator
- HTML Renderer
- CSS Generator
- Build Pipeline
- SSR and Hydration
- Reactive Runtime
- DOM Runtime
- Scope Management

The latest reported local verification snapshot is:

- 20 test files passed
- 326 tests passed
- TypeScript validation completed without errors

Run the verification commands:

```bash
npx tsc --noEmit
npx vitest run
```

Test counts represent a development snapshot and may change as implementation continues.

---

## 19. MVP Scope

The current MVP focuses on delivering a working foundation for building multi-page websites and interactive web applications.

### 19.1 Included in the MVP

- Custom `.pui` language
- Lexer and parser
- Semantic analyzer
- Site and page declarations
- Page routing
- SEO metadata
- Intermediate Representation
- HTML generation
- Build-time server-rendered HTML
- CSS generation
- JavaScript code generation
- Signal-based reactive runtime
- Client-side hydration
- Reactive conditional content
- Basic reusable component system
- Multiple pages
- Multiple sites
- Integrated Build Pipeline
- Basic runnable example
- Documentation

### 19.2 Outside the Current MVP Scope

The following capabilities are deferred:

- Advanced component properties
- Slots and advanced component composition
- Component plugins
- Plugin ecosystem
- Advanced HMR
- Advanced DevTools
- Streaming SSR
- Request-time SSR
- Complex type system
- Advanced production optimization
- Advanced routing features
- Full project/module system

The primary goal is to complete and validate the core language and compiler workflow before introducing additional complexity.

---

## 20. Future Development

After the MVP, potential development areas include:

- Advanced component system
- Component properties and slots
- Module imports and exports
- Project configuration
- Plugin ecosystem
- Improved developer experience
- Advanced HMR and debugging tools
- Streaming SSR
- Request-time server rendering
- More advanced type checking
- Expanded routing capabilities
- Sitemap generation
- Accessibility diagnostics
- SEO diagnostics
- Production build optimization
- Expanded CSS capabilities

These are future development goals, not claims about current implementation.

---

## 21. Long-Term Vision

pakpourUI aims to provide an independent development ecosystem for websites and web applications.

Developers should be able to write one language and generate:

- Semantic HTML
- SEO-friendly documents
- CSS
- JavaScript
- Interactive applications
- Static websites

The long-term architecture will continue to evolve around a shared Intermediate Representation and independent compiler backends.

The objective is not to reproduce existing frameworks, but to explore a different approach to web development based on language design, compilation, HTML-first rendering, and direct reactive DOM updates.

---

## 22. Project Status

**Experimental — MVP Development**

pakpourUI has progressed beyond an initial compiler prototype.

The current implementation includes:

- A custom language and compiler
- Semantic analysis
- Intermediate Representation
- HTML rendering
- CSS generation
- JavaScript code generation
- Reactive runtime
- Client-side hydration
- Basic reusable components
- Page routing
- Integrated Build Pipeline

The current focus is validating the MVP, improving documentation, strengthening the language specification, and preparing a reliable demonstration.

The language syntax, compiler architecture, and APIs may evolve during development.

---

## 23. Author

Created and developed by **Hamidreza Pakpour**.

GitHub: https://github.com/hain2006/pakpourUI

---

**pakpourUI — One Language. Websites & Web Applications.**