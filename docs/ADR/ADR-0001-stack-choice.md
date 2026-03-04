# ADR-0001: Technology Stack Choice

**Status:** Accepted
**Date:** 2026-03-05
**Deciders:** Solo Console Team

## Context

We need to select a technology stack for building Solo Console — a gamified productivity app that must:

1. Run as a PWA on web browsers (primary platform)
2. Support Android native via a wrapper (Phase 2)
3. Run AI inference locally on-device (privacy-first)
4. Sync data in real-time across devices
5. Deliver a premium, animated UI with 60fps interactions
6. Support offline usage

## Decision

### Frontend: React + TypeScript + Vite + Tailwind CSS

**Why React over alternatives:**

| Option           | Pros                                                                          | Cons                             | Verdict   |
| ---------------- | ----------------------------------------------------------------------------- | -------------------------------- | --------- |
| **React 18**     | Massive ecosystem, Capacitor support, concurrent rendering, industry standard | Slightly heavier than Vue/Svelte | ✅ Chosen |
| Vue 3            | Lighter, great DX                                                             | Smaller Capacitor ecosystem      | ❌        |
| Svelte/SvelteKit | Smallest bundle, fast                                                         | Immature mobile wrapper story    | ❌        |
| Next.js          | Full-stack, SSR                                                               | Overkill for client-first PWA    | ❌        |

**Why Vite over alternatives:**

- 10× faster HMR than webpack
- Native ESM, tree-shaking
- First-class TypeScript/React support
- Simpler config than webpack

**Why Tailwind CSS:**

- Utility-first enables rapid UI iteration
- Custom design tokens via config
- PurgeCSS built-in for minimal production bundles
- Consistent with Capacitor/mobile styling needs

**Why TypeScript (strict mode):**

- Catches bugs at compile time
- Shared types across monorepo packages
- Better IDE support and refactoring
- Required for Zod schema inference

### State Management: Zustand

| Option        | Pros                                                                | Cons                               | Verdict   |
| ------------- | ------------------------------------------------------------------- | ---------------------------------- | --------- |
| **Zustand**   | Tiny (1KB), TypeScript-native, no boilerplate, middleware ecosystem | Less structured than Redux         | ✅ Chosen |
| Redux Toolkit | Industry standard, DevTools                                         | Boilerplate-heavy for a small team | ❌        |
| Jotai/Recoil  | Atomic state model                                                  | Overhead for our use case          | ❌        |
| Context API   | Built-in React                                                      | Re-render issues at scale          | ❌        |

### Backend: Firebase (Auth + Firestore + Hosting)

| Option         | Pros                                                                                                            | Cons                                    | Verdict   |
| -------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------- | --------- |
| **Firebase**   | Zero server maintenance, real-time sync, offline persistence, Google Sign-In native, client-only security rules | Vendor lock-in, NoSQL limitations       | ✅ Chosen |
| Supabase       | PostgreSQL, open-source                                                                                         | More setup, no offline persistence OOTB | ❌        |
| Custom backend | Full control                                                                                                    | Massive overhead for a small team       | ❌        |

**Key Firebase justifications:**

- Firestore's offline persistence + real-time listeners = instant sync with zero server code
- Firebase Auth handles OAuth tokens, session refresh, and multi-device automatically
- Security rules provide server-side validation without a backend
- Firebase Hosting provides CDN + SSL + custom domains for free tier

### Monorepo: pnpm workspaces + Turborepo

- **pnpm:** 3× faster installs, strict dependency isolation, disk-efficient
- **Turborepo:** Incremental builds, task caching, dependency-aware pipeline
- Shared packages (`shared`, `ui`, `ai-core`) prevent code duplication across platforms

### Animation: Framer Motion

- React-native animation library with spring physics
- `AnimatePresence` for exit animations
- `layout` prop for automatic layout transitions
- 60fps performance with GPU-accelerated transforms

## Consequences

### Positive

- Single codebase (React) serves web + Android (via Capacitor)
- Zustand's simplicity reduces state management bugs
- Firebase eliminates backend deployment/maintenance
- Tailwind's design tokens enforce visual consistency

### Negative

- Firebase vendor lock-in (mitigated by repository pattern abstraction)
- Firestore's NoSQL model requires denormalization for complex queries
- Tailwind's utility classes can feel verbose (mitigated by component abstraction)

### Risks

- Firestore pricing at scale (mitigated by careful query design and offline caching)
- React Grid Layout may need replacement if performance degrades with many widgets

## Related

- [ADR-0002: Local AI Strategy](./ADR-0002-local-ai-strategy.md)
