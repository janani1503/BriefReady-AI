# BriefReady AI — Full-stack project requirement analyser

## Start the app on Windows (recommended)

**Do not open `frontend/index.html` directly.** This is a React/Vite app and must run through its development server.

1. Extract the ZIP completely using **Right-click → Extract All**.
2. Install [Python 3.10+](https://www.python.org/downloads/) and [Node.js LTS](https://nodejs.org/) if needed.
3. Double-click **`RUN-BRIEFREADY.bat`** in the extracted `briefready-ai` folder.
4. The first run installs Python and frontend packages (internet required).
5. The browser opens at **http://localhost:5173**. Keep both terminal windows open.

If the browser opens before Vite is ready, wait until the frontend terminal displays `Local: http://localhost:5173`, then refresh.

For a short version, see `OPEN-ME-FIRST.txt`.

---

BriefReady AI turns unstructured project requests from emails and chat messages into an organised, editable project brief. This implementation follows the BriefReady AI presentation's current-prototype scope: request input, AI analysis, confirmed/unclear/missing classification, clarification questions, brief generation, deliverables checklist, and an output dashboard.

## Included features

- Responsive React dashboard for desktop and mobile.
- Paste a client email, chat or project description and analyse it.
- Requirement classification into **Confirmed**, **Unclear** and **Missing**.
- Ambiguity detection for vague terms such as “modern”, “simple”, “quickly” and “ASAP”.
- Client clarification question generation.
- Editable Markdown project brief with project overview, requirements, questions, deliverables, timeline, budget and responsibilities.
- Deliverables checklist with progress tracking.
- Copy questions, brief and checklist; export the brief as Markdown.
- Persistent analysis history and saved brief/checklist progress using SQLite.
- Optional LLM analysis through an OpenAI-compatible Chat Completions API. Without an API key, the local rule-based engine works for demos.
- API health endpoint and interactive FastAPI docs.

## Technology

- Frontend: React 18, Vite, Lucide icons
- Backend: Python, FastAPI, Pydantic
- Storage: SQLite
- Optional AI: OpenAI-compatible API

## Run locally on Windows

### 1. Start the backend

Open a terminal in the project root:

```powershell
cd backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn main:app --reload --port 8000
```

Backend health: http://localhost:8000/api/health  
API documentation: http://localhost:8000/docs

### 2. Start the frontend

Open a second terminal in the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

## Run locally on macOS / Linux

Terminal 1:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload --port 8000
```

Terminal 2:

```bash
cd frontend
npm install
npm run dev
```

## Enable LLM-powered analysis (optional)

Edit `backend/.env`:

```env
OPENAI_API_KEY=your_api_key_here
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

Restart the backend. The API key stays on the backend and must never be placed in frontend code or committed to GitHub. The app works without a key using local heuristic analysis; the interface labels the active analysis mode.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Backend and AI configuration status |
| POST | `/api/analyze` | Analyse a project request and save the result |
| GET | `/api/history` | List saved analyses |
| GET | `/api/history/{id}` | Read one saved analysis |
| PUT | `/api/history/{id}` | Save edited brief and checklist progress |
| DELETE | `/api/history/{id}` | Delete a saved analysis |

Example request:

```json
{
  "request": "Build a modern website for my clothing business as soon as possible. Customers should browse products and contact us."
}
```

## GitHub upload

Create an empty repository on GitHub. From the project root:

```bash
git init
git add .
git commit -m "Build BriefReady AI full-stack app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/briefready-ai.git
git push -u origin main
```

Do not commit `.env`, API keys, or the SQLite database. `.gitignore` excludes them.

## Important scope notes

- The local analysis engine is a useful demo fallback, not a substitute for a trained domain-specific model. Review its classifications and questions.
- The LLM option requires the user to supply a valid API key and may incur provider charges.
- SQLite history is stored in `backend/briefready.db` on the machine running the backend. For a public multi-user deployment, use managed persistent storage and add authentication/authorization before exposing client data.
- Multiple-language input, downloadable PDF briefs, risk analysis, industry templates, completeness scoring and voice input are shown as **future enhancements** in the presentation; they are not represented as completed features in this prototype.
- No hosting account, GitHub repository, or API credentials are included. The app is ready to run locally and can be pushed to a repository owned by the team.
