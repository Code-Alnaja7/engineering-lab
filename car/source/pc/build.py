"""Builds the two laptop versions:  py pc/build.py
build/Sayyarti.exe: the Windows program, made with the C# compiler that is part of Windows. It speaks with every reader, Wi-Fi included.
build/sayyarti-laptop.html: one page for Chrome or Edge on Windows or a Mac, nothing to install. It speaks with Bluetooth and USB readers.
build/site: the same page as a website, with online.js for whoever opens the link on a phone.
The screens are the phone app's own files. Only the sentences that speak about a phone are changed here, and the build stops if one of them cannot be found."""
import base64, hashlib, os, re, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(HERE, '..', 'app', 'src', 'main', 'assets'); OUT = os.path.join(HERE, 'build'); os.makedirs(OUT + '/web', exist_ok=True)
CSC = os.path.join(os.environ['WINDIR'], 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
TIP = ('<div id="devices" class="list"></div>', '<div id="devices" class="list"></div>\n    <details><summary>القطعة مش مبيّنة؟</summary><p class="lead">ويندوز 11 أحيانًا بيخبّي هالنوع. من <bdi dir="ltr">Bluetooth &amp; devices</bdi> افتح <bdi dir="ltr">Devices</bdi>، وبدّل <bdi dir="ltr">Bluetooth devices discovery</bdi> لـ <bdi dir="ltr">Advanced</bdi>. بعدها ضيفها من جديد.</p></details>')
EXE = {
 'index.html': [
  TIP,
  ('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="pass" content="{{pass}}"><meta name="keys" content="{{keys}}"><link rel="icon" href="icon.png">'),
  ('من إعدادات الموبايل اشبك على واي فاي القطعة.', 'من إعدادات الواي فاي اشبك اللابتوب على القطعة.'),
  ('إذا سألك الموبايل «ما في إنترنت، تضل؟» اختار نعم.', 'رح يكتبلك ويندوز «ما في إنترنت». هاد طبيعي، كمّل.'),
  ('<span>قطعة بلوتوث</span>', '<span>قطعة بلوتوث أو كيبل</span>'), ('<h2>قطعة البلوتوث</h2>', '<h2>قطعة بلوتوث أو كيبل USB</h2>'),
  ('من إعدادات البلوتوث اعمل اقتران مع القطعة.', 'بلوتوث: من إعدادات ويندوز ضيف القطعة.'),
  ('<bdi dir="ltr">0000</bdi></li></ol>', '<bdi dir="ltr">0000</bdi></li><li>كيبل USB: اشبكه باللابتوب، واكبس «اختار القطعة».</li></ol>'),
  ('ابعت التقرير لتطبيقه', 'انسخ التقرير وافتح موقعه'),
  ('موبايلك على واي فاي القطعة. إذا ما زبط الإرسال، شغّل بيانات الموبايل.', 'واي فاي القطعة ما فيه إنترنت. قبل ما تسأل، رجّع اللابتوب على واي فاي البيت. القراءات بتضل محفوظة هون.'),
  ('مشفّر على موبايلك بس', 'مشفّر على لابتوبك بس'),
  ('<script>if (!Element.prototype.replaceChildren) document.body.textContent = "حدّث Android System WebView من متجر Play، وافتح التطبيق من جديد.";</script>\n<script src="obd.js">', '<script src="pc.js"></script><script src="obd.js">')],
 'app.js': [
  ('تأكد إنه الموبايل شابك على القطعة من الإعدادات.', 'تأكد إنه اللابتوب على واي فاي القطعة، مش واي فاي البيت.'), ('قرّب الموبايل عليها، وسكّر أي تطبيق فحص تاني.', 'قرّب اللابتوب عليها، وسكّر أي برنامج فحص تاني.'), ('قرّب الموبايل من القطعة، وسكّر أي تطبيق فحص تاني.', 'قرّب اللابتوب من القطعة، وسكّر أي برنامج فحص تاني.'), ('إذا سألك الموبايل «ما في إنترنت، تضل؟» اختار نعم.', 'إذا مشغّل VPN طفّيه وجرّب.'),
  ('جرّب تشبك الموبايل عليها من الإعدادات من جديد.', 'جرّب تشبك اللابتوب عليها من جديد.'), ('انمسح المفتاح من موبايلك', 'انمسح المفتاح من لابتوبك'), ('ما انحفظ المفتاح على هاد الموبايل.', 'ما انحفظ المفتاح على هاد اللابتوب.'),
  ('اعمل اقتران مع القطعة أول', 'ما لقيت ولا قطعة. ضيفها من البلوتوث، أو اشبك الكيبل'), ('بدنا إذن البلوتوث، وشغّل البلوتوث', 'ما قدرت أشوف القطع. جرّب كمان مرة')],
 'ai.js': [('شغّل بيانات الموبايل، أو افصل من واي فاي القطعة وجرّب.', 'رجّع اللابتوب على واي فاي البيت، واكبس «جرّب كمان مرة».'), ('الجواب بينقرأ على موبايل، فخلّيه', 'الجواب بينقرأ على شاشة لابتوب، فخلّيه')],
}
WIFI = ('    <h2>قطعة الواي فاي</h2>\n    <p class="lead">المتصفح ما بيقدر يحكي مع قطعة واي فاي. معها عندك حلّين:</p>\n    <ol class="steps"><li>موبايل أندرويد: تطبيق «سيارتي بتحكي».</li><li>لابتوب ويندوز: برنامج <bdi dir="ltr">Sayyarti.exe</bdi>. بتلاقيه بنفس المكان اللي نزّلت منه هاي الصفحة.</li></ol>\n    <div hidden>')
PAGE = {
 'index.html': [
  TIP,
  ('    <button class="big gold" data-go="wifi"><svg viewBox="0 0 24 24"><path d="M2 9a15 15 0 0 1 20 0M5.5 12.8a10 10 0 0 1 13 0M9 16.4a5 5 0 0 1 6 0"/><circle cx="12" cy="19.6" r="1.4"/></svg><span>قطعة واي فاي</span></button>\n    <button class="big mint" data-go="bt">', '    <button class="big gold" data-go="bt">'),
  ('<span>قطعة بلوتوث</span></button>', '<span>قطعة بلوتوث أو كيبل</span></button>\n    <button class="big mint" data-go="wifi"><svg viewBox="0 0 24 24"><path d="M2 9a15 15 0 0 1 20 0M5.5 12.8a10 10 0 0 1 13 0M9 16.4a5 5 0 0 1 6 0"/><circle cx="12" cy="19.6" r="1.4"/></svg><span>معي قطعة واي فاي</span></button>'),
  ('    <h2>قطعة الواي فاي</h2>\n    <ol class="steps"><li>القطعة مشبوكة بالسيارة، والسويتش مفتوح.</li><li>من إعدادات الموبايل اشبك على واي فاي القطعة. اسمه غالبًا <bdi dir="ltr">WiFi_OBDII</bdi></li><li>إذا سألك الموبايل «ما في إنترنت، تضل؟» اختار نعم.</li></ol>', WIFI),
  ('inputmode="numeric" aria-label="المنفذ"></div></details>', 'inputmode="numeric" aria-label="المنفذ"></div></details></div>'),
  ('<h2>قطعة البلوتوث</h2>', '<h2>قطعة بلوتوث أو كيبل USB</h2>'), ('من إعدادات البلوتوث اعمل اقتران مع القطعة.', 'بلوتوث: من إعدادات اللابتوب ضيف القطعة أول.'),
  ('<bdi dir="ltr">0000</bdi></li></ol>', '<bdi dir="ltr">0000</bdi></li><li>كيبل USB: اشبكه باللابتوب وبس.</li><li>اكبس الزر، واختار القطعة من القائمة اللي بتطلع.</li></ol>'), ('<button class="big mint" id="openbt">', '<button class="big mint" id="openbt" hidden>'),
  ('ابعت التقرير لتطبيقه', 'انسخ التقرير وافتح موقعه'), ('موبايلك على واي فاي القطعة. إذا ما زبط الإرسال، شغّل بيانات الموبايل.', ''),
  ('المفتاح بينحفظ مشفّر على موبايلك بس، وما بينبعت إلا للشركة نفسها.', 'المفتاح بيضل بهاي الصفحة بس، وبينمسح لما تسكّرها. ما بينبعت إلا للشركة نفسها.'),
  ('<script>if (!Element.prototype.replaceChildren) document.body.textContent = "حدّث Android System WebView من متجر Play، وافتح التطبيق من جديد.";</script>\n<script src="obd.js">', '<script src="web.js"></script><script src="obd.js">')],
 'app.js': [
  ('تأكد إنه الموبايل شابك على القطعة من الإعدادات.', ''), ('قرّب الموبايل عليها، وسكّر أي تطبيق فحص تاني.', ''), ('إذا سألك الموبايل «ما في إنترنت، تضل؟» اختار نعم.', ''), ('قرّب الموبايل من القطعة، وسكّر أي تطبيق فحص تاني.', 'قرّب اللابتوب من القطعة، وسكّر أي برنامج فحص تاني.'),
  ('جرّب تشبك الموبايل عليها من الإعدادات من جديد.', 'جرّب تختارها من القائمة من جديد.'), ('انمسح المفتاح من موبايلك', 'انمسح المفتاح'), ('ما انحفظ المفتاح على هاد الموبايل.', 'صار إشي غلط. جرّب كمان مرة.')],
 'ai.js': [('شغّل بيانات الموبايل، أو افصل من واي فاي القطعة وجرّب.', 'شيّك على النت، واكبس «جرّب كمان مرة».'), ('الجواب بينقرأ على موبايل، فخلّيه', 'الجواب بينقرأ على شاشة لابتوب، فخلّيه')],
}
def screens(swap):
    """The app's files with the sentences of this version."""
    out = {}
    for n in ('index.html', 'style.css', 'app.js', 'ai.js', 'obd.js', 'codes.js', 'sim.js', 'example.js'):
        s = open(os.path.join(WEB, n), encoding='utf8').read()
        for a, b in swap.get(n, []):
            if s.count(a) != 1: raise SystemExit('%s: found %d times: %s' % (n, s.count(a), a))
            s = s.replace(a, b)
        left = [m.start() for m in re.finditer('موبايل', s) if 'موبايل أندرويد: تطبيق' not in s[m.start() - 5:m.start() + 30]]
        if left: raise SystemExit(n + ' still speaks about a phone: ' + s[left[0] - 60:left[0] + 40])
        out[n] = s
    return out
names = ['index.html', 'style.css', 'app.js', 'ai.js', 'obd.js', 'codes.js', 'sim.js', 'example.js', 'Alexandria.ttf', 'OFL.txt']
E = screens(EXE)
for n in names:
    if n in E: open(OUT + '/web/' + n, 'w', encoding='utf8', newline='\n').write(E[n])
    else: shutil.copyfile(os.path.join(WEB, n), OUT + '/web/' + n)
for n in ('pc.js', 'icon.png'): shutil.copyfile(os.path.join(HERE, n), OUT + '/web/' + n)

# ---------- the page: everything in one file, and only the scripts written here may run in it
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
def onefile(P, page, more=(), head='', style=''):
    js = {n: P[n] for n in P if n.endswith('.js')}; marks = []
    for n in ('web.js',) + tuple(more): js[n] = open(os.path.join(HERE, n), encoding='utf8').read()
    def inline(m): t = '\n' + js[m.group(1)].replace('\r', ''); assert '</script' not in t.lower(), m.group(1); marks.append("'sha256-%s'" % base64.b64encode(hashlib.sha256(t.encode('utf8')).digest()).decode()); return '<script>' + t + '</script>'
    page = re.sub(r'<script src="([^"]+)"></script>', inline, page); css = P['style.css'].replace('url(Alexandria.ttf)', 'url(data:font/ttf;base64,%s)' % b64(os.path.join(WEB, 'Alexandria.ttf'))) + style
    rule = "default-src 'none'; script-src %s; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com; base-uri 'none'; form-action 'none'" % ' '.join(marks)
    page = page.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="%s"><meta name="referrer" content="no-referrer"><link rel="icon" href="data:image/png;base64,%s">' % (rule, b64(os.path.join(HERE, 'icon.png'))) + head).replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '</style>')
    page = page.replace('<html ', '<!-- «سيارتي بتحكي» for a laptop, by Code.Alnaja7. Open it in Chrome or Edge. The font is Alexandria, under the SIL Open Font License 1.1 (OFL.txt). -->\n<html ', 1); assert 'src="' not in page.split('<script>')[0].replace('src="data:', ''); return page
P = screens(PAGE); open(os.path.join(OUT, 'sayyarti-laptop.html'), 'w', encoding='utf8', newline='\n').write(onefile(P, P['index.html'])); print('page', os.path.getsize(os.path.join(OUT, 'sayyarti-laptop.html')))

# ---------- the same page as a website (build/site): nothing to download, a card for the chat apps, and a clear word for whoever opens it on a phone
SITE = 'https://code-alnaja7.github.io/engineering-lab/car/'; GUIDE = 'https://github.com/Code-Alnaja7/engineering-lab/tree/main/car'; ABOUT = 'اقرأ أعطال سيارتك بالعربي من اللابتوب، ببلاش وبدون تثبيت. من كود النجاح.'
CARD = ''.join('<meta property="og:%s" content="%s">' % q for q in (('type', 'website'), ('locale', 'ar_JO'), ('site_name', 'Code.Alnaja7'), ('title', 'سيارتي بتحكي'), ('description', ABOUT), ('url', SITE), ('image', SITE + 'preview.jpg'), ('image:width', '1200'), ('image:height', '630'))) + '<meta name="twitter:card" content="summary_large_image"><meta name="description" content="%s"><meta name="theme-color" content="#0E523E"><link rel="canonical" href="%s">' % (ABOUT, SITE)
LINK = '<a %shref="' + GUIDE + '" target="_blank" rel="noopener">%s</a>'
ONLINE = [
 ('<p class="note">التطبيق بيقرأ بس. ما بيمسح ولا بيغيّر إشي بسيارتك.</p>', '<p class="note"><span>التطبيق بيقرأ بس. ما بيمسح ولا بيغيّر إشي بسيارتك.</span><br>' + LINK % ('', 'أول مرة؟ شوف أي قطعة تشتري وكيف تشبكها') + '</p>'),
 ('بتلاقيه بنفس المكان اللي نزّلت منه هاي الصفحة.</li></ol>', 'بتلاقيه بملف <bdi dir="ltr">sayyarti-laptop.zip</bdi>.</li></ol>\n    ' + LINK % ('class="big mint" ', '<span>صفحة التنزيل</span>')),
 ('<script src="app.js"></script>', '<script src="app.js"></script><script src="online.js"></script>')]
site = P['index.html']
for a, b in ONLINE: assert site.count(a) == 1, a; site = site.replace(a, b)
D = os.path.join(OUT, 'site'); os.makedirs(D + '/car', exist_ok=True); open(D + '/car/index.html', 'w', encoding='utf8', newline='\n').write(onefile(P, site, ('online.js',), CARD, '.note a { color: var(--mint); font-weight: 700; line-height: 2.4; } a.big { text-decoration: none; } .bubble p { text-wrap: balance; }\n'))
for a, b in ((os.path.join(WEB, 'OFL.txt'), 'OFL.txt'), (os.path.join(HERE, 'preview.jpg'), 'preview.jpg')): shutil.copyfile(a, D + '/car/' + b)
open(D + '/.nojekyll', 'w').close(); HUB = GUIDE.split('/tree/')[0]
open(D + '/index.html', 'w', encoding='utf8', newline='\n').write('<!DOCTYPE html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>كود النجاح</title><meta http-equiv="refresh" content="0; url=%s"></head><body style="font:18px/1.8 sans-serif;padding:24px"><a href="%s">مشاريع كود النجاح على GitHub</a></body></html>\n' % (HUB, HUB))
open(D + '/README.md', 'w', encoding='utf8', newline='\n').write('This branch is the website %s\nIt is made by `car/source/pc/build.py` on the branch `main`: change it there, not here.\n' % SITE); print('site', os.path.getsize(D + '/car/index.html'))
if 'page' in sys.argv: sys.exit()

# ---------- the Windows program
exe = os.path.join(OUT, 'Sayyarti.exe'); refs = 'System.dll System.Core.dll System.Management.dll System.Security.dll System.Web.Extensions.dll System.Windows.Forms.dll'.split()
r = subprocess.run([CSC, '/nologo', '/codepage:65001', '/target:winexe', '/platform:anycpu', '/optimize+', '/warn:4', '/out:' + exe, '/win32icon:' + os.path.join(HERE, 'icon.ico'), '/win32manifest:' + os.path.join(HERE, 'app.manifest')] + ['/r:' + x for x in refs] + ['/resource:%s,web/%s' % (os.path.join(OUT, 'web', n), n) for n in names + ['pc.js', 'icon.png']] + [os.path.join(HERE, 'Sayyarti.cs')], capture_output=True, text=True, errors='replace')
sys.stdout.reconfigure(encoding='utf-8'); print(r.stdout.strip()); print('built' if r.returncode == 0 else 'FAILED', exe, os.path.getsize(exe) if r.returncode == 0 else ''); sys.exit(r.returncode)
