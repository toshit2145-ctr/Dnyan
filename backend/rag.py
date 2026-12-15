import json
import math
import re
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile
from ollama import chat, embed
from pydantic import BaseModel
from pypdf import PdfReader

router = APIRouter()
STORE = Path(__file__).parent / "store.json"


class Query(BaseModel):
    message: str


def load():
    return json.loads(STORE.read_text(encoding="utf-8")) if STORE.exists() else []


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.hypot(*a) * math.hypot(*b))


@router.post("/upload")
def upload(file: UploadFile):
    chunks = []
    for page_no, page in enumerate(PdfReader(file.file).pages, 1):
        text = " ".join((page.extract_text() or "").split())
        for i in range(0, len(text), 650):
            chunks.append({"file": file.filename, "page": page_no, "text": text[i:i + 800]})

    if not chunks:
        raise HTTPException(400, "PDF mein text nahi mila (scanned ho sakta hai)")

    inputs = ["search_document: " + c["text"] for c in chunks]
    for c, v in zip(chunks, embed(model="nomic-embed-text", input=inputs).embeddings):
        c["vector"] = list(v)

    others = [c for c in load() if c["file"] != file.filename]
    STORE.write_text(json.dumps(others + chunks), encoding="utf-8")
    return {"file": file.filename, "chunks": len(chunks)}


@router.post("/ask")
def ask_docs(query: Query):
    data = load()
    if not data:
        raise HTTPException(400, "Pehle PDF upload karo")

    q = embed(model="nomic-embed-text", input="search_query: " + query.message).embeddings[0]
    top = sorted(data, key=lambda c: cosine(q, c["vector"]), reverse=True)[:3]
    # PDF ke apne [9], [10] jaise reference numbers hata do
    context = "\n\n".join(
        f"[S{n}] " + re.sub(r"\[\d+\]", "", c["text"]) for n, c in enumerate(top, 1)
    )

    response = chat(
        model="qwen3.5:2b",
        messages=[
            {"role": "system", "content": "Answer the question using only the context, in under 100 words. Cite only [S1], [S2] or [S3]. Only if the context has no answer at all, reply exactly: Notes mein nahi mila"},
            {"role": "user", "content": f"Context:\n{context}\n\nQuestion: {query.message}"},
        ],
        think=False,
        keep_alive="30m",
        options={"num_ctx": 2048, "num_predict": 300, "temperature": 0},
    )

    answer = response.message.content
    if "nahi mila" in answer and "[S" not in answer:
        return {"answer": "Notes mein nahi mila", "sources": []}

    return {
        "answer": answer,
        "sources": [{"id": f"S{n}", "file": c["file"], "page": c["page"]} for n, c in enumerate(top, 1)],
    }