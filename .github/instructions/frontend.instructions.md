---
applyTo: "src/**/*.tsx"
---

# Frontend Development Instructions

## Technology

Use the existing frontend stack:

- React 19
- TypeScript
- TanStack Start
- TanStack Router
- Tailwind CSS 4
- Lucide React
- Recharts

## React Components

- Use functional React components.
- Use TypeScript for component props and state.
- Prefer reusable components over duplicated UI.
- Keep components focused on a clear responsibility.
- Follow existing component naming conventions.
- Use React Hooks only according to React Hooks rules.
- Avoid unnecessary state and effects.
- Provide stable keys when rendering collections.

## Styling

- Use Tailwind CSS utility classes.
- Follow existing design tokens and CSS variables.
- Reuse existing UI components and styling patterns.
- Maintain responsive layouts.
- Support accessible interactive controls.
- Avoid introducing another styling framework.

## Routing

- Use TanStack Router.
- Follow the existing file-based route structure.
- Use `createFileRoute` for route definitions.
- Do not manually edit generated route tree files.
- Preserve the existing root layout and route context.

## Imports

- Prefer the existing `@/` alias for imports from `src/`.
- Follow existing import organisation.
- Avoid unnecessary dependencies.

## Application State

- Keep UI state separate from workflow business logic.
- Reuse existing workflow simulation functions.
- Do not duplicate workflow validation in React components.
- Preserve workflow history and approval behaviour.
- Handle loading and empty states appropriately.

## Workflow UI

When changing workflow interfaces:

- Preserve workflow step statuses.
- Display approval states clearly.
- Distinguish failed, rejected and completed executions.
- Ensure downstream execution is represented correctly.
- Keep execution timelines consistent with recorded events.
- Never present local simulations as real operational execution.

## Accessibility

- Use semantic HTML elements.
- Provide accessible names for icon-only buttons.
- Use appropriate button types.
- Preserve keyboard accessibility.
- Provide meaningful labels for form controls.

## Error Handling

- Provide clear feedback for user-facing failures.
- Do not silently swallow application errors.
- Avoid displaying technical stack traces to users.
- Follow existing error handling conventions.
