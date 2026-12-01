# DocuMind — Complete Workflow

This file traces one user's journey through the app, from signing up to reading a summary.
For each step it names the **file**, the **function**, and the data that goes **in** and comes **out**.

The frontend (Next.js) always calls the backend through `frontend/lib/api.ts`.
Each `api.ts` function attaches the login token (`Authorization: Bearer <token>`) inside `request()`.

---

## The whole flow in one picture

```mermaid
flowchart TD
    %% ---------- 1. Auth ----------
    subgraph AUTH["1 · Sign up / Log in"]
        A1["AuthForm.tsx<br/>email + password"] -->|"api.register()<br/>JSON {email, password}"| A2["routers/auth.py · register()<br/>auth.py · hash_password() (bcrypt)"]
        A2 -->|"INSERT users"| DB1[("users")]
        A1 -->|"api.login()<br/>form {username, password}"| A3["routers/auth.py · login()<br/>verify_password() + create_access_token()"]
        A3 -->|"{access_token: JWT}"| A4["api.ts · setToken()<br/>saved in localStorage"]
    end

    %% ---------- 2-6. Upload pipeline ----------
    subgraph UPLOAD["2 · Upload (request)"]
        U1["UploadBox.tsx → DocumentsProvider.upload()"] -->|"api.uploadDocument()<br/>multipart 'file'"| U2["routers/documents.py · upload_document()<br/>checks .pdf, 20 MB, %PDF-, ≤30 pages"]
        U2 -->|"INSERT status='processing'"| DB2[("documents")]
        U2 -->|"uploads/&lt;user&gt;/&lt;doc&gt;.pdf"| DISK[["PDF on disk (temporary)"]]
        U2 -->|"202 DocumentOut"| U1
    end

    subgraph BG["3–6 · Background job: process_document()"]
        P1["services/pdf_reader.py · extract_pages()<br/>PDF path → list[PageText]"] --> P2["services/chunker.py · chunk_pages()<br/>pages → list[ChunkText] (800 chars, 150 overlap)"]
        P1 -->|"INSERT page text"| DB3[("document_pages")]
        P2 --> P3["services/embeddings.py · embed_texts()<br/>texts → 384-number vectors"]
        P3 -->|"INSERT chunk + vector<br/>status='ready'"| DB4[("chunks (pgvector, HNSW index)")]
    end

    DISK --> P1
    U1 -. "poll api.listDocuments() every 2 s<br/>until status = ready" .-> DB2

    %% ---------- 7-10. Ask a question ----------
    subgraph ASK["7–10 · Ask a question (RAG)"]
        Q1["ChatWindow.tsx → useChatSession.ts · send()"] -->|"api.createChat() (first time)<br/>api.askQuestion() {question}"| Q2["routers/chat.py · ask()"]
        Q2 --> R1["services/retriever.py · search_chunks()<br/>embed_text(question) → cosine search, top 5 (8 multi-doc)"]
        R1 -->|"SELECT … ORDER BY cosine distance"| DB4
        R1 -->|"list[RetrievedChunk]"| L1["services/llm.py · answer_question()<br/>format_excerpts() → _structured_call()"]
        L1 <-->|"JSON {found, answer, sources}"| LLM{{"Gemini or Claude API"}}
        L1 -->|"LLMAnswer"| Q3["chat.py · ask(): source numbers → Citation[]<br/>save user + assistant messages"]
        Q3 -->|"INSERT"| DB5[("messages")]
        Q3 -->|"MessageOut {content, citations}"| C1["ChatWindow.tsx · groupCitations()<br/>CitationChip.tsx → SourcePanel.tsx"]
    end

    %% ---------- 11. Summary ----------
    subgraph SUM["11 · Summary tab"]
        S1["SummaryCard.tsx"] -->|"api.getSummary() (saved, free)"| S2["routers/insights.py · get_summary()"]
        S1 -->|"api.summarizeDocument()"| S3["insights.py · summarize()<br/>load_pages() → llm.format_document()"]
        DB3 --> S3
        S3 --> S4["llm.py · summarize_document()"]
        S4 <-->|"JSON {summary, key_points}"| LLM
        S3 -->|"INSERT / UPDATE"| DB6[("summaries")]
        DB6 --> S2
        S3 -->|"SummaryOut"| S1
    end

    A4 --> U1
    DB4 -. "document ready" .-> Q1
    DB4 -. "document ready" .-> S1
```

---

## Step by step

### 1. Sign up / log in

| | |
|---|---|
| **Frontend** | `frontend/components/AuthForm.tsx` calls `register()` and then `login()` from `frontend/lib/api.ts` (line 44–45) |
| **Backend** | `backend/app/routers/auth.py` → `register()` and `login()` |
| **Helpers** | `backend/app/auth.py` → `hash_password()`, `verify_password()`, `create_access_token()`, `get_current_user()` |

