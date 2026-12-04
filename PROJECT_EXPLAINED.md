# DocuMind — The Whole Project Explained (Beginner Edition)

This guide explains the project from start to finish in plain English.
It is based on the real code and the git history. For a step-by-step trace with a diagram, see `docs/WORKFLOW.md`.

---

## 1. What the project does, and the problem it solves

**The problem:** long PDFs such as contracts, invoices, handbooks and reports are slow to read. When you need one fact ("How many vacation days do employees get?") you have to search through pages by hand. A normal chatbot can't help either, because it hasn't read *your* file and may make up an answer.

**What DocuMind does:** you log in, upload PDFs, and then:

- **Ask questions:** you get an answer **plus citations** (file name + page number), so you can check it yourself.
- **Summarize:** you get a short summary and the key points.
- **Extract:** you type field names like "invoice date" or "total amount" and get a table you can download as CSV.
- **Chat across several documents** at once.

If the answer is not in the document, the app says **"Not found in the document."** instead of guessing.

The technique behind this is called **RAG (Retrieval-Augmented Generation)**:
1. **Retrieval:** first *find* the most relevant pieces of your document.
2. **Generation:** then let an AI *write* an answer using only those pieces.

---

## 2. Tech stack, and why each tool was chosen

| Part | Tool | Why it was chosen |
|---|---|---|
| Frontend | **Next.js + React + TypeScript** | The most popular way to build modern web apps. TypeScript catches mistakes before the code runs. |
| Styling | **Tailwind CSS** | Fast to style pages by adding classes in the HTML. No separate CSS files needed. |
| Backend | **Python + FastAPI** | Python is the main language for AI work. FastAPI is fast, simple, and creates an interactive test page automatically at `/docs`. |
| Database | **PostgreSQL** | A reliable, standard database for users, documents and chats. |
| Vector search | **pgvector** (a PostgreSQL extension) | Stores "meaning vectors" and finds similar ones *inside the same database*, so there is no separate vector database to run or pay for. |
| PDF reading | **PyMuPDF** | Fast and accurate at pulling text out of PDFs, page by page. |
| Embeddings | **all-MiniLM-L6-v2** via **fastembed (ONNX)** | Free, runs on the server's CPU, needs no API key. fastembed uses much less memory than PyTorch (see section 9). |
| AI (LLM) | **Google Gemini** (default, free tier) or **Anthropic Claude** | Gemini keeps the live demo free. Claude is an option you switch on in `.env`. |
| Login | **JWT + bcrypt** | bcrypt stores passwords safely as hashes. A JWT is a signed "ticket" the browser sends with every request. |
| Tests | **pytest** | The standard Python testing tool. |
| Containers | **Docker + docker-compose** | Starts the database and backend with one command, the same way on every computer. |
| CI/CD | **GitHub Actions** | Runs all the tests automatically on every push. |
| Hosting | **Vercel** (frontend), **Render** (backend), **Neon** (database) | Each one has a free plan. |

---

## 3. Folder structure

```
AI-Doc-Int/
├── PLAN.md, AGENTS.md, CLAUDE.md   ← the plan + rules the project was built from
├── README.md, DEPLOY.md            ← how to run it / how to deploy it
├── docker-compose.yml              ← starts PostgreSQL+pgvector and the backend locally
├── render.yaml                     ← tells Render how to run the backend online
├── .env.example                    ← list of settings (copy to .env, never commit .env)
├── .github/workflows/ci.yml        ← automatic tests on every push
├── samples/                        ← sample-invoice.pdf, sample-handbook.pdf to try the app
├── docs/                           ← DEMO_SCRIPT.md, WORKFLOW.md, screenshots
├── backend/
│   ├── Dockerfile                  ← recipe to build the backend container
│   ├── requirements.txt            ← Python packages
│   ├── db/init.sql                 ← turns on pgvector when the database is created
│   ├── app/
│   │   ├── main.py                 ← starts FastAPI, creates tables, health check
│   │   ├── config.py               ← reads settings from .env
│   │   ├── database.py             ← connects to PostgreSQL
│   │   ├── models.py               ← database tables
│   │   ├── schemas.py              ← shapes of the JSON going in and out of the API
│   │   ├── auth.py                 ← password hashing, JWT tokens, "who is logged in"
│   │   ├── routers/                ← the API endpoints (URLs)
│   │   │   ├── auth.py             ← register, login, me
│   │   │   ├── documents.py        ← upload, list, delete, background processing, search
│   │   │   ├── chat.py             ← create chat, ask a question (RAG), history
│   │   │   ├── insights.py         ← summary, extraction, dashboard stats
│   │   │   └── llm_errors.py       ← turns AI errors into clear HTTP errors
│   │   └── services/               ← the "real work"
│   │       ├── pdf_reader.py       ← PDF → text per page
│   │       ├── chunker.py          ← text → small overlapping pieces
│   │       ├── embeddings.py       ← text → meaning vectors
│   │       ├── retriever.py        ← vector search in pgvector
│   │       └── llm.py              ← ALL prompts and AI calls (Gemini/Claude)
│   └── tests/                      ← pytest tests (the AI is faked)
└── frontend/
    ├── app/
    │   ├── (auth)/login, register  ← login / sign-up pages
    │   └── (app)/
    │       ├── page.tsx            ← dashboard
    │       ├── documents/[id]/     ← one document: Chat | Summary | Extract tabs
    │       └── chats/              ← multi-document chat
    ├── components/                 ← building blocks: Sidebar, UploadBox, ChatWindow,
    │                                  CitationChip, SourcePanel, SummaryCard, ExtractTable…
    └── lib/
        ├── api.ts                  ← EVERY call to the backend goes through here
        └── useChatSession.ts       ← shared chat logic (single and multi-document chat)
```

