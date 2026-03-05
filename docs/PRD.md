# Solo Console — Product Requirements Document

**Version:** 0.1.0
**Last Updated:** 2026-03-05
**Status:** Approved

---

## 1. Product Vision & Goals

### 1.1 Executive Summary

Solo Console is a futuristic, AI-powered productivity console inspired by the Solo Leveling system aesthetic. It transforms mundane task management into an engaging gamified experience where tasks become quests, productivity becomes XP, and users level up as they accomplish their goals.

The platform features real-time synchronization across devices via Google authentication, with all AI inference running locally on-device using cutting-edge WebGPU, NNAPI, and DirectML technologies.

### 1.2 Core Value Proposition

- **Gamified Productivity:** Transform tasks into quests with XP, levels, and rewards
- **Privacy-First AI:** All AI processing happens locally — no data leaves your device
- **Real-Time Sync:** Instant synchronization across web, Android, and Windows
- **Modular Console UI:** Fully customizable widget-based interface
- **Natural Language Control:** Control the entire system through conversational AI

### 1.3 Target Platforms

#### MVP Platforms

- **Web Application (PWA):** Desktop and mobile browsers with WebGPU acceleration
- **Android Native:** Capacitor wrapper with NNAPI-optimized local AI

#### Phase 2 Platforms

- **Windows Desktop:** Optional Tauri/Electron wrapper with DirectML
- **iOS:** Native wrapper with CoreML support (future)

### 1.4 User Personas

#### Persona 1: The Overloaded Creator

A student, content creator, or freelancer juggling multiple projects daily. They struggle with realistic scheduling and need motivation to maintain consistency. They value visual progress tracking and gamification.

#### Persona 2: The Power User

A productivity enthusiast who wants deep customization, keyboard shortcuts, and a system console aesthetic. They appreciate modular widgets, hotkeys, and fine-tuning their workspace.

#### Persona 3: The Privacy-Conscious Professional

A professional handling sensitive tasks who refuses to send data to cloud AI services. They demand local processing, encrypted storage, and complete control.

### 1.5 Core User Journeys

#### Journey 1: First Run Experience

1. User opens app and sees futuristic console loading animation
2. Sign in with Google (one-tap authentication)
3. Choose from curated Console Presets (Solo HUD, Minimal Terminal, Creator Studio)
4. Optional: Import existing tasks from Google Keep or manual paste
5. AI generates initial quest board based on imported tasks

#### Journey 2: Daily Planning

1. User pastes messy task list into AI Console
2. AI analyzes, categorizes, and converts to structured quests
3. AI proposes Today (max 6 tasks), This Week, and Backlog buckets
4. AI assigns difficulty ratings (E/D/C/B/A/S) and XP values
5. AI generates time-blocked schedule (Morning/Afternoon/Night)
6. User reviews, modifies, and accepts the plan

#### Journey 3: Execution & Rewards

1. User completes tasks and marks them done
2. XP bar fills with satisfying animation
3. Level-up animation triggers when threshold reached
4. Streak counter updates for daily consistency
5. Unlock notifications appear for new features/achievements

---

## 2. Architecture & Technology Stack

### 2.1 Architecture Layers

- **Presentation Layer:** React + TypeScript + Tailwind CSS with PWA capabilities
- **State Management:** Zustand for local state, Firestore for remote state
- **AI Layer:** ONNX Runtime with platform-specific execution providers
- **Sync Layer:** Firebase Firestore with offline persistence
- **Auth Layer:** Firebase Authentication with Google Sign-In

### 2.2 Technology Stack

#### Frontend Technologies

| Category   | Technology                                  |
| ---------- | ------------------------------------------- |
| Framework  | React 18+ with Concurrent Features          |
| Language   | TypeScript 5.0+ (strict mode)               |
| Build Tool | Vite 5.0+                                   |
| Styling    | Tailwind CSS 3.4+ with custom design tokens |
| Animation  | Framer Motion                               |
| State      | Zustand + React Query                       |
| Icons      | Lucide React                                |
| Layout     | React Grid Layout                           |

#### Backend & Infrastructure

| Category   | Technology                           |
| ---------- | ------------------------------------ |
| Auth       | Firebase Auth (Google Sign-In)       |
| Database   | Cloud Firestore                      |
| Hosting    | Firebase Hosting                     |
| Security   | Firestore Security Rules + App Check |
| Monitoring | Sentry + Firebase Analytics          |

#### Local AI Stack

