# Agricks

Agricks is a full-stack workspace for managing agrobrick operations. The repository contains a TypeScript/Express backend with Prisma and MongoDB, plus a React/Vite frontend for dashboards, materials, batches, bricks, casting, reports, workspaces, and account flows.

## Project Structure

- `backend/` - Express API, Prisma schema, route handlers, controllers, and migration utilities.
- `frontend/` - React application built with Vite, Tailwind CSS, and reusable UI components.
- `package.json` - npm workspace scripts for installing, developing, and building both apps.

## Setup

Install dependencies:

```bash
npm install
```

Create local environment files:

- `backend/.env`
- `frontend/.env`

These files are intentionally ignored by Git because they can contain database URLs, API keys, and other local secrets.

Run both apps in development:

```bash
npm run dev
```

Run apps separately:

```bash
npm run dev:backend
npm run dev:frontend
```

Build:

```bash
npm run build:backend
npm run build:frontend
```

## Notes

- `node_modules/`, build output, local `.env` files, and uploaded runtime files are ignored.
- Keep production credentials outside the repository and configure them through your hosting provider.