**The golden rule of the layout:** *routers* receive requests, *services* do the work, and `llm.py` is the only file that talks to the AI. Because of this, adding Gemini mainly meant changing one file.

---

## 4. How it was built, step by step (from git history)

The whole project took **20 commits over 3 days (Nov 26–28, 2026)** and followed `PLAN.md` one milestone at a time.

| # | Commit | What was added |
|---|---|---|
| 0 | `791630f` | **The plan first:** `PLAN.md`, `AGENTS.md`, `CLAUDE.md`. No code yet. |
| 1 | `bdceae1` | **Setup:** Docker Compose with PostgreSQL + pgvector; `GET /api/health`. |
| 2 | `34468c1` | **Auth:** register / login with JWT; protected `/me` route. |
| 3 | `880af2d` | **Upload:** PDF checks, page-by-page text extraction, list / delete documents. |
| 4 | `2db5af7` | **Chunking + embeddings** stored in pgvector. |
| 5 | `40da1e0` | **Retrieval:** a search endpoint returning the top matching chunks. |
| 6 | `5f4d9e2` | **RAG answers** with Claude, page citations, chat history. Also fixed a crash when two requests loaded the model at the same time. |
| 7 | `5e30877` | **Frontend skeleton:** Next.js, login / register, sidebar, CORS. |
| 8 | `c011cf7` | **Dashboard:** drag-and-drop upload, live status, stats cards. |
| 9 | `e7751e8` | **Chat UI:** citation chips, source panel, history. |
| 10 | `f8514d6` | **Summary + Extract** tabs, safe CSV download. |
| 11 | `95d0335` | **Multi-document chat**, with a shared chat hook. |
| 12 | `1e064d3` | **Tests:** pytest with a faked AI and a separate test database. |
| 13 | `dff30e5` | **CI:** GitHub Actions runs tests + frontend lint / build on every push. |
| 14 | `5019042` | **First deploy** (Vercel + Hugging Face Spaces + Neon). Page text moved into the database. Docker now runs as a non-root user. |
| 15 | `9cdd48c` | **README** with diagrams, features, API table, demo script. |
| — | `60fc129` | **Moved to Render's free plan:** fastembed (ONNX) instead of PyTorch, 30-page limit, stress test (section 9). |
| — | `28423ac` | Render region set to **Singapore**, next to the Neon database. |
| — | `aee3878` | **Gemini added** as the free AI; Claude kept as an option. |
| — | `fc52831` | README: live link, how to try it, Gemini key setup. |

**The order matters:** backend before frontend, and search before AI. Each piece was tested on its own (in `/docs`) before the next piece was built on top of it.

---

## 5. Flow of a PDF upload

```
upload → extract → chunk → embed → store
```

