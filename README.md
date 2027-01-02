<div align="center">
  <img src="public/brand/alad-header-wordmark.png" alt="ALAD" width="280" />

  <h3>Your Personal Intelligence</h3>
  <p><strong>Think clearly. Move with purpose.</strong></p>
  <p>A focused workspace for conversations, personal context, planning and everyday work.</p>

  <p>
    <a href="https://github.com/Alade017/alad-ai-assistant/actions/workflows/ci.yml">
      <img src="https://github.com/Alade017/alad-ai-assistant/actions/workflows/ci.yml/badge.svg" alt="ALAD CI" />
    </a>
    <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white" alt="TypeScript 6" />
    <img src="https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white" alt="Vite 8" />
    <img src="https://img.shields.io/badge/status-in%20development-64748b" alt="In development" />
  </p>

  <p>
    <a href="#overview">Overview</a> ·
    <a href="#features">Features</a> ·
    <a href="#quick-start">Quick start</a> ·
    <a href="#development">Development</a> ·
    <a href="#current-limitations">Limitations</a>
  </p>
</div>

---

## Overview

**ALAD** is a personal intelligence workspace built to help people capture ideas, maintain useful context, organise everyday responsibilities and decide what to do next.

The application brings an AI-style assistant together with conversations, memory, tasks, reminders, notes, calendar events and files in one responsive interface. Its design prioritises clarity, continuity and deliberate action over a crowded productivity dashboard.

ALAD is currently an actively developed **frontend application and functional prototype**. The interface and local workflows are implemented, while production AI, authentication and backend integrations remain separate work.

## Features

| Workspace area | Current capabilities |
| --- | --- |
| **Assistant** | Chat interface, streamed mock responses, conversation history, message actions and direct productivity commands. |
| **Assistant actions** | Create tasks, create reminders, save notes and save memory entries from supported natural-language command patterns. |
| **Conversations** | Review, search, rename and delete conversation history. |
| **Memory** | Create, search, categorise, edit and remove saved memory entries. |
| **Dashboard** | Overview of the workspace and everyday activity. |
| **Tasks** | Create, update, complete and delete tasks. |
| **Reminders** | Create, update and manage reminders. |
| **Notes** | Create, edit, search and delete notes. |
| **Calendar** | View and manage calendar events. |
| **Files** | Manage file metadata and local file previews. |
| **Settings and account** | Review available workspace preferences and profile presentation. |
| **Developer tools** | A dedicated workspace for developer-oriented utilities. |

### Assistant productivity commands

The current assistant recognises explicit commands for four local actions:

```text
Create task: Finish the portfolio
Remind me to attend the meeting tomorrow
Save note: Ideas for the next release
Remember that I prefer concise responses
```

These commands call ALAD's local service layer directly. Ordinary chat prompts use the current mock AI response service; they are not sent to a hosted language model.

## Technology

| Layer | Technology |
| --- | --- |
| UI | React 19, TypeScript 6 |
| Build and development | Vite 8 |
| Routing | React Router |
| Styling | Tailwind CSS 4 and CSS |
| Animation | Framer Motion |
| Icons | Lucide React |
| Forms and validation | React Hook Form, Zod |
| Client state | Zustand |
| Testing | Vitest, JSDOM |
| Code quality | ESLint |

## Quick start

### Requirements

- **Node.js 24**
- **npm** (the version bundled with your Node.js installation is sufficient)

### 1. Clone the repository

```bash
git clone https://github.com/Alade017/alad-ai-assistant.git
cd alad-ai-assistant
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite.

No API key or backend service is required to run the current prototype. The default assistant and application services use local/mock implementations.

## Development

### Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Run TypeScript project checks and create the production bundle in `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run lint` | Run ESLint across the repository. |
| `npm test` | Run the Vitest test suite once. |

### Run the full verification suite

Before opening a pull request, run:

```bash
npm run build
npm run lint
npm test
```

GitHub Actions runs the same checks on pushes to `main` and feature branches matching `feat/**`, and on pull requests targeting `main`. The workflow uses Node.js 24.

### Project structure

```text
.
├── public/
│   └── brand/                 # ALAD logo and brand assets
├── src/
│   ├── components/
│   │   ├── branding/          # Reusable ALAD logo components
│   │   ├── layout/            # Workspace shell, navigation and page headers
│   │   └── ui/                # Shared interface components
│   ├── config/                # Frontend environment configuration
│   ├── data/                  # Navigation and application data
│   ├── pages/                 # Landing page and workspace screens
│   ├── services/
│   │   ├── adapters/          # Service adapters
│   │   ├── ai/                # AI service contract and mock implementation
│   │   ├── aiProvider.ts      # Provider-agnostic AI/tool architecture
│   │   ├── assistantActions.ts
│   │   ├── conversationManager.ts
│   │   ├── interfaces.ts      # Service contracts
│   │   └── localStorageRepository.ts
│   ├── styles/                # Workspace and secondary-page styles
│   ├── types/                 # Shared domain and conversation types
│   ├── App.tsx                # Application routes
│   └── main.tsx               # Application entry point
├── .github/workflows/
│   └── ci.yml                 # Build, lint and test workflow
├── package.json
└── vite.config.ts
```

## Architecture

ALAD uses service interfaces to keep page components separate from the underlying data and communication implementations.

- **Service contracts** describe the interfaces used for authentication, profiles, conversations, messages, AI communication, tasks, reminders, notes, memory, calendar, files and settings.
- **Service registry** provides the implementations currently used by the application.
- **Conversation manager** coordinates conversation state, message persistence and assistant streaming.
- **Assistant actions** recognise supported productivity commands and call the corresponding service methods.
- **Tool architecture** includes typed tool definitions and Zod-based argument validation. Real model-driven tool calling still requires a secure backend integration.
- **Local storage repository** stores versioned data envelopes, validates stored values, handles supported migrations and preserves corrupt records for recovery.

## Current limitations

The following boundaries are intentional and should be understood before treating ALAD as a production service:

- **No production AI provider is connected.** The active AI service is `MockAIService`, which returns deterministic development responses. The provider-agnostic architecture is groundwork, not proof of a live model integration.
- **No secure backend is included.** The repository contains a frontend API client helper and service contracts, but the application services currently resolve to mock/local implementations.
- **Authentication is not connected.** There is no production sign-in, sign-up, session management or account security flow.
- **Data is local to the browser.** Local storage is not cloud synchronisation, a secure database or cross-device persistence. Clearing browser storage can remove locally stored application data.
- **File handling is local/prototype-level.** File metadata and previews do not constitute a cloud file-storage service.

Do not put provider API keys, private credentials or secrets in `VITE_*` environment variables. Vite exposes client-side environment values in the browser bundle. Real AI-provider communication must be implemented behind a secure server-side API.

## Contributing

1. Start from the latest agreed base branch and create a focused feature branch.
2. Inspect the relevant components, service contracts and tests before making changes.
3. Keep changes scoped; avoid unrelated UI, service or architecture refactors.
4. Add or update tests when behaviour changes.
5. Run the build, lint and test commands.
6. Open a pull request with a concise summary, screenshots for visual changes and the actual validation results.

## Brand

Use the approved ALAD brand assets in `public/brand/`. The identity combines a geometric ALAD mark and wordmark with blue and violet accents. Preserve the supplied artwork and proportions; do not recreate the logo with CSS overlays or substitute unrelated marks.

---

<div align="center">
  <sub>ALAD · Your Personal Intelligence</sub>
  <br />
  <sub>Think clearly. Move with purpose.</sub>
</div>
