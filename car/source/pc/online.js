/* online.js: only in the copy that opens from a link. People tap a link on whatever they hold, so the first screen says at once what this device can do with it. */
'use strict';
(() => {
  const HERE = location.origin + location.pathname, GUIDE = 'https://github.com/Code-Alnaja7/engineering-lab/tree/main/car', ua = navigator.userAgent, home = $('#home'), [big, wifi] = home.querySelectorAll('.big');
  const android = /Android/.test(ua), iphone = /iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);                        // an iPad says it is a Mac
  const copy = () => navigator.clipboard.writeText(HERE).then(() => toast('انتسخ الرابط'), () => toast('انسخ الرابط من شريط العنوان'));
  const send = () => navigator.share ? navigator.share({ title: 'سيارتي بتحكي', url: HERE }).catch(e => { if (e.name !== 'AbortError') copy(); }) : copy();
  const SEND = '<path d="M12 15V3.5M7.5 7.5 12 3l4.5 4.5M7 11H5v10h14V11h-2"/>', GET = '<path d="M12 3.5V15M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>', COPY = '<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>';
  function first(words, label, icon, act) { home.querySelector('.bubble p').textContent = words; big.querySelector('span').textContent = label; big.querySelector('svg').innerHTML = icon; big.onclick = act; }
  if (iphone) first('أنا بشتغل من اللابتوب. افتحني هناك، وبحكيلك شو مالي.', 'ابعت الرابط للابتوبك', SEND, send);
  else if (android) first('معك أندرويد؟ إلي تطبيق أسهل على موبايلك.', 'نزّل التطبيق', GET, () => { location.href = GUIDE; });
  else if (!navigator.serial) first('افتحني بـ Chrome أو Edge، حتى أقدر أحكي مع القطعة.', 'انسخ الرابط', COPY, copy);
  if (iphone || android) { wifi.hidden = true; home.querySelector('.note span').textContent = 'هاي نسخة اللابتوب. بتشتغل بـ Chrome أو Edge، مع قطعة بلوتوث أو كيبل.'; }

  /* the browser's own Back goes one screen back, like the arrow on the page, and does not throw the page away with the readings in it */
  let kept = false; const move = window.go;
  window.go = id => { move(id); const deep = at !== 'home'; if (deep && !kept) { kept = true; history.pushState(null, ''); } else if (!deep && kept) { kept = false; history.back(); } };
  addEventListener('popstate', () => { if (kept) { kept = false; appBack(); } });
})();
