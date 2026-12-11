# CV idxalı, toplu status və keçmiş vakansiya üçün brauzer testi (əvvəlcə: node tests/server.js)
import glob, os
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8080/?api=/api"
OUT = "/tmp/shots"
CVS = sorted(glob.glob(os.environ.get("CV_DIR", "/tmp/cvs2") + "/*"))
errors = []
os.makedirs(OUT, exist_ok=True)


def top(p):
    return p.locator(".modal-back").last


def confirm(p):
    p.wait_for_selector(".modal.sm")
    top(p).locator("button[type=submit]").click()
    p.wait_for_selector(".modal.sm", state="detached")


with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    p = br.new_page(viewport={"width": 1700, "height": 1000})
    p.on("pageerror", lambda e: errors.append(str(e)))
    try:
        p.goto(BASE); p.wait_for_selector("select[name=username] option[value=sebnem]", state="attached"); p.wait_for_timeout(300)
        p.select_option("select[name=username]", "sebnem"); p.fill("input[name=password]", "Test2026"); p.click("button[type=submit]")
        p.wait_for_selector(".sidebar")

        # 1) Keçmiş vakansiya: ümumi müraciət 170
        p.goto(BASE + "#/vacancies"); p.wait_for_selector(".tbl")
        p.locator("button[data-act=newVacancy]").first.click()
        f = top(p)
        f.locator("input[name=title]").fill("Kassir (sentyabr)")
        f.locator("select[name=company]").select_option("BREEZE HOTEL MMC")
        f.locator("input[name=applicantsTotal]").fill("170")
        f.locator("input[name=historical]").check()
        f.locator("input[data-for=openedAt]").fill("01.09.2026")
        f.locator("input[data-for=deadline]").fill("30.09.2026")
        f.locator("button[type=submit]").click()
        p.wait_for_selector(".vac-hero h2:has-text('Kassir (sentyabr)')")
        assert p.locator(".vh-chip:has-text('Keçmiş vakansiya')").count() == 1

        # 2) CV-ləri yüklə
        p.click("button[data-act=cvUpload]")
        p.wait_for_selector("#cvDrop")
        p.set_input_files("#cvFiles", CVS)
        p.wait_for_selector("#cvProgress:has-text('fayl oxundu')", timeout=60000)
        rows = p.locator("#cvTable tbody tr")
        assert rows.count() == len(CVS), rows.count()
        names = [rows.nth(i).locator("[data-k=fullName]").input_value() for i in range(rows.count())]
        print("Oxunan adlar:", names)
        assert "Aysel Kərimova" in names and "Orxan Məmmədov" in names and "Tural Quliyev" in names
        assert p.locator("#cvTable .badge:has-text('Bazada var')").count() == 1
        assert p.locator("#cvTable .badge:has-text('Ad yoxdur')").count() == 1
        top(p).locator("select[name=source]").select_option("Jobsearch")
        top(p).locator("input[data-for=date]").fill("05.09.2026")
        p.screenshot(path=f"{OUT}/20_cv_upload.png", full_page=True)
        top(p).locator("#cvSubmit").click()
        p.wait_for_selector(".modal .err-box:has-text('ad yoxdur')")       # ad yoxdur xəbərdarlığı
        top(p).locator("#cvSubmit").click()
        p.wait_for_selector(".toast:has-text('Müraciət')", timeout=30000)
        p.wait_for_selector("#cvDrop", state="detached")
        assert p.locator("button[data-act=vdStage]:has-text('Hamısı (6)')").count() == 1
        p.screenshot(path=f"{OUT}/21_vacancy_after_import.png", full_page=True)

        # 3) Toplu: hamısını seç → 4-ü imtina, 2-si növbəti
        p.click("th[data-act=selAll]")
        p.wait_for_selector(".move-bar:has-text('Seçilən: 6')")
        p.screenshot(path=f"{OUT}/22_bulk_bar.png", full_page=True)
        # yalnız ilk 4 qalsın
        for i in (4, 5):
            p.locator("td[data-act=selApp]").nth(i).click()
        p.wait_for_selector(".move-bar:has-text('Seçilən: 4')")
        p.click("button[data-act=bulkReject]")
        f = top(p)
        f.locator("select[name=rejectReason]:not([disabled])").select_option("Təcrübə kifayət deyil")
        f.locator("input[data-for=date]").fill("08.09.2026")
        p.screenshot(path=f"{OUT}/23_bulk_reject.png")
        f.locator("button[type=submit]").click()
        p.wait_for_selector(".toast:has-text('imtina kimi qeyd olundu')")
        p.click("button[data-act=vdStage][data-stage='Müraciət']")
        p.click("th[data-act=selAll]")
        p.click("button[data-act=bulkStage]")
        top(p).locator("select[name=stage]").select_option("Müsahibə")
        top(p).locator("input[data-for=date]").fill("10.09.2026")
        top(p).locator("button[type=submit]").click()
        p.wait_for_selector(".toast:has-text('mərhələsinə keçdi')")
        p.click("button[data-act=vdStage][data-stage='']")
        assert p.locator("button[data-act=vdStage]:has-text('İmtina: 4')").count() == 1
        assert p.locator("button[data-act=vdStage]:has-text('Müsahibə: 2')").count() == 1
        p.screenshot(path=f"{OUT}/24_after_bulk.png", full_page=True)

        # 3b) Final → Təklif: hər namizəd üçün maaş sətri
        p.click("button[data-act=vdStage][data-stage='Müsahibə']")
        p.click("th[data-act=selAll]")
        p.click("button[data-act=bulkStage]")
        top(p).locator("select[name=stage]").select_option("Final")
        top(p).locator("input[data-for=date]").fill("15.09.2026")
        top(p).locator("button[type=submit]").click()
        p.wait_for_selector(".toast:has-text('Final')")
        p.click("button[data-act=vdStage][data-stage='Final']")
        p.click("th[data-act=selAll]")
        p.click("button[data-act=bulkNext]")
        p.wait_for_selector(".modal tr[data-kind=offer]")
        assert p.locator(".modal tr[data-kind=offer]").count() == 2
        rows = p.locator(".modal tr[data-kind=offer]")
        for i in range(2):
            rows.nth(i).locator("[data-kfor=offerDate]").fill("18.09.2026")
            rows.nth(i).locator("[data-k=offerSalary]").fill(str(900 + i * 100))
        p.screenshot(path=f"{OUT}/25_bulk_offer.png")
        top(p).locator("button[type=submit]").click()
        p.wait_for_selector(".toast:has-text('növbəti mərhələyə keçdi')")
        p.click("button[data-act=vdStage][data-stage='']")
        assert p.locator("button[data-act=vdStage]:has-text('Təklif: 2')").count() == 1

        # 4) Bağlama — keçmiş tarix soruşulur
        p.click("button[data-act=vacStatus][data-status='Bağlandı']")
        p.wait_for_selector(".modal.sm input[data-for=date]")
        top(p).locator("input[data-for=date]").fill("28.09.2026")
        top(p).locator("button[type=submit]").click()
        p.wait_for_selector(".modal h2:has-text('məmnuniyyəti')")
        p.evaluate("document.querySelectorAll('.modal-back').forEach(m=>m.remove())")
        p.wait_for_selector("dd:has-text('28.09.2026')")

        # 5) Adi vakansiyada toplu "növbəti mərhələ" ardıcıl işləyir
        p.goto(BASE + "#/vacancies"); p.wait_for_selector(".tbl")
        p.click("tr:has-text('Backend developer')"); p.wait_for_selector(".vac-hero h2:has-text('Backend developer')")
        p.click("th[data-act=selAll]"); p.click("button[data-act=bulkNext]"); confirm(p)
        p.wait_for_selector(".toast:has-text('növbəti mərhələyə keçdi')")
        print("Toast:", p.locator(".toast").last.inner_text())
    except Exception:
        p.screenshot(path=f"{OUT}/FAIL_bulk.png", full_page=True)
        print("MODALS:", p.locator(".modal h2").all_inner_texts())
        raise
    br.close()
print("Səhifə xətaları:", errors or "yoxdur")
print("OK")