| Platform | Technology                     |
| -------- | ------------------------------ |
| Web      | ONNX Runtime Web + WebGPU EP   |
| Android  | ONNX Runtime Mobile + NNAPI EP |
| Windows  | ONNX Runtime + DirectML EP     |

### 2.3 Performance Budgets

| Metric                   | Target | Maximum |
| ------------------------ | ------ | ------- |
| App Shell Interactive    | < 1.5s | 2.0s    |
| UI Interactions (60fps)  | < 16ms | 33ms    |
| Firestore Sync Latency   | < 1s   | 2s      |
| AI First Token (Web)     | < 3s   | 5s      |
| AI First Token (Android) | < 5s   | 8s      |

---

## 3. Data Models

### 3.1 Firestore Collection Hierarchy

```
/users/{uid}/
  profile                         - User profile data
  settings                        - App settings

  /tasks/{taskId}                 - Individual tasks
  /days/{yyyy-mm-dd}              - Daily plan snapshots
  /layouts/{layoutId}             - Saved layout presets
  /events/{eventId}               - Append-only event log
  /achievements/{achievementId}   - User achievements
```

### 3.2 Core Interfaces

#### UserProfile

```typescript
interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  createdAt: Timestamp;
  lastLoginAt: Timestamp;
  level: number;
  totalXP: number;
  currentXP: number;
  streakDays: number;
  longestStreak: number;
  theme: 'dark' | 'light' | 'system';
  defaultPresetId: string | null;
  notificationsEnabled: boolean;
  offlineModeEnabled: boolean;
}
```

#### Task

```typescript
interface Task {
  id: string;
  userId: string;
  title: string; // max 200 chars
  description: string;
  status: 'backlog' | 'today' | 'in-progress' | 'completed' | 'archived';
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
  xpReward: number;
  estimateMinutes: number;
  dueDate: Timestamp | null;
  scheduledBlock: 'morning' | 'afternoon' | 'evening' | null;
  tags: string[];
  category: string | null;
  priority: number; // 1-5
  createdAt: Timestamp;
  updatedAt: Timestamp;
  completedAt: Timestamp | null;
  source: 'manual' | 'ai' | 'import';
}
```

### 3.3 Gamification Constants

| Difficulty | XP Reward | Label  |
| ---------- | --------- | ------ |
| E          | 10        | E-Rank |
| D          | 25        | D-Rank |
| C          | 50        | C-Rank |
| B          | 100       | B-Rank |
| A          | 200       | A-Rank |
| S          | 500       | S-Rank |

**Level Formula:** `XP needed = level × 100`

**Streak Multipliers:**

| Days | Multiplier |
| ---- | ---------- |
| 3+   | 1.1×       |
| 7+   | 1.25×      |
| 14+  | 1.5×       |
| 30+  | 2.0×       |

---

## 4. Security Standards

### 4.1 OWASP Top 10 Compliance

| Risk                        | Mitigation                                    |
| --------------------------- | --------------------------------------------- |
| A01: Broken Access Control  | Firestore rules enforce per-user isolation    |
| A02: Cryptographic Failures | Firebase SDK handles token encryption         |
| A03: Injection              | Zod validation on all inputs                  |
| A07: Auth Failures          | Firebase Auth with Google Sign-In (OAuth 2.0) |
| A08: Data Integrity         | Input validation + append-only event log      |

### 4.2 Firestore Security Rules

All paths follow `/users/{userId}/...` structure with `request.auth.uid == userId` validation. The event log is append-only (create allowed, update/delete denied).

### 4.3 AI Action Safety

All AI-generated actions are validated through a whitelist schema. Destructive actions (`deleteTask`, `resetLayout`, `clearAllData`) require user confirmation.

---

## 5. Development Phases

| Phase | Name                      | Status      |
| ----- | ------------------------- | ----------- |
| 0     | Foundation & Architecture | ✅ Complete |
| 1     | Monorepo Scaffolding      | ✅ Complete |
| 2     | Design System             | ✅ Complete |
| 3     | Firebase & Auth           | ✅ Complete |
| 4     | Data Layer                | ✅ Complete |
| 5     | Quest Board               | ✅ Complete |
| 6     | Daily Planning            | ✅ Complete |
| 7     | Widget Grid               | ✅ Complete |
| 8     | AI Stub                   | ✅ Complete |
| 9     | Polish & PWA              | In Progress |
| 10    | Local AI (ONNX)           | Planned     |
| 11    | Android (Capacitor)       | Planned     |
| 12    | Testing & Deployment      | Planned     |

---

## 6. Industry Standards Reference

See:

- `docs/INDUSTRY_STANDARDS.md`
