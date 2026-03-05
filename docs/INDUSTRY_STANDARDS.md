# 9. Industry Standards Reference

## 9.1 Code Quality Standards

### Practical First-Time Setup Guide

#### Step 1: Clone and Install

```bash
git clone https://github.com/your-org/solo-console.git
cd solo-console
npm install -g pnpm
pnpm install
```

#### Step 2: Firebase Setup

```bash
npm install -g firebase-tools
firebase login
pnpm exec firebase use --add
```

This repository already includes `firebase/firebase.json`, rules, and indexes, so `firebase init` is usually not required unless you are reconfiguring Firebase from scratch.

#### Step 3: Environment Config

```bash
# macOS/Linux
cp apps/web/.env.example apps/web/.env.local

# Windows PowerShell
Copy-Item apps/web/.env.example apps/web/.env.local
```

Add your Firebase and OAuth values in `apps/web/.env.local`.

#### Step 4: Font Installation

```bash
brew tap homebrew/cask-fonts
brew install --cask font-inter font-jetbrains-mono
```

Install equivalent Inter and JetBrains Mono fonts on Windows/Linux via your OS package manager or font installer.

#### Step 5: Start Development

```bash
# Option A: one terminal runs both web + emulators
pnpm dev

# Option B: split terminals
pnpm dev:emulators
pnpm dev:web
```

### `.gitignore` Template

```gitignore
node_modules/
dist/
.env
.firebase/
*.log
.DS_Store
```

### Required VS Code Extensions

- ESLint
- Prettier - Code formatter
- Tailwind CSS IntelliSense

### TypeScript Best Practices

- Enable strict mode in `tsconfig.json`
- Use explicit return types for public APIs
- Avoid `any`; prefer `unknown` with type guards
- Prefer interfaces for extensible object contracts

### React Best Practices

- Use functional components with hooks
- Memoize expensive computations with `useMemo`
- Memoize callbacks with `useCallback` when prop identity matters
- Implement error boundaries around critical UI surfaces

## 9.2 Accessibility Standards

Solo Console targets WCAG 2.1 Level AA.

| Requirement         | Implementation Standard                          |
| ------------------- | ------------------------------------------------ |
| Keyboard Navigation | All interactive elements reachable by `Tab`      |
| Focus Indicators    | Visible focus rings for all focusable controls   |
| ARIA Labels         | Descriptive labels for screen readers            |
| Color Contrast      | Minimum 4.5:1 for normal text                    |
| Reduced Motion      | Respect `prefers-reduced-motion` user preference |

## 9.3 Performance Standards

### Core Web Vitals Targets

| Metric       | Good    | Needs Improvement | Poor    |
| ------------ | ------- | ----------------- | ------- |
| LCP          | < 2.5s  | 2.5s - 4s         | > 4s    |
| INP          | < 200ms | 200ms - 500ms     | > 500ms |
| CLS          | < 0.1   | 0.1 - 0.25        | > 0.25  |
| FID (legacy) | < 100ms | 100ms - 300ms     | > 300ms |

## 9.4 Security Standards

### Content Security Policy

Recommended production baseline:

```http
Content-Security-Policy:
  default-src 'self';
  script-src 'self' https://apis.google.com;
  style-src 'self' 'unsafe-inline';
  connect-src 'self' https://*.googleapis.com;
  img-src 'self' https: data:;
  font-src 'self' data:;
```

For local development, tooling may require temporary relaxations such as `'unsafe-eval'`. Keep those limited to non-production environments.

## 9.5 Git Standards

### Commit Message Convention

Format:

```text
<type>(<scope>): <subject>
```

Example:

```text
feat(tasks): add drag-and-drop reordering
```

Core types:

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes
- `refactor`: Code refactoring
- `test`: Test changes
- `chore`: Build/tooling changes

### Branching Strategy

| Branch Pattern | Purpose                  |
| -------------- | ------------------------ |
| `main`         | Production-ready code    |
| `develop`      | Integration branch       |
| `feature/*`    | Feature development      |
| `hotfix/*`     | Emergency production fix |
| `release/*`    | Release preparation      |
