"""
Robust JSON parser for LLM outputs.

LLMs frequently return JSON that is technically invalid due to:
  - Markdown fences (```json ... ```)
  - Explanatory preamble/postamble text before/after the JSON
  - Invalid backslash escapes inside string values (e.g. \n literal, \C:\\path)
  - Trailing commas, extra whitespace

This module provides `extract_json(raw_text)` which tries multiple strategies
in order of strictness before giving up.
"""

import re
import json


def _strip_fences(text: str) -> str:
    """Remove ```json / ``` or ``` / ``` code fences."""
    # Handle ```json ... ``` or ``` ... ```
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        # Drop first line (``` or ```json) and last line (```)
        end = -1 if lines[-1].strip() == "```" else len(lines)
        text = "\n".join(lines[1:end]).strip()
    return text


def _extract_first_json_block(text: str) -> str:
    """Extract the first {...} block from arbitrary text surrounding it."""
    start = text.find("{")
    if start == -1:
        return text
    # Walk forward tracking brace depth to find matching close
    depth = 0
    in_string = False
    escaped = False
    for i, ch in enumerate(text[start:], start=start):
        if escaped:
            escaped = False
            continue
        if ch == "\\" and in_string:
            escaped = True
            continue
        if ch == '"':
            in_string = not in_string
            continue
        if not in_string:
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    return text[start:i+1]
    return text[start:]


def _fix_escape_sequences(text: str) -> str:
    r"""
    Fix invalid JSON escape sequences inside the raw text.
    The JSON spec only allows: \" \\ \/ \b \f \n \r \t \uXXXX
    Anything else like \C or \p is invalid. We escape those lone backslashes.
    """
    # Only process the content inside string values by replacing lone backslashes
    # that are NOT followed by a valid escape char.
    valid_escapes = set(r'"\\/bfnrtu')
    result = []
    i = 0
    in_string = False
    while i < len(text):
        ch = text[i]
        if ch == '"' and (i == 0 or text[i-1] != '\\'):
            in_string = not in_string
            result.append(ch)
            i += 1
        elif ch == '\\' and in_string:
            next_ch = text[i+1] if i+1 < len(text) else ''
            if next_ch in valid_escapes:
                result.append(ch)
                result.append(next_ch)
                i += 2
            else:
                # Invalid escape — double the backslash to make it a literal
                result.append('\\\\')
                i += 1
        else:
            result.append(ch)
            i += 1
    return ''.join(result)


def _auto_close_truncated_json(text: str) -> str:
    """A best-effort repair for truncated JSON by balancing quotes and structural brackets."""
    text = text.strip()
    if not text: return "{}"

    # 1. Close unclosed strings
    in_string = False
    escaped = False
    for char in text:
        if escaped:
            escaped = False
        elif char == '\\':
            escaped = True
        elif char == '"':
            in_string = not in_string

    if in_string:
        # Before closing, if it ends in a trailing backslash, remove it to avoid escaping the new quote
        if text.endswith('\\') and not text.endswith('\\\\'):
            text = text[:-1]
        text += '"'

    # 2. Balance brackets
    stack = []
    in_string = False
    escaped = False
    for char in text:
        if escaped:
            escaped = False
            continue
        if char == '\\':
            escaped = True
            continue
        if char == '"':
            in_string = not in_string
            continue
            
        if not in_string:
            if char in "{[":
                stack.append(char)
            elif char in "}]":
                if stack:
                    # simplistic validation: assumes well-formed before truncation
                    last = stack[-1]
                    if (char == "}" and last == "{") or (char == "]" and last == "["):
                        stack.pop()
                    else:
                        stack.pop() # pop anyway on mismatch
                        
    # Fast path if already balanced
    if not stack:
        return text
        
    # Before closing, clean trailing commas or spaces
    text = text.rstrip(" \n\r\t,")

    while stack:
        opener = stack.pop()
        if opener == "{":
            text += "}"
        elif opener == "[":
            text += "]"
            
    return text


def extract_json(raw_text: str) -> dict:
    """
    Attempt to parse JSON from LLM output using progressive fallback strategies.

    Strategy 1: Direct parse (for compliant models).
    Strategy 2: Strip markdown fences, then parse.
    Strategy 3: Extract first {...} block, then parse.
    Strategy 4: Fix invalid escape sequences, then parse.
    Strategy 5: Extract + fix escapes, then parse.

    Raises json.JSONDecodeError with the full raw_text in the message if all fail.
    """
    # Normalise whitespace / BOM
    text = raw_text.strip().lstrip('\ufeff')

    strategies = [
        lambda t: t,                                           # 1. as-is
        lambda t: _strip_fences(t),                           # 2. strip fences
        lambda t: _extract_first_json_block(t),               # 3. first { }
        lambda t: _fix_escape_sequences(t),                   # 4. fix escapes
        lambda t: _fix_escape_sequences(_strip_fences(t)),    # 5. fence + fix
        lambda t: _fix_escape_sequences(_extract_first_json_block(_strip_fences(t))), # 6. extract + fix
        lambda t: _auto_close_truncated_json(_extract_first_json_block(_strip_fences(t))), # 7. truncate repair
        lambda t: _fix_escape_sequences(_auto_close_truncated_json(_extract_first_json_block(_strip_fences(t)))), # 8. truncate + fix
    ]

    last_exc = None
    for strategy in strategies:
        try:
            candidate = strategy(text)
            data = json.loads(candidate)
            return data
        except (json.JSONDecodeError, ValueError) as e:
            last_exc = e
            continue

    # All strategies failed — raise with context
    preview = raw_text[:300]
    error_msg = f"extract_json failed all strategies. Raw preview: {preview!r}. Last underlying error: {last_exc}"
    raise ValueError(error_msg) from last_exc
