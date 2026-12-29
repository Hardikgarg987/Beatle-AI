"""Read-only smoke checks. Do not submit prompts or call provider APIs."""
from html.parser import HTMLParser
from time import sleep
from urllib.request import urlopen

ORIGIN = "https://beatle.vercel.app"


class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = {}

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        path = values.get("src" if tag == "script" else "href") or ""
        if path.startswith("/_next/static/"):
            if tag == "script":
                self.paths["javascript"] = path
            if values.get("rel") == "stylesheet":
                self.paths["css"] = path


def check():
    with urlopen(ORIGIN, timeout=15) as response:
        if response.status != 200 or response.url.rstrip("/") != ORIGIN:
            raise ValueError("Unexpected demo URL or status")
        html = response.read().decode()
        for name, expected in (("X-Content-Type-Options", "nosniff"),
                               ("X-Frame-Options", "DENY"),
                               ("Referrer-Policy", "no-referrer")):
            if response.headers.get(name) != expected:
                raise ValueError("Missing or incorrect header " + name)
    for label in ("Replay debate", "Direct answer", "Refined answer", "Inside the debate"):
        if label not in html:
            raise ValueError("Missing demo content: " + label)
    assets = Assets()
    assets.feed(html)
    for kind in ("css", "javascript"):
        with urlopen(ORIGIN + assets.paths[kind], timeout=15) as asset:
            if kind not in asset.headers.get_content_type() or not asset.read(1):
                raise ValueError("Bad asset: " + kind)
    print("Beatle demo, headers, CSS and JavaScript are present.")


if __name__ == "__main__":
    for attempt in range(3):
        try:
            check()
            break
        except (OSError, ValueError, KeyError) as exc:
            if attempt == 2:
                raise
            print("Retrying check:", type(exc).__name__)
            sleep(8)
