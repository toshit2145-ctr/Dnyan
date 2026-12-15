from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from ollama import chat

from rag import router

app = FastAPI(title="Dnyan API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)


@app.get("/", include_in_schema=False)
def home():
    return RedirectResponse("/docs")


class Question(BaseModel):
    message: str


@app.post("/chat")
def ask(question: Question):
    response = chat(
        model="qwen3.5:2b",
        messages=[
            {"role": "system", "content": "You are Dnyan, an engineering assistant. Answer simply, under 120 words."},
            {"role": "user", "content": question.message},
        ],
        think=False,
        keep_alive="30m",
        options={"num_ctx": 2048, "num_predict": 300},
    )
    return {"answer": response.message.content}
from dnyan_agent import router as agent_router
app.include_router(agent_router)
