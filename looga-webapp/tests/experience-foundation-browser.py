"""Chromium smoke test for the pure sandbox renderer (not a Next build).
Requires Python Playwright and Chromium already installed. No downloads."""
from pathlib import Path
import json
import os
import re
import shutil
import subprocess
import sys
from playwright.sync_api import sync_playwright

tests = Path(__file__).resolve().parent
browser_bin = os.environ.get("CHROMIUM_PATH") or shutil.which("chromium")
if not browser_bin:
    raise RuntimeError("Chromium must be installed already")
evidence = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
if evidence:
    evidence.mkdir(parents=True, exist_ok=True)
proc = subprocess.Popen(["node",str(tests/"experience-foundation-server.cjs")], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
results = []
try:
    line = proc.stdout.readline().strip()
    match = re.fullmatch(r"PORT=(\d+)",line)
    if not match:
        raise RuntimeError("Loopback server failed to start")
    origin = "http://127.0.0.1:"+match.group(1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=browser_bin,headless=True,args=["--disable-background-networking","--no-first-run","--disable-component-update"])
        try:
            for width in (320,390,768,1024,1440):
                context=browser.new_context(viewport={"width":width,"height":900},reduced_motion="reduce",service_workers="block")
                requests=[]
                external=[]
                errors=[]
                def guard(route):
                    address=route.request.url
                    requests.append(address)
                    if not address.startswith(origin+"/"):
                        external.append(address)
                        route.abort()
                    else:
                        route.continue_()
                context.route("**/*",guard)
                page=context.new_page()
                page.on("pageerror",lambda e:errors.append(str(e)))
                response=page.goto(origin+"/experience-preview",wait_until="load")
                assert response and response.status==200
                assert "connect-src 'none'" in response.headers.get("content-security-policy","")
                assert page.get_by_role("heading",name="Fondations de Looga Experience").count()==1
                assert page.get_by_text("Concert de démonstration",exact=True).count()==1
                assert page.get_by_text("Indisponible",exact=True).count()==1
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.keyboard.press("Tab")
                assert page.evaluate("document.activeElement.tagName")=="SUMMARY"
                page.keyboard.press("Enter")
                assert page.locator("details").first.get_attribute("open") is not None
                assert page.get_by_text("Les événements sont en cours de chargement.",exact=True).is_visible()
                page.keyboard.press("Enter")
                assert page.locator("details").first.get_attribute("open") is None
                page.locator("summary").nth(2).click()
                assert page.get_by_text("Impossible de charger les événements.",exact=False).is_visible()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                assert page.evaluate("localStorage.length === 0 && sessionStorage.length === 0")
                assert not external, external
                assert not errors, errors
                assert all(x==origin+"/experience-preview" for x in requests), requests
                if evidence and width in (390,1440):
                    page.screenshot(path=str(evidence/f"preview-{width}.png"),full_page=True)
                results.append({"width":width,"status":"pass","requests":len(requests),"external":len(external),"pageErrors":len(errors),"overflow":False,"keyboard":True})
                context.close()
        finally:
            browser.close()
finally:
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()
print(json.dumps(results,indent=2))
if evidence:
    (evidence/"browser-results.json").write_text(json.dumps(results,indent=2)+"\n")
