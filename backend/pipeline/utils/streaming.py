"""
SSE event builder utility.
Formats events for Server-Sent Events streaming to the frontend.
"""

import json
from typing import Any


def build_sse_event(event_type: str, data: Any) -> dict:
    """
    Build an SSE-compatible event dict.

    Args:
        event_type: Event name (e.g. 'stage', 'done', 'error', 'round')
        data: Payload — will be JSON-serialized if not already a string.

    Returns:
        Dict with 'event' and 'data' keys for sse-starlette.
    """
    if isinstance(data, str):
        payload = data
    else:
        payload = json.dumps(data)

    return {
        "event": event_type,
        "data": payload,
    }


def build_stage_event(stage_name: str, round_num: int = 0) -> dict:
    """Convenience: build a stage-update event."""
    return build_sse_event("stage", {
        "stage": stage_name,
        "round": round_num,
    })


def build_done_event(state_dict: dict) -> dict:
    """Convenience: build the final 'done' event."""
    return build_sse_event("done", state_dict)


def build_error_event(message: str) -> dict:
    """Convenience: build an error event."""
    return build_sse_event("error", {"message": message})