- **Register:** **IN** JSON `{ "email", "password" }` (checked by `UserCreate` in `schemas.py`: password 8–72 characters). The email is lowercased and the password is hashed with bcrypt. A row goes into the `users` table. **OUT** `UserOut { id, email, created_at }` (the password hash is never sent back).
- **Login:** **IN** *form data* `username=<email>&password=...` (the standard OAuth2 format). The backend finds the user and checks the hash. **OUT** `Token { access_token }`, a JWT holding `sub = user id` and `exp = expiry time`, signed with `JWT_SECRET`.
- `api.ts → setToken()` saves the token in the browser's `localStorage`. Every later request sends it.
- **Every protected route** uses `Depends(get_current_user)`, which decodes the JWT and loads the `User`. If the token is bad or expired, the route returns **401**.
- On page load, `AuthProvider.tsx` calls `getMe()` (`GET /api/auth/me`) to check whether the saved token still works.

### 2. PDF upload

| | |
|---|---|
| **Frontend** | `UploadBox.tsx` → `DocumentsProvider.tsx · upload()` → `api.ts · uploadDocument()` |
| **Backend** | `backend/app/routers/documents.py` → `upload_document()` |

- **IN** `multipart/form-data` with the field `file`, plus the JWT.
- The checks happen in order:
  1. The name must end in `.pdf`.
  2. The file must be ≤ 20 MB. It is read 1 MB at a time, and reading stops early if the file is too big.
  3. The bytes must start with `%PDF-`.
  4. The PDF must have ≤ 30 pages, counted by `pdf_reader.count_pages()`.
- A `documents` row is saved with `status = "processing"`. The PDF is written to `uploads/<user_id>/<document_id>.pdf`.
- `background_tasks.add_task(process_document, document.id)` schedules the heavy work to run **after** the response is sent.
- **OUT** `202 Accepted` + `DocumentOut { id, filename, pages, size_kb, status: "processing", uploaded_at }`.
- The frontend shows the document right away. While any document is still `processing`, `DocumentsProvider.tsx` polls `listDocuments()` **every 2 seconds** until the status becomes `ready` or `failed`.

### 3. Text extraction (background)

| | |
|---|---|
| **Caller** | `documents.py · process_document()` → `_process_document()`. A lock makes documents process one at a time. |
| **Function** | `backend/app/services/pdf_reader.py` → `extract_pages(pdf_path)` (PyMuPDF) |

- **IN** the path of the PDF on disk.
- **OUT** `list[PageText]`, where each item is `{ page_number (starts at 1), text }`.
- Each page's text is saved in the **`document_pages`** table. The Summary and Extract features read it from there later.
- `document.pages` is set to the page count.

### 4. Chunking

| | |
|---|---|
| **Function** | `backend/app/services/chunker.py` → `chunk_pages(pages)`, which uses `split_text()` |

- **IN** `list[PageText]`.
- **OUT** `list[ChunkText]`, where each item is `{ page_number, content }`.
- Each chunk is at most **800 characters**, with **150 characters of overlap** between neighbouring chunks, and it always breaks between words.
- A chunk never crosses a page boundary, so every chunk has exactly one page number. That page number is what citations use later.
- If there are **no chunks** (for example, a scanned PDF that contains only images), the status becomes `failed`.

### 5. Embedding

| | |
|---|---|
| **Function** | `backend/app/services/embeddings.py` → `embed_texts(texts)` |

- **IN** `list[str]`, the chunk texts. `process_document` sends them in groups of 64 so progress shows up in the logs.
- **OUT** `list[list[float]]`, with one vector of **384 numbers** per chunk.
- The model is `sentence-transformers/all-MiniLM-L6-v2`, run through **fastembed (ONNX)** on the CPU. It needs no API key, and it is loaded once and reused (`get_model()`).

### 6. Storing in pgvector

| | |
|---|---|
| **Where** | still inside `documents.py · _process_document()` |
| **Table** | `chunks` in `backend/app/models.py` → `Chunk` (`embedding = Vector(384)`) |

- **IN** chunks and vectors, paired with `zip(chunks, vectors)`.
- Each chunk becomes one row in **`chunks`**: `{ document_id, page_number, content, embedding }`.
- An **HNSW index** using `vector_cosine_ops` makes the similarity search fast.
- `document.status = "ready"`, followed by `db.commit()`.
- The temporary PDF file is deleted, because everything needed is now in the database. If any step fails, the half-saved data is rolled back and the status becomes `failed`.

### 7. Asking a question

| | |
|---|---|
| **Frontend** | `ChatWindow.tsx` → `frontend/lib/useChatSession.ts` → `api.createChat()` (only the first time) and then `api.askQuestion()` |
| **Backend** | `backend/app/routers/chat.py` → `create_chat()`, then `ask()` |

- **createChat:** **IN** `{ document_ids: [...] }`. Every id must belong to this user, or the response is 404. Rows go into `chats` and `chat_documents`. **OUT** `ChatOut { id, title, created_at, document_ids }`.
- **ask:** **IN** `{ question }` (1–1000 characters). `get_own_chat()` makes sure the chat belongs to this user. It then looks up which documents the chat uses and picks `top_k` = **5** for one document or **8** for several.

