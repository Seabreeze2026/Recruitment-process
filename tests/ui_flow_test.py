# Sadə xətt: müsahibə → Final → Təklif → İşə qəbul; "Digər" mətni; müsahibə filtrləri; lövhə düymələri
from playwright.sync_api import sync_playwright
B = "http://localhost:8080/?api=/api"
errs = []
def top(p): return p.locator(".modal-back").last
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    p = br.new_page(viewport={"width": 1500, "height": 1000})
    p.on("pageerror", lambda e: errs.append(str(e)))
    p.goto(B); p.wait_for_timeout(1200)
    p.click(".seg-tabs button[data-tab=rec]"); p.wait_for_selector("select[name=username] option[value=sebnem]", state="attached")
    p.select_option("select[name=username]", "sebnem"); p.fill("input[name=password]", "Test2026"); p.click("button[type=submit]")
    p.wait_for_selector(".sidebar")
    # 1. müsahibə filtrləri
    p.goto(B + "#/interviews"); p.wait_for_selector(".tbl")
    total = p.locator(".tbl tbody tr").count()
    p.select_option("select[data-filter='int.vac']", label="Backend developer — SeaBreeze Construction MMC"); p.wait_for_timeout(300)
    n = p.locator(".tbl tbody tr").count(); print("Filtr: hamısı", total, "→ Backend developer", n); assert n == 2 and total > n
    p.screenshot(path="/tmp/shots/50_interview_filters.png")
    # 2. Quliyev Tural müsahibəsi: iştirak etdi, bəyənildi → qərar avtomatik "Final"
    p.click("tr:has-text('Quliyev Tural')"); p.wait_for_selector(".modal.lg")
    f = top(p)
    f.locator("select[name=attendance]").select_option("İştirak edib")
    f.locator("input[name=endTime]").fill("16:40")
    f.locator("select[name=result]").select_option("Bəyənildi")
    assert f.locator("select[name=nextStep]").input_value() == "final"
    f.locator("select[name=result]").select_option("Bəyənilmədi")
    assert f.locator("select[name=nextStep]").input_value() == "reject"
    assert f.locator("select[name=rejectReason]").input_value() == "Müsahibədən keçmədi"
    f.locator("select[name=result]").select_option("Bəyənildi")
    p.screenshot(path="/tmp/shots/51_interview_decision.png")
    f.locator("button[type=submit]").click()
    p.wait_for_selector(".toast:has-text('mərhələ → Final')")
    p.wait_for_timeout(500)
    for b in p.locator(".modal-back").all(): b.locator("[data-close]").first.click() if b.locator("[data-close]").count() else None
    p.wait_for_timeout(300)
    # 3. Final toplu qərar: seçildi (təklif tarixi + ə/h)
    p.goto(B + "#/vacancies"); p.wait_for_selector(".tbl")
    p.click("tr:has-text('Backend developer')"); p.wait_for_selector(".vac-hero")
    p.click("button[data-act=stageReview]"); p.wait_for_selector(".modal.xl")
    f = top(p); f.locator("button[data-rstage='Final']").click(); p.wait_for_timeout(300); f = top(p)
    row = f.locator("tr:has-text('Quliyev Tural')")
    row.locator("input[value=pass]").check()
    assert row.locator("[data-x=offerSalary]").input_value() == "3000"
    p.screenshot(path="/tmp/shots/52_final_review.png")
    f.locator("button[type=submit]").click()
    p.wait_for_selector(".toast:has-text('\"Təklif\" mərhələsinə keçdi')"); p.wait_for_timeout(400)
    # 4. Təklif: qəbul etdi → işə başlama tarixi
    p.click("button[data-act=stageReview]"); p.wait_for_selector(".modal.xl")
    f = top(p); f.locator("button[data-rstage='Təklif']").click(); p.wait_for_timeout(300); f = top(p)
    row = f.locator("tr:has-text('Quliyev Tural')")
    row.locator("input[value=pass]").check()
    f.locator("button[type=submit]").click()
    p.wait_for_selector(".err-slot:has-text('işə başlama tarixini')")
    row.locator("input[data-kfor=hireDate], .dp-wrap input.date-dmy").first.fill("05.01.2027")
    p.screenshot(path="/tmp/shots/53_offer_review.png")
    f.locator("button[type=submit]").click()
    p.wait_for_selector(".modal h2:has-text('Vakansiya dolduruldu')")
    top(p).locator("[data-close]").first.click(); p.wait_for_timeout(300)
    assert p.locator("td:has-text('Quliyev Tural')").count() >= 1
    # 5. Lövhə: ✗ → imtina, "Digər" ilə öz mətnini yazmaq
    p.goto(B + "#/board"); p.wait_for_selector(".board")
    p.select_option("select[data-filter='board.vac']", label="Backend developer — SeaBreeze Construction MMC"); p.wait_for_timeout(300)
    p.locator(".kcard:has-text('Babayev Kamran') [data-act=kReject]").click()
    p.wait_for_selector(".modal h2:has-text('İmtina')")
    f = top(p)
    f.locator("select[name=rejectReason]:not([disabled])").select_option("Digər")
    f.locator("input.other-txt:visible").fill("Rus dili tələb olunur")
    p.screenshot(path="/tmp/shots/54_reject_other.png")
    f.locator("button[type=submit]").click()
    p.wait_for_selector(".col[data-stage='İmtina'] .kcard:has-text('Babayev Kamran')")
    assert "Digər: Rus dili tələb olunur" in p.locator(".col[data-stage='İmtina'] .kcard:has-text('Babayev Kamran')").inner_text()
    # ✓ Müraciət → İlkin söhbət
    p.locator(".kcard:has-text('Hüseynov Fuad') [data-act=kNext]").click()
    p.wait_for_selector(".modal h2:has-text('Növbəti mərhələ')"); top(p).locator("button[type=submit]").click()
    p.wait_for_selector(".col[data-stage='İlkin söhbət'] .kcard:has-text('Hüseynov Fuad')")
    p.screenshot(path="/tmp/shots/55_board.png")
    print("Səhifə xətaları:", errs or "yoxdur"); assert not errs
    print("OK"); br.close()
