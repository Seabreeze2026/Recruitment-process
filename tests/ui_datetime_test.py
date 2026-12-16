# Tarix (gün.ay.il), 24 saat və müsahibədə mənbə/ə-h gözləntisi testi (əvvəlcə: node tests/server.js)
from playwright.sync_api import sync_playwright
B = "http://localhost:8080/?api=/api"
errs = []
def top(p): return p.locator(".modal-back").last
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--lang=en-US"])
    p = br.new_page(viewport={"width": 1500, "height": 1000}, locale="en-US")
    p.on("pageerror", lambda e: errs.append(str(e)))
    p.goto(B); p.wait_for_timeout(1200)
    p.click(".seg-tabs button[data-tab=rec]"); p.wait_for_selector("select[name=username] option[value=sebnem]", state="attached")
    p.select_option("select[name=username]", "sebnem"); p.fill("input[name=password]", "Test2026"); p.click("button[type=submit]")
    p.wait_for_selector(".sidebar"); p.goto(B + "#/interviews"); p.wait_for_selector(".tbl")
    assert p.locator("th:has-text('Mənbə')").count() >= 1
    p.click("button[data-act=newInterview]"); p.wait_for_selector(".modal.lg")
    f = top(p)
    assert f.locator("input[type=date]").count() == 0 and f.locator("input[type=time]").count() == 0
    # namizəd seç → mənbə və ə/h avtomatik dolsun
    f.locator("#vacSel").select_option(label="Call-operatoru — NARDARAN INVEST MMC")
    assert all("—" in o and "Call" not in o for o in f.locator("#appSel option").all_inner_texts()[1:]), "yalnız bu vakansiyanın namizədləri"
    f.locator("#appSel").select_option(index=1)
    print("Mənbə:", f.locator("#cSrc").input_value(), "| Ə/H:", f.locator("#cSal").input_value())
    # tarix: rəqəmlə yaz → avtomatik nöqtə
    d = f.locator("input[data-for=date]")
    d.fill(""); d.type("2512202"); d.type("6")
    assert d.input_value() == "25.12.2026", d.input_value()
    assert f.locator("input[name=date]").input_value() == "2026-12-25"
    # təqvim
    f.locator(".dp-btn").first.click(); p.wait_for_selector(".dp-pop")
    p.screenshot(path="/tmp/shots/30_calendar.png")
    p.locator(".dp-pop button[data-d='2026-12-24']").click()
    assert f.locator("input[name=date]").input_value() == "2026-12-24" and d.input_value() == "24.12.2026"
    # saat 24 format
    st = f.locator("input[name=startTime]"); st.fill("1430"); st.blur()
    assert st.input_value() == "14:30", st.input_value()
    f.locator("#cSrc").select_option("LinkedIn"); f.locator("#cSal").fill("1500")
    p.screenshot(path="/tmp/shots/31_interview_form.png")
    f.locator("button[type=submit]").click()
    p.wait_for_selector(".toast:has-text('Müsahibə yaradıldı')")
    p.wait_for_timeout(500)
    row = p.locator("tr:has-text('24.12.2026')").first
    txt = row.inner_text(); print("Sətir:", txt.replace("\n", " | "))
    assert "14:30" in txt and "LinkedIn" in txt and "PM" not in txt
    p.screenshot(path="/tmp/shots/32_interviews_list.png")
    # vakansiya formasında da tarix gün.ay.il
    p.goto(B + "#/vacancies"); p.wait_for_selector(".tbl")
    p.click("button[data-act=newVacancy]"); p.wait_for_selector(".modal")
    v = top(p).locator("input[data-for=openedAt]").input_value()
    assert len(v) == 10 and v[2] == "." and v[5] == ".", v
    p.screenshot(path="/tmp/shots/33_vacancy_form.png")
    print("Səhifə xətaları:", errs or "yoxdur")
    assert not errs
    print("OK")
    br.close()
