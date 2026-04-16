import json
from pipeline.utils.json_parser import extract_json

test_str = r"""{"issues":["The answer does not provide a bullet list of task categories as required by the rubric; it uses a table instead.","The claimed conversion of 4096 tokens to \"≈ 3000–3500 words\" is mathematically incorrect – 4096 tokens is roughly 2000–2400 English words, not 3000–3500.","The claimed con"""

# append basic truncation fix to simulate a truncated json
# test_str += "\"]} "

try:
    extract_json(test_str)
except Exception as e:
    print("FAILED:", repr(e))
    # the underlying error?
    print("CAUSE:", repr(e.__cause__))
