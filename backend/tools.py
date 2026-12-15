import ast
import operator

from mcp.server import MCPServer
from ollama import embed

from rag import cosine, load

mcp = MCPServer("Dnyan Tools")

OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}


def solve(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return node.value
    if isinstance(node, ast.BinOp) and type(node.op) in OPS:
        return OPS[type(node.op)](solve(node.left), solve(node.right))
    raise ValueError("Only numbers and + - * / are allowed")


@mcp.tool()
def calculator(expression: str) -> str:
    """Calculate a math expression such as (12 + 8) * 3."""
    return str(solve(ast.parse(expression, mode="eval").body))


@mcp.tool()
def search_documents(query: str) -> str:
    """Search the uploaded PDFs and return the most relevant passages."""
    data = load()
    if not data:
        return "No documents uploaded"
    q = embed(model="nomic-embed-text", input="search_query: " + query).embeddings[0]
    top = sorted(data, key=lambda c: cosine(q, c["vector"]), reverse=True)[:3]
    return "\n\n".join(f"[page {c['page']}] {c['text']}" for c in top)


@mcp.tool()
def project_status() -> str:
    """List uploaded documents and how many chunks each has."""
    data = load()
    files = {c["file"] for c in data}
    return ", ".join(f"{f}: {sum(c['file'] == f for c in data)} chunks" for f in files) or "No documents"
