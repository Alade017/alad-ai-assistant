<!--
  ALAD — Your Personal Intelligence
  Keep this README accurate as integrations move from mock to production.
-->

<div align="center">
  <img src="https://raw.githubusercontent.com/Alade017/alad-ai-assistant/feat/premium-landing-page/public/brand/alad-logo.svg" alt="ALAD — Your Personal Intelligence" width="260" />

  <h3>Your Personal Intelligence</h3>
  <p>A focused workspace for thinking clearly, organising your day, and moving ideas into action.</p>

  <p>
    <img src="https://img.shields.io/badge/status-in%20development-64748b?style=flat-square" alt="Project status: in development" />
    <img src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-6-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-8-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/license-not%20specified-lightgrey?style=flat-square" alt="License not specified" />
  </p>

  <p>
    <a href="#overview">Overview</a> ·
    <a href="#features">Features</a> ·
    <a href="#getting-started">Get started</a> ·
    <a href="#project-structure">Structure</a> ·
    <a href="#development-status">Status</a>
  </p>

  <img src="https://readme-typing-svg.demolab.com?font=Inter&weight=500&size=17&pause=1800&color=64748B&center=true&vCenter=true&width=560&lines=Think+clearly.;Keep+your+work+in+one+place.;Turn+ideas+into+deliberate+action." alt="Think clearly. Keep your work in one place. Turn ideas into deliberate action." />
</div>

---

## Overview

**ALAD** is a personal intelligence workspace designed to bring everyday thinking and productivity into one calm, connected interface.

Instead of scattering work across disconnected tools, ALAD brings conversations, tasks, reminders, notes, calendar events, files, and personal context into a single workspace. The product direction is intentionally focused: reduce friction, preserve useful context, and make the next action clearer.

> **Product principle:** Your personal intelligence should help you move from thought to action—not add another layer of noise.

## Features

| Area | What it provides |
| --- | --- |
| **AI Assistant** | A chat workspace with streamed responses, conversation history, and message actions. |
| **Conversations** | Review, search, rename, and manage saved conversations. |
| **Memory** | A space to create, search, categorise, edit, and manage personal memory entries. |
| **Dashboard** | A central overview of the workspace. |
| **Tasks** | Create and manage tasks. |
| **Reminders** | Organise reminders and follow-ups. |
| **Notes** | Capture and maintain notes. |
| **Calendar** | View and manage calendar events. |
| **Files** | Manage file metadata and local previews. |
| **Developer Tools** | A dedicated area for developer-oriented utilities. |
| **Settings** | Manage available workspace preferences. |

### Product experience

- **Focused interface:** a light, minimal visual system with clear hierarchy.
- **Responsive workspace:** navigation and page layouts designed to adapt across screen sizes.
- **Motion with purpose:** Framer Motion is used for selected interface transitions and feedback—not constant decorative movement.
- **Accessible foundations:** semantic controls, labels, and interaction feedback should remain part of every feature.

## Technology

| Layer | Tools |
| --- | --- |
| UI | React 19, TypeScript |
| Build | Vite 8 |
| Routing | React Router |
| Styling | Tailwind CSS 4 and CSS |
| Motion | Framer Motion |
| Icons | Lucide React |
| Forms and validation | React Hook Form, Zod |
| Client state | Zustand |
| Testing | Vitest, Testing Library-compatible JSDOM setup |
| Code quality | ESLint |

## Getting started

### Requirements

- Node.js **24 or later** (use the version supported by the repository's CI configuration).
- npm.

### 1. Clone the repository

```bash
git clone https://github.com/Alade017/alad-ai-assistant.git
cd alad-ai-assistant
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

The app can run in its current mock-data mode without an API server.

Create a `.env.local` file in the project root if you need to configure the API client:

```env
# Optional: base URL for the API client
VITE_API_BASE_URL=

# Mock data is enabled by default.
# Set to false only when the corresponding real services are available.
VITE_USE_MOCK_DATA=true
```

Do not put private API keys or secrets in `VITE_*` variables. Vite exposes these values to the browser bundle.

### 4. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite in your terminal.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Run TypeScript project builds and create the production bundle. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run ESLint across the project. |
| `npm test` | Run the Vitest test suite once. |

Before submitting a change, run:

```bash
npm run lint
npm test
npm run build
```

## Project structure

The codebase is organised by application responsibility:

```text
src/
├── components/
│   ├── branding/       # ALAD logo and brand components
│   └── layout/         # Workspace shell and navigation
├── config/             # Runtime environment configuration
├── data/               # Navigation and local UI data
├── pages/              # Landing, workspace, and auth pages
├── services/
│   ├── adapters/       # Service adapter implementations
│   ├── ai/             # AI service contract and implementation
│   ├── conversationManager.ts
│   ├── interfaces.ts   # Service contracts
│   └── localStorageRepository.ts
├── types/              # Shared domain and conversation types
├── App.tsx             # Application routes
└── main.tsx            # Application entry point

public/
└── brand/              # ALAD brand assets
```

## Architecture notes

ALAD separates page components from service contracts so that UI features can use consistent interfaces while service implementations evolve.

- **Service interfaces** define contracts for authentication, profiles, conversations, messages, AI communication, tasks, reminders, notes, memory, calendar, files, and settings.
- **Local storage repository** provides versioned storage envelopes, validation, migration handling, and preservation of corrupt records.
- **Conversation manager** coordinates conversation state and message operations.
- **Environment configuration** exposes the optional API base URL and mock-data switch.

This separation is intended to make future API integrations easier to introduce without coupling every page directly to transport or persistence details.

## Development status

ALAD is under active development. The current repository includes a working frontend structure and local/mock service implementations, but not every screen represents a production-backed feature.

**Important current limitations:**

- The AI assistant currently uses a **mock response service**. It does not yet call a production AI model.
- The sign-in and sign-up screens are UI flows only. Authentication is **not connected**; submitted credentials are not sent or stored.
- The service interfaces and optional API configuration provide integration boundaries, but they do not mean a production backend is already deployed.
- Do not treat local browser storage as cloud sync, secure account storage, or a cross-device database.

These limitations are documented deliberately so that the README does not imply integrations that are not implemented.

## Contributing

1. Create a focused feature branch from the agreed base branch.
2. Inspect the existing service contracts and related tests before changing behaviour.
3. Keep changes scoped; avoid unrelated UI or architecture refactors.
4. Add or update tests for changed behaviour.
5. Run lint, tests, and the production build.
6. Open a pull request with a concise summary, screenshots for visual changes, and the validation results.

## Brand

ALAD's visual identity uses a geometric symbol and a blue-to-violet gradient, supported by a clean, light interface and restrained motion. Use the existing assets in `public/brand` rather than recreating or modifying the mark.

---

<div align="center">
  <sub>ALAD · Your Personal Intelligence</sub>
  <br />
  <sub>Think clearly. Move with purpose.</sub>
</div>
