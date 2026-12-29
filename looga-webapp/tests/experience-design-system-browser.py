"""Local Playwright smoke checks. Requires installed Chromium; no downloads."""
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
proc = subprocess.Popen(["node", str(tests/"experience-design-system-server.cjs")], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
results = []
try:
    match = re.fullmatch(r"PORT=(\d+)", proc.stdout.readline().strip())
    if not match:
        raise RuntimeError("Loopback harness failed to start")
    origin = "http://127.0.0.1:"+match.group(1)
    allowed = {origin+x for x in ("/experience-preview/design-system","/experience/fonts/archivo-variable.woff2","/experience/fonts/inter-variable.woff2")}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=browser_bin,headless=True,args=["--disable-background-networking","--no-first-run","--disable-component-update"])
        try:
            for width in (320,390,768,1024,1440):
                context = browser.new_context(viewport={"width":width,"height":900}, reduced_motion="reduce", service_workers="block")
                requests, external, errors = [], [], []
                def guard(route):
                    requests.append(route.request.url)
                    if route.request.url not in allowed:
                        external.append(route.request.url)
                        route.abort()
                    else:
                        route.continue_()
                context.route("**/*",guard)
                page = context.new_page()
                page.on("pageerror",lambda err:errors.append(str(err)))
                response = page.goto(origin+"/experience-preview/design-system",wait_until="load")
                assert response and response.status==200
                font_results = page.evaluate("""async () => {
                    await document.fonts.ready;
                    const fonts = await Promise.all([document.fonts.load('750 30px "Looga Experience Archivo"'), document.fonts.load('400 16px "Looga Experience Inter"')]);
                    return { loaded: fonts.map(list => list.length > 0 && list.every(f=>f.status==='loaded')),
                        heading: getComputedStyle(document.querySelector('h1')).fontFamily,
                        body: getComputedStyle(document.body).fontFamily };
                }""")
                assert font_results["loaded"]==[True,True],font_results
                assert "Archivo" in font_results["heading"] and "Inter" in font_results["body"]
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.keyboard.press("Tab")
                assert page.evaluate("document.activeElement.matches('a:focus-visible')")
                assert page.evaluate("getComputedStyle(document.activeElement).outlineStyle !== 'none'")
                button = page.get_by_role("button",name="Action principale",exact=True)
                assert button.bounding_box()["height"]>=48
                button.click()
                assert page.get_by_text("Aucune demande n’a été envoyée.").is_visible()
                page.get_by_role("button",name="Fermer",exact=True).click()
                assert not page.locator("#demo-popover").is_visible()
                chip=page.get_by_role("checkbox",name="Ce soir",exact=True)
                assert chip.is_checked()
                chip.uncheck()
                assert not chip.is_checked()
                search=page.get_by_role("searchbox",name="Rechercher")
                search.fill("Concert")
                assert search.input_value()=="Concert"
                assert page.get_by_label("Ville").input_value()=="Abidjan"
                page.get_by_label("Ville").select_option("Assinie")
                assert page.get_by_label("Ville").input_value()=="Assinie"
                assert page.get_by_label("Champ désactivé").is_disabled()
                page.get_by_text("Informations complémentaires",exact=True).click()
                assert page.get_by_text("Le contenu peut être ouvert au clavier ou au toucher.").is_visible()
                assert page.evaluate("localStorage.length===0 && sessionStorage.length===0")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                assert not external,external
                assert not errors,errors
                assert allowed.issubset(requests),requests
                if evidence and width in (390,1440):
                    page.screenshot(path=str(evidence/f"design-system-{width}.png"),full_page=True)
                page.evaluate("document.documentElement.style.fontSize='200%'")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                results.append({"width":width,"font_faces":font_results["loaded"],"keyboard":True,"controls":True,"overflow":False,"text_zoom":True,"external_requests":len(external)})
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
    (evidence/"design-system-browser-results.json").write_text(json.dumps(results,indent=2)+"\n")
