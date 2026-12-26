# AI Story & Cinematic Video Generator

Create stories, screenplays, storyboards, and cinematic videos with AI-powered tools powered by [Runway](https://runwayml.com/).

> **Important:** The app UI is fully functional, but video generation requires a valid **Runway Dev API key** and **API credits** on your Runway account. The app will clearly display configuration and account errors until those are set up — it will not silently pretend generation works.

## Features

- 🎭 Genre selector (fantasy, sci-fi, mystery, romance, thriller, horror, comedy, drama, adventure, historical)
- 📝 Title, story idea, and characters input
- 🎨 Visual style and aspect ratio options (16:9, 9:16, 1:1)
- 🎬 Scene count control with storyboard cards
- 📜 Screenplay/story text panel
- 🎥 Generate Video button with task status polling and video preview
- 🔒 Age-appropriate content enforcement (explicit sexual content and graphic violence are rejected server-side)
- 📱 Responsive, mobile-friendly design

## Setup

### 1. Prerequisites

- Node.js 18+ and npm
- A [Runway developer API key](https://dev.runwayml.com/) — **this is a separate Runway Dev API key, NOT the "Runway" connection inside ChatGPT**. ChatGPT's Runway connector cannot be used by this app.

### 2. Install dependencies

```bash
npm install
```

This installs Next.js, React, Tailwind CSS, and the official `@runwayml/sdk` package.

### 3. Configure environment variables

Create a `.env.local` file in the project root (copy from `.env.example`):

```bash
cp .env.example .env.local
```

Then edit `.env.local` and set your Runway API key:

```
RUNWAYML_API_SECRET=your_runway_dev_api_key_here
```

The API key is used **server-side only** (in API routes) and is never exposed to the browser.

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. You will be redirected to the dashboard at `/dashboard`.

### 5. Deploy to Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/).
3. In the Vercel project settings, add the environment variable:
   - `RUNWAYML_API_SECRET` = your Runway Dev API key
4. Deploy. Vercel auto-detects Next.js — no build config changes needed.

## Content Policy

This platform enforces age-appropriate content guidelines:

- Explicit sexual content is rejected
- Graphic violence is rejected

Requests containing such content are rejected by the server with a clear error message.

## Project Structure

```
app/
  page.tsx                 # Landing page → links to dashboard
  layout.tsx               # Root layout
  globals.css              # Tailwind styles
  dashboard/
    page.tsx               # Main dashboard (client-side, responsive)
  api/
    generate/route.ts      # POST: start video generation (Runway SDK, server-side key)
    status/[id]/route.ts   # GET: poll generation task status
lib/
  types.ts                 # Shared TypeScript types
  runway.ts                # Runway API helpers
```

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| "Configuration error" on Generate | `RUNWAYML_API_SECRET` not set | Add it to `.env.local` (local) or Vercel env vars, then restart/redeploy |
| "Authentication error" | Invalid API key | Double-check your Runway Dev API key |
| "Account error" on Generate | No credits or insufficient permissions | Check your Runway account billing/credits |
| Video preview stays empty | Task still processing | Wait — the dashboard polls task status automatically |

## License

Private project.
