# Brauzer testi: python3 tests/ui_test.py  (əvvəlcə: node tests/server.js)
import os
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8080/?api=/api"
OUT = "/tmp/shots"
os.makedirs(OUT, exist_ok=True)
errors = []


def shot(page, name):
    page.wait_for_timeout(250)
    page.screenshot(path=f"{OUT}/{name}.png", full_page=True)


def top(page):
    return page.locator(".modal-back").last


def login_rec(page, user, pw="Test2026"):
    page.goto(BASE)
    page.wait_for_selector(f"select[name=username] option[value='{user}']", state="attached")
    page.wait_for_timeout(300)
    page.select_option("select[name=username]", user)
    page.fill("input[name=password]", pw)
    page.click("button[type=submit]")
    page.wait_for_selector(".sidebar")


def confirm(page):
    page.wait_for_selector(".modal.sm")
    top(page).locator("button[type=submit]").click()
    page.wait_for_selector(".modal.sm", state="detached")


def run(page, br):
    # səhv parol
    page.goto(BASE)
    page.wait_for_selector("select[name=username] option[value=sebnem]", state="attached")
    page.wait_for_timeout(300)
    page.select_option("select[name=username]", "sebnem")
    page.fill("input[name=password]", "yanlis")
    page.click("button[type=submit]")
    page.wait_for_selector(".err-box")
    shot(page, "00_login_error")

    login_rec(page, "sebnem")
    page.goto(BASE + "#/panel"); page.wait_for_selector(".stat")
    shot(page, "01_panel")

    # bildirişlər
    page.click(".icon-btn")
    page.wait_for_selector(".notif")
    shot(page, "02_notifications")
    page.click("h1")
    page.wait_for_selector(".notif", state="detached")

    # vakansiya: köməkçi ilə
    page.locator("button[data-act=newVacancy]").first.click()
    f = top(page)
    f.locator("input[name=title]").fill("Satış meneceri")
    f.locator("select[name=company]").select_option("CROCUS FITNESS MMC")
    f.locator("select[name=department]").select_option("Satış")
    f.locator("input[name=hiringManager]").fill("Fərid Əliyev")
    f.locator("label.chip:has-text('Nəsibə')").click()
    f.locator("input[name=salaryMin]").fill("1200"); f.locator("input[name=salaryMax]").fill("1500")
    shot(page, "03_vacancy_form")
    f.locator("button[type=submit]").click()
    page.wait_for_selector(".vac-hero h2:has-text('Satış meneceri')")
    assert page.locator(".badge:has-text('Köməkçi recruiter')").count() == 1
    shot(page, "04_vacancy_detail")

    # yeni namizəd — vakansiya əvvəlcədən seçilib
    page.click("button[data-act=addToVacancy]")
    top(page).locator("[data-act=newCandForVac]").click()
    f = top(page)
    assert f.locator("select[name=vacancyId]").input_value().startswith("V-")
    f.locator("input[name=fullName]").fill("Nəbiyev Kamran")
    f.locator("input[name=phone]").fill("050 111 22 33")
    page.wait_for_selector(".modal .hint-box")
    shot(page, "05_candidate_duplicate")
    f.locator("input[name=phone]").fill("0509990011")
    f.locator("select[name=source]").select_option("Tövsiyə")
    f.locator("button[type=submit]").click()
    page.wait_for_selector("td:has-text('Nəbiyev Kamran')")

    # lövhə: mərhələ atlamaq olmur, növbəti mərhələ təsdiq istəyir
    page.click("a[data-act=boardFor]")
    page.wait_for_selector(".board")
    page.drag_and_drop(".kcard:has-text('Nəbiyev Kamran')", ".col[data-stage='Müsahibə']")
    page.wait_for_selector(".toast.bad:has-text('ardıcıl')")
    page.drag_and_drop(".kcard:has-text('Nəbiyev Kamran')", ".col[data-stage='İlkin söhbət']")
    page.wait_for_selector(".modal h2:has-text('Növbəti mərhələ')")
    shot(page, "06_confirm_next")
    confirm(page)
    page.wait_for_selector(".col[data-stage='İlkin söhbət'] .kcard:has-text('Nəbiyev Kamran')")
    shot(page, "07_board")

    # namizəd pəncərəsi: növbəti, geri qaytar
    page.click(".kcard:has-text('Nəbiyev Kamran')")
    page.wait_for_selector(".stepper")
    top(page).locator("[data-act=stageTo]:has-text('Növbəti mərhələ')").click()
    confirm(page)
    page.wait_for_selector(".stepper .st.cur:has-text('Tapşırıq')")
    top(page).locator("[data-act=stageBack]").click()
    page.wait_for_selector(".modal h2:has-text('Geri qaytarmaq')")
    confirm(page)
    page.wait_for_selector(".timeline .badge:has-text('geri qaytarıldı')")
    top(page).locator("[data-act=stageTo]:has-text('Növbəti mərhələ')").click()
    confirm(page)
    page.wait_for_selector(".stepper .st.cur:has-text('Tapşırıq')")
    shot(page, "08_application")

    # müsahibə (aparan: Nəsibə — köməkçi)
    top(page).locator("[data-act=newInterviewFor]").click()
    page.wait_for_selector(".modal h2:has-text('Yeni müsahibə')")
    f = top(page)
    assert f.locator("#condSel option").count() == 2
    f.locator("#condSel").select_option(label="Məmmədova Nəsibə Elxan qızı")
    f.locator("input[name=startTime]").fill("09:00")
    f.locator("select[name=attendance]").select_option("İştirak edib")
    f.locator("input[name=endTime]").fill("09:40")
    f.locator("select[name=result]").select_option("Bəyənildi")
    shot(page, "09_interview_form")
    f.locator("button[type=submit]").click()
    page.wait_for_selector(".modal h2:has-text('Müsahibə — Nəbiyev Kamran')")
    top(page).locator("[data-act=myScorecard]").click()
    page.wait_for_selector(".modal h2:has-text('Qiymətləndirmə kartı')")
    card = top(page)
    for i in range(5):
        card.locator(f"label:has(input[name=c{i}][value='4'])").click()
    card.locator("select[name=recommendation]").select_option("Tövsiyə edirəm")
    card.locator("button[type=submit]").click()
    page.wait_for_selector(".modal td:has-text('Təhvil verildi')")
    assert "NaN" not in top(page).inner_text()
    top(page).locator("[data-act=scLink]").click()
    page.wait_for_selector(".modal h2:has-text('Rəhbər üçün')")
    top(page).locator("button[type=submit]").click()
    page.wait_for_selector(".modal h2:has-text('Qiymətləndirmə linki')")
    link = page.locator("#linkInp").input_value()
    page.evaluate("document.querySelectorAll('.modal-back').forEach(m=>m.remove())")

    # rəhbər linki (girişsiz, mobil)
    ctx2 = br.new_context(viewport={"width": 420, "height": 900})
    p2 = ctx2.new_page()
    p2.on("pageerror", lambda e: errors.append("EVAL: " + str(e)))
    p2.goto(link)
    p2.wait_for_selector("h1:has-text('Namizədin qiymətləndirilməsi')")
    for i in range(5):
        p2.click(f"label:has(input[name=c{i}][value='{3 + i % 3}'])")
    p2.select_option("select[name=recommendation]", "Tövsiyə edirəm")
    p2.screenshot(path=f"{OUT}/10_evaluate_mobile.png", full_page=True)
    p2.click("button[type=submit]")
    p2.wait_for_selector("h2:has-text('Təşəkkür')")

    # imtina pəncərəsi (radio siyahı)
    page.reload(); page.wait_for_selector(".board")
    page.select_option("select[data-filter='board.vac']", label="Satış meneceri — CROCUS FITNESS MMC"); page.wait_for_selector(".kcard:has-text('Nəbiyev Kamran')")
    page.drag_and_drop(".kcard:has-text('Nəbiyev Kamran')", ".col[data-stage='İmtina']")
    page.wait_for_selector(".modal .radio-list")
    top(page).locator("label:has-text('namizəd özü')").click()
    shot(page, "11_reject")
    page.evaluate("document.querySelectorAll('.modal-back').forEach(m=>m.remove())")

    # vakansiyasız müsahibə
    page.click("a[data-route=interviews]"); page.wait_for_selector("h1:has-text('Müsahibələr')")
    page.click("button[data-act=newInterview]")
    page.wait_for_selector("#modeSeg")
    top(page).locator("#modeSeg button[data-mode=gen]").click()
    f = top(page)
    f.locator("input[name=candPick]").fill("Quliyev Tural · N-0006")
    f.locator("input[name=startTime]").fill("16:30")
    shot(page, "12_general_interview")
    f.locator("button[type=submit]").click()
    page.wait_for_selector(".toast:has-text('Müsahibə yaradıldı')")
    page.select_option("select[data-filter='int.kind']", "gen")
    page.wait_for_selector("td .badge:has-text('Vakansiyasız')")
    shot(page, "13_interviews_general")
    page.click("button[data-act=intMode][data-mode=week]"); page.wait_for_selector(".week")
    shot(page, "14_week")

    # performans (recruiter): yalnız özü + komanda
    page.click("a[data-route=performance]"); page.wait_for_selector(".metric-list")
    assert page.locator(".metric-list th:has-text('Komanda')").count() == 1
    assert "P1" not in page.locator("#main").inner_text()
    shot(page, "15_perf_recruiter")

    # "Məni xatırla": çıxışdan sonra ad seçilir, parol yazmadan giriş
    page.click("button[data-act=logout]"); page.wait_for_selector("#loginForm")
    page.select_option("select[name=username]", "nesibe"); page.wait_for_selector("#savedNote.hidden", state="attached")
    page.select_option("select[name=username]", "sebnem")
    page.wait_for_selector("#savedNote:not(.hidden)")
    shot(page, "15b_login_remembered")
    page.click("button[type=submit]")
    page.wait_for_selector(".sidebar")

    # admin
    page.click("button[data-act=logout]"); page.wait_for_selector("#loginForm")
    page.click(".seg-tabs button[data-tab=adm]")
    page.fill("input[name=password]", "Admin2026"); page.click("button[type=submit]")
    page.wait_for_selector(".sidebar")
    page.goto(BASE + "#/performance"); page.wait_for_selector(".metric-list")
    page.select_option("select[data-filter='perf.preset']", "q"); page.wait_for_selector(".metric-list")
    shot(page, "16_perf_admin")
    page.click("a[data-route=admin]"); page.wait_for_selector(".tabs")
    page.click("button[data-act=newUser]")
    f = top(page)
    f.locator("input[name=fullName]").fill("Test İstifadəçi"); f.locator("input[name=username]").fill("test.user")
    f.locator("input[name=password]").fill("Parol2026x")
    f.locator("button[type=submit]").click()
    page.wait_for_selector(".modal h2:has-text('Giriş məlumatları')")
    page.evaluate("document.querySelectorAll('.modal-back').forEach(m=>m.remove())")
    page.click("button[data-act=adminTab][data-tab=params]"); page.wait_for_selector("#paramsForm")
    assert page.locator("input[name=assistantShare]").input_value() == "30"
    shot(page, "17_admin_params")
    page.click("button[data-act=adminTab][data-tab=users]"); page.wait_for_selector("td:has-text('test.user')")
    shot(page, "18_admin_users")

    # yeni istifadəçi (təyin olunmuş parolla) dərhal daxil olur, parol dəyişmə tələb olunmur
    page.click("button[data-act=logout]"); page.wait_for_selector("#loginForm")
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    login_rec(page, "test.user", "Parol2026x")
    page.wait_for_timeout(500)
    assert page.locator(".modal h2:has-text('Yeni parol')").count() == 0

    m = br.new_context(viewport={"width": 390, "height": 844})
    mp = m.new_page()
    mp.goto(BASE); mp.wait_for_selector("select[name=username] option[value=sebnem]", state="attached"); mp.wait_for_timeout(300)
    mp.select_option("select[name=username]", "sebnem"); mp.fill("input[name=password]", "Test2026"); mp.click("button[type=submit]")
    mp.wait_for_selector(".sidebar"); mp.goto(BASE + "#/panel"); mp.wait_for_selector(".stat")
    mp.screenshot(path=f"{OUT}/19_mobile.png", full_page=True)


with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = br.new_context(viewport={"width": 1920, "height": 1000})
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "sheetjs" not in m.text and "ERR_" not in m.text else None)
    page.on("pageerror", lambda e: errors.append("PAGEERROR: " + str(e)))
    try:
        run(page, br)
    except Exception:
        page.screenshot(path=f"{OUT}/FAIL.png", full_page=True)
        print("MODALS:", page.locator(".modal h2").all_inner_texts())
        raise
    br.close()

print("Konsol xətaları:", errors if errors else "yoxdur")
print("OK")
