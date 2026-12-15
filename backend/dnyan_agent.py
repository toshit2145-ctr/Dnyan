import uuid

from fastapi import APIRouter, HTTPException
from mcp import Client
from ollama import AsyncClient
from pydantic import BaseModel

from tools import mcp

router = APIRouter(prefix="/agent")
PENDING = {}  # actions waiting for the user's approval


class Task(BaseModel):
    message: str


async def ask_model(messages, tools=None):
    response = await AsyncClient().chat(
        model="qwen3.5:2b",
        messages=messages,
        tools=tools,
        think=False,
        keep_alive="30m",
        options={"num_ctx": 4096, "num_predict": 300, "temperature": 0},
    )
    return response.message


@router.post("/plan")
async def plan(task: Task):
    async with Client(mcp) as client:
        listed = await client.list_tools()
    tools = [
        {"type": "function", "function": {"name": t.name, "description": t.description, "parameters": t.input_schema}}
        for t in listed.tools
    ]
    reply = await ask_model(
        [
            {"role": "system", "content": "You are Dnyan. Use a tool when it helps answer the task."},
            {"role": "user", "content": task.message},
        ],
        tools,
    )
    if not reply.tool_calls:
        return {"status": "done", "answer": reply.content}

    call = reply.tool_calls[0].function
    action_id = uuid.uuid4().hex[:8]
    PENDING[action_id] = (task.message, call.name, dict(call.arguments))
    return {"status": "needs_approval", "id": action_id, "tool": call.name, "arguments": dict(call.arguments)}


@router.post("/run/{action_id}")
async def run(action_id: str):
    if action_id not in PENDING:
        raise HTTPException(404, "Action not found or already used")
    question, name, arguments = PENDING.pop(action_id)

    async with Client(mcp) as client:
        result = await client.call_tool(name, arguments)
    output = "\n".join(c.text for c in result.content if c.type == "text")
    if result.is_error:
        return {"status": "failed", "tool": name, "answer": output}

    reply = await ask_model(
        [
            {"role": "system", "content": "Answer the task using only the tool result. Be brief."},
            {"role": "user", "content": f"Task: {question}\n\nTool result:\n{output}"},
        ]
    )
    return {"status": "done", "tool": name, "tool_result": output[:500], "answer": reply.content}