| Step | File → function | In | Out |
|---|---|---|---|
| **Pick file** | `frontend/components/UploadBox.tsx` → `DocumentsProvider.upload()` → `lib/api.ts · uploadDocument()` | the file you dropped | an HTTP request with the file |
| **Upload + checks** | `backend/app/routers/documents.py` → `upload_document()` | the PDF bytes + your login token | a `documents` row with `status = "processing"`; the PDF saved temporarily to disk; reply **202** right away |
| **Start background job** | `documents.py` → `process_document()` (one document at a time) | document id | — |
| **Extract** | `backend/app/services/pdf_reader.py` → `extract_pages()` | the PDF file path | a list of `{page_number, text}`; saved to the `document_pages` table |
| **Chunk** | `backend/app/services/chunker.py` → `chunk_pages()` / `split_text()` | the pages | pieces of ≤ 800 characters with 150 characters of overlap, each with its page number |
| **Embed** | `backend/app/services/embeddings.py` → `embed_texts()` | the chunk texts | one vector of **384 numbers** per chunk |
| **Store** | back in `documents.py` → `_process_document()` | chunks + vectors | rows in the `chunks` table; `status = "ready"`; the temporary PDF is deleted |
| **Show status** | `DocumentsProvider.tsx` asks `listDocuments()` **every 2 seconds** | — | the badge changes from processing to ready |

The upload checks run in this order: the name ends in `.pdf`, the file is ≤ 20 MB, the content starts with `%PDF-`, and the PDF has ≤ 30 pages. If a PDF has no text at all (for example a scanned image), its status becomes **failed**.

---

## 6. Flow of a question

```
question → embed → retrieve → prompt → LLM → answer
```

| Step | File → function | In | Out |
|---|---|---|---|
| **Question** | `ChatWindow.tsx` → `lib/useChatSession.ts` → `api.createChat()` (first time only), then `api.askQuestion()` | your question | `POST /api/chats/{id}/ask` |
| **Receive** | `backend/app/routers/chat.py` → `ask()` | `{question}` | checks the chat is yours; finds the chat's documents |
| **Embed** | `services/embeddings.py` → `embed_text()` (called by the retriever) | question text | a 384-number vector |
| **Retrieve** | `services/retriever.py` → `search_chunks()` | question vector, your user id, document ids | the **5** closest chunks (**8** for multi-document chats), only from *your* *ready* documents, each with a similarity score |
| **Prompt** | `services/llm.py` → `answer_question()` → `format_excerpts()` | the chunks | numbered excerpts `<excerpt number="1" document="x.pdf" page="3">…` + the question + strict rules ("answer ONLY from the excerpts") |
| **LLM** | `llm.py` → `_structured_call()` → `_gemini_call()` or `_claude_call()` | the prompt + a required JSON shape | JSON `{found, answer, sources: [1, 3]}` |
| **Answer** | back in `chat.py · ask()` | source numbers | each number mapped to a citation `{document, page, snippet}`; both messages saved in `messages` |
| **Show** | `ChatWindow.tsx · groupCitations()` → `CitationChip.tsx` → `SourcePanel.tsx` | the answer + citations | answer text with chips like "invoice.pdf · p. 2"; clicking a chip shows the source text |

**Safety nets:**
- `found = false` → the answer is "Not found in the document."
- The AI refuses → the answer is "Sorry, I can't help with that request."
- No API key → error **503**. Rate limited → **429**. Other AI failure → **502** (see `routers/llm_errors.py`).

**Summary and Extract are different:** they don't use chunks. `routers/insights.py` loads *all* the page text from `document_pages` and sends the whole document (up to 500,000 characters) to `llm.summarize_document()` or `llm.extract_fields()`.

---

## 7. How the database is set up

**On your computer (Docker):**
- `docker-compose.yml` starts the image `pgvector/pgvector:pg16`, which is PostgreSQL 16 with pgvector already installed.
- It listens on port **5433** on your computer, so it doesn't clash with any other PostgreSQL you may have.
- The data lives in a Docker *volume* (`pgdata`), so it survives restarts.
- `backend/db/init.sql` runs once when the database is first created: `CREATE EXTENSION IF NOT EXISTS vector;`.
- The backend container waits until the database's health check passes.

**When the backend starts** (`backend/app/main.py → lifespan()`):
1. It runs `CREATE EXTENSION IF NOT EXISTS vector` again. This is needed on a brand-new hosted database such as Neon.
2. `Base.metadata.create_all()` creates any tables that are missing, based on `models.py`.
3. It starts loading the embedding model in the background, so the first upload isn't slow.

**The tables** (`backend/app/models.py`):

