"""Regenerate the README images in docs/ from the production build.

Run npm run build first. Uses the fictional sample trip and a throwaway server.
"""
import base64, json, os, subprocess, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
LOCAL = "http://127.0.0.1:3988"
PUBLIC = "https://trip.example.com"  # shown in the invitation screenshot
PHONE = {"width": 390, "height": 880}
TEXT = {
    "en": ("0", "", "One plan for<br>the whole group.", "Itinerary, checklist and shared costs.<br>Works offline. Runs in your own cloud."),
    "zh": ("1", ".zh-CN", "一趟旅行，<br>一起安排。", "行程、清单、分账放在一起。<br>断网能看，数据在你自己的云上。"),
}
LOCALE = {"en": "en-AU", "zh": "zh-CN"}
def hero(title, place, stay, plans, costs):
    day = "2027-05-14"
    people = ["Robin", "Noor", "Ellis", "Kai"]
    lines = [{"kind": "stay", "title": stay, "date": day, "end": "2027-05-16"}]
    lines += [{"kind": "activity", "title": t, "time": h, "place": w, "done": i == 0} for i, (h, t, w) in enumerate(plans)]
    lines += [{"kind": "cost", "title": t, "payer": who, "amount": n, "currency": "NZD", "rate": 0.9} for t, who, n in costs]
    return {"title": title, "place": place, "start": day, "end": "2027-05-20", "currency": "AUD", "people": people, "lines": lines}


HERO = {
    "en": hero("South Island loop", "Queenstown, New Zealand", "Lakefront cabin", [("08:00", "Drive to Wanaka", "Wanaka"), ("11:30", "Lakeside walk", "Roys Bay"), ("18:30", "Cook at the cabin", "Queenstown")], [("Campervan", "Robin", 720), ("Lakefront cabin", "Noor", 480), ("Groceries", "Kai", 96)]),
    "zh": hero("南岛自驾", "新西兰皇后镇", "湖边小屋", [("08:00", "开车去瓦纳卡", "Wanaka"), ("11:30", "湖边散步", "Roys Bay"), ("18:30", "回小屋做饭", "Queenstown")], [("房车", "Robin", 720), ("湖边小屋", "Noor", 480), ("买菜", "Kai", 96)]),
}
THEMES = {
    "en": [
        ("South Island loop", "Queenstown, New Zealand", [("08:00", "Drive to Wanaka", "Wanaka"), ("13:30", "Lakeside walk", "Roys Bay")]),
        ("A week in Bali", "Bali, Indonesia", [("07:30", "Surf lesson", "Canggu"), ("18:00", "Dinner on the beach", "Jimbaran")]),
        ("Morocco by road", "Marrakesh, Morocco", [("09:00", "Souk and spices", "Medina"), ("16:00", "Leave for the dunes", "Merzouga")]),
        ("Tokyo in May", "Tokyo, Japan", [("08:30", "Market breakfast", "Tsukiji"), ("19:00", "Skyline at dusk", "Shibuya")]),
    ],
    "zh": [
        ("南岛自驾", "新西兰皇后镇", [("08:00", "开车去瓦纳卡", "Wanaka"), ("13:30", "湖边散步", "Roys Bay")]),
        ("巴厘岛一周", "巴厘岛", [("07:30", "冲浪课", "Canggu"), ("18:00", "沙滩晚餐", "Jimbaran")]),
        ("公路穿越摩洛哥", "摩洛哥马拉喀什", [("09:00", "逛香料市集", "Medina"), ("16:00", "出发去沙丘", "Merzouga")]),
        ("五月的东京", "东京", [("08:30", "市场早餐", "Tsukiji"), ("19:00", "看城市夜景", "Shibuya")]),
    ],
}
data = lambda png: "data:image/png;base64," + base64.b64encode(png).decode()


