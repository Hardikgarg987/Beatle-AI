"""Run python tests/demo.py with Playwright Chromium and a production build on port 3000."""
import os

from playwright.sync_api import expect, sync_playwright


def check_demo(page):
    calls, errors = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: calls.append(req.url)
            if "/api/" in req.url or req.method == "POST" else None)
    page.goto(os.getenv("BEATLE_TEST_URL", "http://localhost:3000"), wait_until="networkidle")

    def click(name):
        page.get_by_role("button", name=name, exact=True).click(timeout=5000)

    expect(page.locator("h1")).to_contain_text("sky")
    for width in (320, 375, 390, 720, 721, 1024, 1440):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), width
    click("Next example")
    expect(page.locator("h1")).to_contain_text("Python")
    click("Programming")
    page.locator(".option").last.click()
    expect(page.locator("h1")).to_contain_text("Friday")
    click("Next example")
    click("Replay debate")
    click("Pause replay")
    click("Next step")
    expect(page.locator("#agent-note")).to_contain_text("Proposer")
    click("Judge")
    expect(page.locator("#agent-note")).to_contain_text("Review the result")
    click("Close agent details")
    page.locator(".change button").click()
    expect(page.locator(".rubric")).to_have_count(3)
    page.keyboard.press("Escape")
    click("Live")
    expect(page.locator("dialog")).to_contain_text("Live mode is paused")
    click("Explore examples")
    expect(page.locator(".option")).to_have_count(3)
    page.keyboard.press("Escape")
    assert not errors, errors
    assert not calls, calls


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            check_demo(browser.new_page())
            print("Demo checks passed")
        finally:
            browser.close()
