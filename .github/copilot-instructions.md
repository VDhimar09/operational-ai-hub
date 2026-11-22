# Operational AI Hub – GitHub Copilot Instructions

## Project Overview

Operational AI Hub is a React and TypeScript application exploring
workflow orchestration, deterministic simulation, human approval,
execution history and operational analytics.

The application currently uses local workflow simulation. Do not
describe simulated operations as real enterprise execution or
assume external integrations exist.

## Technology Stack

- React 19
- TypeScript 5.8
- TanStack Start
- TanStack Router with file-based routing
- Vite 8
- Tailwind CSS 4
- Lucide React
- Recharts
- Node.js built-in test runner
- ESLint 9
- Prettier 3

## Architecture

- `src/components/`: reusable application components.
- `src/routes/`: TanStack file-based application routes.
- `src/lib/`: application logic and reusable utilities.
- `src/lib/mock/`: sample and mock application data.
- `src/lib/workflow-simulation.ts`: workflow validation,
  simulation, approval and failure handling.
- `src/lib/workflow-analytics.ts`: workflow execution metrics.
- `src/lib/workflow-storage.ts`: browser local-storage persistence.
- `src/server.ts`: TanStack Start server entry and error handling.

Use the existing `@/` alias for imports from `src/`.

## Engineering Principles

1. Inspect existing implementations before proposing changes.
2. Preserve existing functionality and established patterns.
3. Prefer small, focused and maintainable changes.
4. Use TypeScript types and interfaces appropriately.
5. Avoid unnecessary dependencies and abstractions.
6. Keep business logic separate from presentation components.
7. Maintain predictable workflow simulation behaviour.
8. Preserve human approval and rejection controls.
9. Ensure failed workflow steps do not execute downstream steps.
10. Keep execution history and analytics consistent.
11. Clearly distinguish simulated data from real operational data.
12. Never introduce real external operational actions without
    explicit requirements and appropriate safeguards.

## React and Routing

- Follow existing React component conventions.
- Use TanStack Router for application navigation.
- Follow existing file-based route naming conventions.
- Do not manually modify generated route tree files.
- Reuse existing components before creating new UI components.
- Follow React Hooks rules.

## Data and State

- Keep workflow simulation logic independent of UI rendering.
- Preserve existing workflow event and status types.
- Treat browser storage as potentially unavailable.
- Guard browser-only APIs when code may execute during SSR.
- Do not assume local storage contains trusted or valid data.
- Do not silently change existing storage formats.

## Quality and Security

- Avoid exposing secrets or environment configuration.
- Validate external and persisted input before relying on it.
- Handle errors without hiding genuine failures.
- Avoid unsafe type assertions where stronger typing is possible.
- Do not claim tests or builds passed unless they were executed.

## Validation

Use the existing project scripts:

- `npm test`
- `npm run lint`
- `npm run build`

Run relevant checks after making changes.

Do not modify package dependencies or scripts unless necessary.

## Development Workflow

Before implementing a change:

1. Inspect relevant source files.
2. Understand existing behaviour.
3. Identify affected components and tests.
4. Explain the proposed change.
5. Implement incrementally.
6. Run appropriate validation.
7. Report changed files and any remaining risks.

Never commit or push changes without explicit approval.