| Table | What it stores |
|---|---|
| `users` | email, password hash |
| `documents` | owner, filename, pages, size, status (processing / ready / failed) |
| `document_pages` | the full text of each page (used by Summary and Extract) |
| `chunks` | page number, chunk text, **embedding `Vector(384)`** |
| `chats` | owner, title |
| `chat_documents` | which documents each chat uses |
| `messages` | role (user / assistant), text, **citations as JSON** |
| `summaries` | summary + key points for a document |

- The `chunks.embedding` column has an **HNSW index** using cosine distance, which makes "find the most similar vectors" fast.
- Deleting a document deletes its chunks and pages automatically (`ON DELETE CASCADE`).
- **Online**, the database is **Neon** (hosted PostgreSQL), and the backend reaches it through `DATABASE_URL`.

---

## 8. How testing works (including the stress test)

### Automated tests (pytest)
- They live in `backend/tests/`. There are 8 test files with about **58 tests**:
  - `test_auth.py` (11): register, login, wrong password, bad tokens
  - `test_documents.py` (13): upload, file checks, page limit, damaged PDFs, users only seeing their own files, file deleted after processing
  - `test_chunker.py` (8): chunk size, overlap, no cut words, page numbers
  - `test_retrieval.py` (7): the right chunk is found, results are sorted, other users' documents are never searched
  - `test_chat.py` (8): answers with citations, "not found", refusals, history, multi-document chat, error codes
  - `test_gemini.py` (7): the Gemini provider
  - `test_config.py` (3) and `test_insights.py` (1)
- **A separate test database:** `tests/conftest.py` creates `<your db name>_test`, so tests never touch your real data. It also builds small PDFs on the fly with `make_pdf()`.
- **The AI is faked:** `test_chat.py` has a `FakeClaude` class that takes the place of the real AI and returns ready-made JSON. Tests therefore need **no API key, cost nothing, and always give the same result**.
- **The embedding model is real**, so the retrieval tests check that real meaning-search works.
- Run them with `docker compose exec backend pytest`, or with `pytest` inside `backend/`.

### CI (GitHub Actions)
`.github/workflows/ci.yml` runs on every push:
1. **Backend job:** starts a throwaway PostgreSQL + pgvector database, installs packages, and runs `pytest -v`.
2. **Frontend job:** runs `npm run lint`, `npm run build` and a TypeScript type check.

`render.yaml` sets `autoDeployTrigger: checksPass`, which means **Render only deploys a new version after these checks pass.**

### The stress test
An honest note: **there is no stress-test script in the repo.** It was a manual test done while moving to Render (commit `60fc129`). The backend was run under the **same limits as Render's free plan (512 MB memory, 0.1 CPU)**, and two 30-page PDFs were processed while questions were asked at the same time. The results are recorded in the commit message:

- Two 30-page PDFs took **about 140 seconds each**.
- Questions were answered in **0.7–1.6 seconds** *while* PDFs were processing.
- Peak memory was about **330 MB**, safely under 512 MB. (The README rounds this to "~350 MB".)

The test also explains the numbers in the code. `embeddings.py` notes that embedding 32 chunks at a time peaked at about 570 MB, which is too much, while 8 at a time peaked at about 385 MB. That is why `BATCH_SIZE = 8`.

---

## 9. Deployment to Render, and the 512 MB memory problem

### How deployment works
- **Frontend → Vercel.** Vercel builds the Next.js app from GitHub. `NEXT_PUBLIC_API_URL` points it at the backend.
- **Database → Neon.** Neon is free hosted PostgreSQL, in the Singapore region.
- **Backend → Render**, set up by `render.yaml` (a "Blueprint"):
  - `runtime: docker`: Render builds `backend/Dockerfile`.
  - `plan: free`: **512 MB memory, 0.1 CPU**. The server sleeps after 15 minutes without visitors, so the first request afterwards takes 30–60 seconds.
  - `region: oregon`: a US region. Gemini's free API refuses requests from Render's Singapore region ("User location is not supported"), so the backend runs in the US even though Neon is in Singapore. Database calls are a little slower, but the AI works.
  - `healthCheckPath: /api/health`: Render checks that the app is alive.
  - Secrets (`DATABASE_URL`, `LLM_API_KEY`, `CORS_ORIGINS`) are typed into Render's dashboard and never stored in git. Render generates `JWT_SECRET` itself.
  - The Dockerfile downloads the embedding model **at build time** and runs the app as a normal (non-root) user. Render tells the app which port to use through `$PORT`.

### The 512 MB problem: what went wrong
This was fixed in commit `60fc129`, in an earlier work session.

