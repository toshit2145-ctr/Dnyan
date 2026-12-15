# Dnyan

A local-first AI engineering assistant that answers questions from your PDFs with page references, and uses tools only after you approve them.

![Dnyan dashboard](docs/dashboard.png)

## Features

- **Document Q&A (RAG):** upload a PDF and get answers with the page numbers that were searched.
- **MCP tool server:** calculator, document search and document status, built with the official MCP Python SDK.
- **Agent with human approval:** the model picks a tool, and nothing runs until you click Approve.
- **Local models:** runs on your own machine with Ollama.
- **Web dashboard:** Notes, General and Agent modes.

## Architecture

```mermaid
flowchart LR
  UI[Next.js dashboard] --> API[FastAPI backend]
  API --> RAG[PDF search]
  API --> AGENT[Agent with approval]
  AGENT --> MCP[MCP tools]
  RAG --> OLLAMA[Ollama]
  AGENT --> OLLAMA
  API --> OLLAMA
```

## Tech stack

Next.js, Tailwind CSS, Python, FastAPI, Ollama (`qwen3.5:2b`, `nomic-embed-text`), MCP Python SDK.

## Run it locally

Requirements: Python 3.11, Node.js, Ollama.

```bash
ollama pull qwen3.5:2b
ollama pull nomic-embed-text
```

Backend (Windows):

```bash
cd backend
python -m venv venv
venv\Scripts\activate
python -m pip install -r requirements.txt
python -m uvicorn main:app
```

Frontend (second terminal):

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000

## Current limitations

- One tool call per agent task.
- Page references show what was searched, so check important answers against the PDF.
- Scanned PDFs without selectable text are not supported.
- The search index is a local JSON file.

## Roadmap

- Multi-step agent with task history
- Streaming responses
- SQLite or a vector database for storage
- Retrieval evaluation on a fixed question set

## Author

Built by Toshit.