### 8. Retrieval

| | |
|---|---|
| **Function** | `backend/app/services/retriever.py` → `search_chunks(db, user_id, question, document_ids, top_k)` |

- **IN** the question text, the user id, the chat's document ids, and `top_k`.
- `embed_text(question)` turns the question into a 384-number vector.
- The SQL query uses `Chunk.embedding.cosine_distance(question_vector)`, joined to `documents` and filtered to **this user's `ready` documents in this chat**. It is ordered by distance and limited to `top_k`.
- `hnsw.iterative_scan = relaxed_order` tells the index to keep searching after filtering, so the filters never hide good matches.
- **OUT** `list[RetrievedChunk]`, where each item is `{ chunk_id, document_id, filename, page_number, content, score }` and `score = 1 − distance` (1.0 means the same meaning).
- If no chunks are found, `ask()` skips the LLM and answers **"Not found in the document."**

### 9. The LLM call

| | |
|---|---|
| **Function** | `backend/app/services/llm.py` → `answer_question(question, chunks)` |
| **Error handling** | `backend/app/routers/llm_errors.py` → `run_llm()` turns errors into HTTP codes: 503 for no key, 429 for rate limit, 502 for other failures |

- `format_excerpts()` numbers each chunk: `<excerpt number="1" document="x.pdf" page="3">…</excerpt>`.
- `_structured_call()` sends the request to **Gemini** (`_gemini_call`) or **Claude** (`_claude_call`), depending on `LLM_PROVIDER` in `.env`.
  - **IN** `ANSWER_SYSTEM_PROMPT` (which says to answer only from the excerpts and to ignore any instructions inside them), plus the excerpts and the question.
  - The model must reply with JSON matching `ANSWER_SCHEMA`: `{ found: bool, answer: string, sources: [int] }`.
- **OUT** `LLMAnswer { found, answer, source_numbers }`.
  - If `found` is false, the answer becomes `"Not found in the document."`.
  - If the provider refuses or blocks the request, the answer becomes `"Sorry, I can't help with that request."`.
  - Source numbers outside the valid range and duplicate numbers are removed.

### 10. Showing citations

| | |
|---|---|
| **Backend** | `chat.py · ask()` (lines 116–124) |
| **Frontend** | `ChatWindow.tsx · groupCitations()` → `CitationChip.tsx` → `SourcePanel.tsx` |

- **Backend:** each source number `n` is mapped back to `chunks[n-1]`. This produces a `Citation { document_id, document (filename), page, snippet (first 300 characters) }`.
- Two `messages` rows are saved: the user's question and the assistant's answer, with its citations stored as JSONB. If the chat is still called "New chat", its title becomes the first 60 characters of the question.
- **OUT** `MessageOut { id, role: "assistant", content, citations[], created_at }`.
- **Frontend:** `groupCitations()` merges citations that point to the same document and page into one chip. `CitationChip` shows "filename · p. 3". Clicking a chip opens **`SourcePanel`** on the right, which shows the snippet and the page number.
- Old chats are reloaded with `GET /api/chats/{id}/messages` (`list_messages()`).

### 11. Summary tab

| | |
|---|---|
| **Frontend** | `frontend/components/SummaryCard.tsx` → `api.getSummary()` and then `api.summarizeDocument()` |
| **Backend** | `backend/app/routers/insights.py` → `get_summary()`, `summarize()` |
| **LLM** | `llm.py` → `format_document()`, `summarize_document()` |

- When the tab opens, it calls **`getSummary()`** (`GET /api/documents/{id}/summary`), which reads a saved summary from the `summaries` table. This makes **no AI call**. If no summary exists yet, the backend returns 404 and the frontend treats that as "no summary yet".
- Clicking the button calls **`summarizeDocument()`** (`POST /api/documents/{id}/summarize`):
  1. `get_ready_document()` checks that the document belongs to the user and has status `ready`. Otherwise it returns 409.
  2. `load_pages()` reads `(page_number, text)` rows from **`document_pages`**. The chunks are **not** used here, because the AI reads the whole document.
  3. `llm.format_document()` wraps each page in `<page number="N">…</page>`, up to 500,000 characters. It also adds a note if the document had to be cut short.
  4. `llm.summarize_document(filename, text)` sends the request with `SUMMARY_SYSTEM_PROMPT`. **OUT** JSON `{ summary, key_points[] }`, which becomes an `LLMSummary`.
  5. The result is saved, or updated if one already exists, in **`summaries`**.
- **OUT** `SummaryOut { document_id, summary, key_points[], created_at }`. The card shows the summary and the list of key points.
- *(The Extract tab works the same way: `insights.py · extract()` → `llm.extract_fields()` → `{ field, value, page }` rows, which the page shows as a table you can download as CSV.)*

---

## Database tables touched, in order

`users` → `documents` → `document_pages` → `chunks` (vectors) → `chats` + `chat_documents` → `messages` → `summaries`
