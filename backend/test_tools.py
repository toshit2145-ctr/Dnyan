import asyncio

from mcp import Client

from tools import mcp


async def main():
    async with Client(mcp) as client:
        tools = await client.list_tools()
        print("Tools:", [t.name for t in tools.tools])
        for name, args in [("calculator", {"expression": "(12+8)*3"}), ("project_status", {})]:
            result = await client.call_tool(name, args)
            print(name, "->", result.structured_content)


asyncio.run(main())