1. **PyTorch is huge.** The original embedding code used `sentence-transformers`, which needs **PyTorch**. Just loading it takes a big share of 512 MB. With the app and the processing on top, the server would run out of memory, and Render kills an app that goes over its limit.
2. **Big batches spiked memory.** Embedding 32 chunks at a time peaked at about 570 MB, which is over the limit.
3. **0.1 CPU and too many threads.** Inside Docker, the app "sees" all of the computer's CPU cores, but Render only gives it a tenth of one. Many threads fighting over that tiny slice made everything much slower.
4. **Questions waited behind uploads.** A lock around embedding meant a user's question could wait *minutes* for an upload to finish, because Python locks don't take turns fairly.
5. **Long PDFs took too long** on such a small CPU.

### How it was fixed

| Problem | Fix | Where |
|---|---|---|
| PyTorch too big | Switched to **fastembed (ONNX Runtime)**: the **same model and the same vectors**, with far less memory | `requirements.txt`, `services/embeddings.py` |
| Memory spikes | `BATCH_SIZE = 8` | `embeddings.py` |
| Thread fighting | `EMBEDDING_THREADS = 1` | `embeddings.py` |
| Questions stuck behind uploads | Removed the embedding lock; instead, **uploads are processed one at a time** (`_processing_lock`), so questions only share the CPU | `routers/documents.py` |
| Long processing | **30-page limit** (`MAX_PDF_PAGES`), checked at upload | `config.py`, `documents.py`, `render.yaml` |
| Slow start | Model downloaded during the Docker build, and loaded in a background thread at startup so the port opens quickly | `Dockerfile`, `main.py` |

**Result:** about 330 MB peak, a 30-page PDF ready in about 2½ minutes, and questions answered in about 1 second even during processing.

---

## 10. Ten interview questions (with simple answers)

**1. What is RAG and why did you use it?**
RAG means "retrieve, then generate". I first find the parts of the document that relate to the question, then give only those parts to the AI. This keeps answers grounded in the document, makes citations possible, and works even for documents larger than what the AI can read at once.

**2. Why do you split documents into chunks?**
A whole document is too large to send for every question, and a whole page mixes many topics. Small chunks (≤ 800 characters) give precise matches. The 150-character overlap makes sure an idea cut at a boundary still appears whole in one chunk. Chunks never cross pages, so every chunk has an exact page number for citations.

**3. What is an embedding?**
A list of numbers (384 in my case) that represents the *meaning* of a text. Texts with similar meaning get similar vectors, so "vacation days" can match "annual leave" even though the words are different.

**4. How does vector search work in your app?**
I embed the question, then pgvector finds the chunks with the smallest **cosine distance** to it, using an HNSW index for speed. The query also filters to the user's own ready documents.

**5. How do you stop the AI from making things up?**
Four ways:
- The prompt says to answer **only** from the excerpts.
- The AI must reply with structured JSON that includes `found: true/false`.
- If the answer isn't found, the app shows "Not found in the document."
- Citations only point to excerpts the AI really received; invalid numbers are thrown away.

**6. How do citations work?**
Each excerpt sent to the AI is numbered and tagged with its file and page. The AI returns the numbers it used, and the backend maps each number back to the real chunk to build `{document, page, snippet}`.

**7. How do you keep users' data private?**
- Every protected route checks the JWT.
- Every database query filters by the logged-in user's id, and the retriever only searches that user's documents.
- Another user's document returns **404**, not 403, so nobody can even learn which document ids exist.
- Passwords are stored as bcrypt hashes.

**8. How do you test code that calls an AI?**
I replace the AI client with a fake (`FakeClaude`) that returns ready-made JSON. Tests run with no API key, no cost and no randomness. They use a separate test database, and CI runs them on every push.

**9. Why is the upload processed in the background?**
Reading, chunking and embedding a 30-page PDF takes about 2 minutes on the free server. The upload replies immediately with status "processing". The work runs in a FastAPI background task, and the frontend checks the status every 2 seconds.

**10. What was the hardest problem, and how did you solve it?**
Fitting the backend into Render's free plan (512 MB, 0.1 CPU). PyTorch alone used too much memory. I switched to fastembed (ONNX), which gives the same model and the same vectors with far less memory. I also reduced the batch size to 8, used one thread, processed uploads one at a time so questions never wait, and added a 30-page limit. A stress test under the same limits showed about 330 MB peak and about 1-second answers during processing.