def capture(browser, lang):
    index, suffix, title, tagline = TEXT[lang]

    def page(url, **options):
        context = browser.new_context(viewport=PHONE, device_scale_factor=2, locale=LOCALE[lang], **options)
        context.add_init_script(f"localStorage.language='{index}';localStorage.hint='1'")
        context.clock.set_fixed_time("2027-05-14T09:00:00")
        p = context.new_page()
        p.goto(url)
        p.wait_for_selector("header")
        return p

    def click(p, action):
        p.click(f'[data-a="{action}"]')

    p = page(LOCAL)
    p.wait_for_timeout(900)
    click(p, "import")
    p.fill("[name=text]", json.dumps(HERO[lang]))
    p.click("form .primary")
    p.uncheck("[name=shared]")
    p.click("form .primary")
    p.wait_for_selector("nav")
    plan = p.screenshot()
    click(p, "tab:2")
    costs = p.screenshot()
    click(p, "home")
    click(p, "sample")
    p.wait_for_timeout(400)
    click(p, "tab:1")
    p.screenshot(path=DOCS / f"checklist{suffix}.png")
    click(p, "tab:2")
    click(p, "add:cost")
    p.fill("[name=title]", {"en": "Dinner in Alfama", "zh": "阿尔法玛晚餐"}[lang])
    p.fill("[name=amount]", "63.50")
    p.evaluate("document.activeElement.blur()")
    p.screenshot(path=DOCS / f"expense{suffix}.png")

    # One card per theme, from four short trips.
    cards = []
    for name, place, plans in THEMES[lang]:
        p = page(LOCAL)
        p.wait_for_timeout(500)
        click(p, "import")
        lines = [{"kind": "activity", "title": t, "time": h, "place": w} for h, t, w in plans]
        p.fill("[name=text]", json.dumps({"title": name, "place": place, "start": "2027-05-14", "end": "2027-05-20", "currency": "AUD", "people": ["Robin", "Noor", "Ellis", "Kai"], "lines": lines}))
        p.click("form .primary")
        p.uncheck("[name=shared]")
        p.click("form .primary")
        p.wait_for_selector("nav")
        cards.append(p.screenshot(clip={"x": 0, "y": 0, "width": 390, "height": 700}))
    p = browser.new_page(viewport={"width": 1280, "height": 570}, device_scale_factor=1.5)
    p.set_content("<style>body{margin:0;display:flex;gap:14px}img{width:309.5px;border-radius:22px;border:1px solid #0002;box-sizing:border-box}</style>" + "".join(f'<img src="{data(c)}">' for c in cards))
    p.wait_for_timeout(300)
    p.screenshot(path=DOCS / f"themes{suffix}.png", omit_background=True)

    # Serve the app at a public-looking address so the invitation is realistic.
    p = browser.new_context(viewport=PHONE, device_scale_factor=2, locale=LOCALE[lang], service_workers="block")
    p.add_init_script(f"localStorage.language='{index}';localStorage.hint='1'")
    p.clock.set_fixed_time("2027-05-14T09:00:00")

    session = {}

    def proxy(route):
        r = route.request
        headers = {k: v for k, v in r.headers.items() if k in ("content-type", "x-triptogether")} | session
        with urllib.request.urlopen(urllib.request.Request(LOCAL + r.url[len(PUBLIC):], r.post_data_buffer, headers)) as res:
            if cookie := res.headers["set-cookie"]:
                session["cookie"] = cookie.split(";")[0]
            route.fulfill(status=res.status, headers={"content-type": res.headers["content-type"] or "application/json"}, body=res.read())

    p.route(PUBLIC + "/**", proxy)
    p = p.new_page()
    p.goto(PUBLIC)
    click(p, "new")
    p.fill("[name=title]", {"en": "Lisbon by tram", "zh": "里斯本电车之旅"}[lang])
    p.fill("[name=name]", "Robin")
    p.fill("[name=key]", "testing")
    p.fill("[name=end]", "2027-05-17")
    p.click("form .primary")
    p.wait_for_selector("code")
    click(p, "close")
    click(p, "tab:3")
    click(p, "invite:member")
    p.wait_for_selector(".qr")
    p.screenshot(path=DOCS / f"invite{suffix}.png")

    # 1280 x 640 also fits GitHub's social preview.
    p = browser.new_page(viewport={"width": 1280, "height": 640}, device_scale_factor=1.5)
    trail = data((ROOT / "src/scenes/mountains.svg").read_bytes()).replace("image/png", "image/svg+xml")
    icon = data((ROOT / "public/icon.svg").read_bytes()).replace("image/png", "image/svg+xml")
    p.set_content(f"""<style>
      body{{margin:0;width:1280px;height:640px;overflow:hidden;position:relative;background:#e5ecdf;color:#164d42;font-family:system-ui,sans-serif}}
      .name{{position:absolute;left:72px;top:64px;display:flex;align-items:center;gap:14px;font-size:27px;font-weight:650;letter-spacing:-.8px}}
      h1{{position:absolute;left:72px;top:150px;margin:0;font:400 64px/1.12 Georgia,"Noto Serif CJK SC",serif;letter-spacing:-1.8px}}
      p{{position:absolute;left:74px;top:322px;margin:0;font-size:22px;line-height:1.5;color:#45635a}}
      .trail{{position:absolute;left:-60px;bottom:-6px;width:690px}}
      .phone{{z-index:1;position:absolute;width:296px;border:9px solid #12352e;border-radius:44px;overflow:hidden;box-shadow:0 18px 44px #164d4233;background:#f7f6ef}}
      .phone img{{display:block;width:100%}}
    </style>
    <div class=name><img src="{icon}" width=44>TripTogether</div><h1>{title}</h1><p>{tagline}</p>
    <img class=trail src="{trail}">
    <div class=phone style="left:620px;top:52px"><img src="{data(plan)}"></div>
    <div class=phone style="left:930px;top:108px"><img src="{data(costs)}"></div>""")
    p.wait_for_timeout(300)
    p.screenshot(path=DOCS / f"hero{suffix}.png")


with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
    env = {k: v for k, v in os.environ.items() if k not in ("DATABASE_URL", "POSTGRES_URL", "VERCEL")}
    server = subprocess.Popen(["node", "server/start.mjs"], cwd=ROOT, env=dict(env, CREATE_KEY="testing", DATA_DIR=d, PORT="3988"))
    try:
        time.sleep(0.8)
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=["--no-sandbox"])
        for lang in TEXT:
            capture(browser, lang)
    finally:
        server.terminate()
