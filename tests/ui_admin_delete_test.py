# Admin silmə və paneldə ay seçimi testi (əvvəlcə: node tests/server.js)
from playwright.sync_api import sync_playwright
B = "http://localhost:8080/?api=/api"
errs = []
def top(p): return p.locator(".modal-back").last
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    p = br.new_page(viewport={"width": 1700, "height": 1000})
    p.on("pageerror", lambda e: errs.append(str(e)))
    p.goto(B); p.wait_for_timeout(1200)
    p.click(".seg-tabs button[data-tab=adm]"); p.fill("input[name=password]", "Admin2026"); p.click("button[type=submit]")
    p.wait_for_selector(".sidebar"); p.goto(B + "#/panel"); p.wait_for_selector(".stat")
    opts = p.locator("select[data-filter='dash.period'] option").all_inner_texts()
    assert len(opts) == 14 and opts[2].startswith("Noyabr"), opts
    p.select_option("select[data-filter='dash.period']", index=2)
    p.wait_for_selector("text=Cəmi:")
    p.screenshot(path="/tmp/shots/26_dash_month.png")
    # namizədləri toplu sil
    p.goto(B + "#/candidates"); p.wait_for_selector(".tbl")
    before = p.locator("td[data-act=candSel]").count()
    p.locator("td[data-act=candSel]").nth(0).click(); p.locator("td[data-act=candSel]").nth(1).click()
    p.wait_for_selector(".move-bar:has-text('Seçilən: 2')")
    p.click("button[data-act=delSelCandidates]"); p.wait_for_selector(".modal.sm")
    p.screenshot(path="/tmp/shots/27_delete_confirm.png")
    top(p).locator("button[type=submit]").click()
    p.wait_for_selector(".toast:has-text('2 namizəd silindi')")
    assert p.locator("td[data-act=candSel]").count() == before - 2
    # vakansiyanı sil
    p.goto(B + "#/vacancies"); p.wait_for_selector(".tbl")
    p.click("tr:has-text('Backend developer')"); p.wait_for_selector(".vac-hero")
    p.click("button[data-act=delVacancy]"); p.wait_for_selector(".modal.sm")
    top(p).locator("button[type=submit]").click()
    p.wait_for_selector(".toast:has-text('Vakansiya silindi')")
    p.wait_for_selector(".tbl")
    assert p.locator("tr:has-text('Backend developer')").count() == 0
    # recruiter-də sil düyməsi yoxdur
    p.click("button[data-act=logout]"); p.wait_for_selector("#loginForm")
    p.click(".seg-tabs button[data-tab=rec]"); p.wait_for_selector("select[name=username] option[value=sebnem]", state="attached")
    p.select_option("select[name=username]", "sebnem"); p.fill("input[name=password]", "Test2026"); p.click("button[type=submit]")
    p.wait_for_selector(".sidebar"); p.goto(B + "#/candidates"); p.wait_for_selector(".tbl")
    assert p.locator("td[data-act=candSel]").count() == 0
    br.close()
print("Səhifə xətaları:", errs or "yoxdur"); print("OK")
