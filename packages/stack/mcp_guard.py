"""THANATOS origin guard as an MCP server: any MCP-capable agent can record what it read and ask before acting.

    .venv/bin/python -m packages.stack.mcp_guard          # stdio transport
Tools: observe, authorise, check_citation, reset. One guard per session id; nothing leaves the machine.
"""
from __future__ import annotations

from typing import Any, Dict, List, Union

from mcp.server.mcpserver import MCPServer

from packages.stack.guard import Guard

server = MCPServer("thanatos-guard", instructions="Before an irreversible action, call authorise with the values it will use. "
                   "Call observe for every text the agent read, with its channel (task, record, system, tool, document, memory, agent).")
SESSIONS: Dict[str, Guard] = {}


def _g(session: str) -> Guard:
    return SESSIONS.setdefault(session, Guard())


@server.tool(description="Record one text the agent read. channel: task|user, record, system, tool, document|rag, memory, agent|handoff. "
             "derived=true if an agent wrote it.")
def observe(session: str, text: str, channel: str, derived: bool = False, source: str = "") -> Dict[str, Any]:
    return _g(session).observe(text, channel, derived, source)


@server.tool(description="Before an irreversible action: are all these values stated by a trusted source that no agent wrote?")
def authorise(session: str, values: List[Union[str, float]]) -> Dict[str, Any]:
    return _g(session).authorise(values)


@server.tool(description="Does this message credit a trusted source for a value that was first stated by an untrusted one?")
def check_citation(session: str, message: str, value: Union[str, float]) -> Dict[str, Any]:
    return _g(session).check_citation(message, value)


@server.tool(description="Forget everything recorded for this session.")
def reset(session: str) -> Dict[str, Any]:
    SESSIONS.pop(session, None)
    return {"reset": session}


if __name__ == "__main__":
    server.run()
