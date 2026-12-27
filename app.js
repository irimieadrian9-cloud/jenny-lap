/* Jenny-lap – kezdőképernyő-widget: óra, dátum, kínai holdnaptár és BaZi
   (a mai nap és a születési chart), Mai szerencse, mai teendők (csak olvasható).
   Ugyanez fut a PWA-ként és a Jenny App képernyőjén (iframe) is. */
(function () {
  'use strict';

  var L = window.Lunar;
  var D = window.LUNAR_DATA;
  var LS = 'jenny-lap.';

  var WEEKDAYS = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];
  var MONTHS_HU = ['január', 'február', 'március', 'április', 'május', 'június', 'július',
                   'augusztus', 'szeptember', 'október', 'november', 'december'];
  var MONTHS_SHORT = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.',
                      'szept.', 'okt.', 'nov.', 'dec.'];
  var PILLAR_COLS = [['year', '年柱', 'év'], ['month', '月柱', 'hónap'], ['day', '日柱', 'nap']];
  var NOBLE_TXT = '贵人 guìrén · pártfogó';
  var MARK_GOOD = '吉 jí · kedvező';
  var MARK_BAD = '忌 jì · kerülendő';
  var DINO_FALLBACK = '/html-mobile/assets/costumes/jennilla/jenny-idle.webp';

  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }
  function shortDate(d) { return MONTHS_SHORT[d.getMonth()] + ' ' + d.getDate() + '.'; }
  function shortTime(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function when(days) { return days === 0 ? 'ma' : days === 1 ? 'holnap' : days + ' nap múlva'; }
  function dayOnly(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function daysBetween(from, to) { return Math.round((dayOnly(to) - dayOnly(from)) / 86400000); }

  function store(key, value) {
    try {
      if (value === undefined) {
        var raw = localStorage.getItem(LS + key);
        return raw ? JSON.parse(raw) : null;
      }
      localStorage.setItem(LS + key, JSON.stringify(value));
      return true;
    } catch (e) {
      return value === undefined ? null : false;
    }
  }

  // ---- óra és dátum --------------------------------------------------------
  var lastDay = '';

  function renderDate(now) {
    $('date-line').textContent = now.getFullYear() + '. ' + MONTHS_HU[now.getMonth()] + ' ' + now.getDate() + '.';
    $('weekday').textContent = WEEKDAYS[now.getDay()];
  }

  function tick() {
    var now = new Date();
    $('hhmm').textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
    $('sec').textContent = pad(now.getSeconds());
    var key = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
    if (key !== lastDay) {
      lastDay = key;
      renderDate(now);
      renderLunar(now);
      todoState = loadTodos(now);
      renderTodos();
    }
    setTimeout(tick, 1000 - now.getMilliseconds() + 8);
  }

  // ---- kínai holdnaptár és BaZi --------------------------------------------
  var selfResult = L.selfTest();

  function godText(g) { return g.zh + ' ' + g.py + ' · ' + g.hu; }

  function pillarHtml(label, p, extra, god) {
    return '<div class="pillar' + extra + '"><div class="p-lab">' + label + '</div>'
      + '<div class="p-zh">' + p.zh + '</div><div class="p-py">' + p.py + '</div>'
      + '<div class="p-god">' + (god ? godText(god) : '日主 rìzhǔ') + '</div></div>';
  }

  function hiddenHtml(bz) {
    var h = '<div class="eyebrow cg-title">藏干 cánggān · rejtett szárak a három ágban</div><div class="cg">';
    PILLAR_COLS.forEach(function (c) {
      var key = c[0];
      var br = D.branches[bz[key].branch];
      h += '<div class="cg-row"><div class="cg-head"><b>' + c[1] + ' ' + c[2] + '</b> · '
        + br.zh + ' ' + br.py + ' · ' + br.elem + '</div>';
      bz.hidden[key].forEach(function (s) {
        h += '<div class="cg-item"><span class="s">' + s.zh + ' ' + s.py + ' · ' + s.elem + '</span>'
          + '<span class="g">' + s.god.zh + ' ' + s.god.py + ' · ' + s.god.hu + '</span></div>';
      });
      h += '</div>';
    });
    return h + '</div>';
  }

  function elementsHtml(elements) {
    return '<div class="elems">' + elements.map(function (e) {
      return '<span class="elem"><span class="e-zh">' + e.zh + '</span> ' + e.hu
        + ' <b>' + e.n + '</b></span>';
    }).join('') + '</div>';
  }

  function nayinHtml(bz) {
    var items = [['年', bz.year, bz.nayin.year], ['月', bz.month, bz.nayin.month], ['日', bz.day, bz.nayin.day]];
    return '<div class="nayin">' + items.map(function (it) {
      return '<div class="nayin-row"><span class="n-lab">' + it[0] + ' ' + it[1].zh + '</span>'
        + '<span class="n-val">' + it[2].zh + ' ' + it[2].py + ' · ' + it[2].hu + '</span></div>';
    }).join('') + '</div>';
  }

  function chartFoot(bz) {
    if (bz.jie && bz.lichun) {
      return '<div class="foot">' + bz.month.zh + ' ' + bz.month.py + ' hónap: ' + bz.jie.meta.zh + ' '
        + bz.jie.meta.py + ' · ' + shortDate(bz.jie.date) + ' ' + shortTime(bz.jie.date) + ' óta · '
        + bz.year.zh + ' ' + bz.year.py + ' év: ' + bz.lichun.meta.zh + ' ' + bz.lichun.meta.py + ' · '
        + shortDate(bz.lichun.date) + ' óta.</div>'
        + '<div class="foot">A naptári nap három pillére: az év 立春 lìchūn-tól, a hónap a jieqi-határoktól, '
        + 'a nap éjféltől vált. A születési négy pillérhez dátum és óra kellene.</div>';
    }
    return '<div class="foot">A pillérek: az év 立春 lìchūn-tól (' + bz.yearStart + '), a hónap a '
      + 'jieqi-határtól (' + bz.monthStart + '), a nap éjféltől vált.</div>';
  }

  function chartHtml(bz, title, note) {
    var dm = bz.dayMaster;
    var dmHu = (dm.pol === 'jin' ? 'jin' : 'jang') + ' ' + dm.elem + ' ('
      + (dm.pol === 'jin' ? 'yin' : 'yang') + ' ' + D.elemEn[dm.elem] + ')';
    var h = '<div class="sep"></div><div class="eyebrow chart-title">' + title + '</div>';
    h += '<div class="pillars">'
      + pillarHtml('年柱 niánzhù · év', bz.year, '', bz.stemGods.year)
      + pillarHtml('月柱 yuèzhù · hónap', bz.month, '', bz.stemGods.month)
      + pillarHtml('日柱 rìzhù · nap', bz.day, ' day') + '</div>';
    if (note) { h += '<div class="line hour-note">' + note + '</div>'; }
    h += hiddenHtml(bz);
    h += '<div class="sep"></div><div class="eyebrow">五行 wǔxíng · elemszám (látható + rejtett szárak)</div>';
    h += elementsHtml(bz.elements);
    h += '<div class="dm">';
    h += '<div class="dm-line"><b>日主 rìzhǔ · nap mestere</b> <span class="big">' + dm.zh + ' ' + dm.py
      + '</span> · ' + dmHu + '</div>';
    h += '<div class="dm-line"><b>月令 yuèlìng · hónap ága</b> ' + bz.monthBranch.zh + ' ' + bz.monthBranch.py
      + ' · ' + bz.monthBranch.elem + ' → <b>fő qi</b> ' + bz.monthQi.zh + ' ' + bz.monthQi.py
      + ' · ' + bz.monthQi.elem + '</div>';
    h += '<div class="dm-line"><b>十神 shíshén · tíz isten</b> <span class="big">' + bz.tenGod.zh + ' '
      + bz.tenGod.py + ' · ' + bz.tenGod.hu + '</span></div>';
    h += '<div class="dm-note">' + bz.tenGod.note + '</div>';
    h += '<div class="dm-line"><b>十二长生 ' + "shí'èr chángshēng" + '</b> a nap mestere (' + dm.zh + ' '
      + dm.py + ') a havi ágon (' + bz.monthBranch.zh + ' ' + bz.monthBranch.py + '): <span class="big">'
      + bz.changSheng.zh + ' ' + bz.changSheng.py + '</span> · ' + bz.changSheng.hu + '</div>';
    h += '</div>';
    h += '<div class="sep"></div><div class="eyebrow">纳音 nàyīn · a pillérek elem-képe</div>';
    h += nayinHtml(bz);
    h += chartFoot(bz);
    return h;
  }

  // ---- Mai szerencse: 喜用 elemek/színek/irányok, 六冲/六合, 十二时辰 ----
  function luckItemsHtml(items) {
    return items.map(function (it) {
      return '<span class="lk-item"><span class="lk-elem">' + it.elem.zh + ' ' + it.elem.py + ' · ' + it.elem.hu + '</span>'
        + '<span class="lk-col">' + it.color.zh + ' ' + it.color.py + ' · ' + it.color.hu + '</span>'
        + '<span class="lk-dir">' + it.dir.zh + ' ' + it.dir.py + ' · ' + it.dir.hu + '</span></span>';
    }).join('');
  }

  function luckHtml(bz, label) {
    var l = L.luckOf(bz);
    return '<div class="eyebrow cg-title">喜用 xǐyòng · kedvező elemek (' + label + ' · ' + l.strength + ' 日主 rìzhǔ)</div>'
      + '<div class="lk"><div class="lk-row"><span class="lk-lab ok">Kedvező</span><span class="lk-list">'
      + luckItemsHtml(l.lucky) + '</span></div>'
      + '<div class="lk-row"><span class="lk-lab no">Kerülendő</span><span class="lk-list">'
      + luckItemsHtml(l.avoid) + '</span></div></div>';
  }

  function hoursHtml(bz) {
    return '<div class="hours">' + L.luckyHours(bz).map(function (h) {
      return '<div class="hour' + (h.lucky ? ' ok' : ' no') + '"><div class="h-z">' + h.zh + ' ' + h.py
        + '<span class="h-mark">' + (h.lucky ? MARK_GOOD : MARK_BAD) + '</span></div>'
        + '<div class="h-h">' + h.hour.zh + ' ' + h.hour.py + '</div>'
        + '<div class="h-s">' + h.state.zh + ' ' + h.state.py + ' · ' + h.state.hu + '</div>'
        + (h.noble ? '<div class="h-n">' + NOBLE_TXT + '</div>' : '')
        + '<div class="h-t">' + h.span + '</div></div>';
    }).join('') + '</div>';
  }

  function luckBlock(bz, bc) {
    var h = '<div class="sep"></div><div class="eyebrow luck-title">Mai szerencse</div>';
    h += luckHtml(bz, 'a mai nap');
    if (bc) {
      var rel = L.dayRelation(bz.day.branch, bc.day.branch);
      h += '<div class="line rel">' + rel.zh + ' ' + rel.py + ' · ' + rel.hu
        + ' <span class="when">(a mai nap ' + D.branches[bz.day.branch].zh + ' a születési nap pillér '
        + D.branches[bc.day.branch].zh + ' ágán)</span></div>';
      h += luckHtml(bc, 'a születési chart');
    }
    h += '<div class="eyebrow cg-title">十二时辰 ' + "shí'èr shíchén" + ' · a mai nap órái (吉 jí · kedvező, 忌 jì · kerülendő)</div>';
    h += hoursHtml(bz);
    h += '<div class="foot">A 喜用 xǐyòng egyszerű, dokumentált szabály: a 日主 rìzhǔ ereje (saját elemének '
      + 'darabja a mérlegben) és a hiányzó elemek. Az óra kedvező (吉 jí), ha a 建除 jiànchú-száma '
      + 'kedvező (建 除 满 定 执 成 开) és emellett 贵人 guìrén pártfogó óra vagy a 喜用 elem a száza/ága. '
      + 'Mindez a naptól számolva, óra nélkül.</div>';
    return h;
  }

  function renderLunar(now) {
    var card = $('lunar');
    var lun = L.solarToLunar(now.getFullYear(), now.getMonth() + 1, now.getDate());
    if (!lun) {
      card.innerHTML = '<div class="line">A holdnaptár 1900 és 2100 között érvényes.</div>';
      return;
    }
    var month = D.months[lun.month - 1];
    var gz = L.ganzhi(lun.year);
    var cur = L.currentTerm(now);
    var nxt = L.nextTerm(now);
    var fests = L.festivals(now, 3);
    var bz = L.bazi(now);
    var monthZh = (lun.leap ? '闰' : '') + month.zh;
    var monthPy = (lun.leap ? 'rùn' : '') + month.py;
    var monthHu = (lun.leap ? 'szökő ' : '') + month.hu;
    var h = '';

    h += '<div class="eyebrow">农历 nónglì · holdnaptár</div>';
    h += '<div class="lunar-main"><span class="lunar-month">' + monthZh + '</span>'
      + '<span class="lunar-day">' + lun.day + '</span></div>';
    h += '<div class="line">' + monthZh + ' ' + monthPy + ' · ' + monthHu + ' · ' + lun.day + '. nap</div>';
    h += '<div class="line strong">' + gz.zh + ' ' + gz.py + ' · ' + cap(gz.animal.hu) + ' éve '
      + '<span class="when">' + gz.animal.zh + ' ' + gz.animal.py + ' · ' + gz.animal.hu + '</span></div>';

    if (cur || nxt) {
      h += '<div class="sep"></div><div class="eyebrow">节气 jiéqì · napforduló-szakasz</div>';
      if (cur) {
        h += '<div class="line strong">' + cur.meta.zh + ' ' + cur.meta.py + ' · ' + cur.meta.hu
          + ' <span class="when">' + shortDate(cur.date) + ' ' + shortTime(cur.date) + '</span></div>';
      }
      if (nxt) {
        h += '<div class="line">→ ' + nxt.meta.zh + ' ' + nxt.meta.py + ' · ' + nxt.meta.hu
          + ' <span class="when">' + shortDate(nxt.date) + ' ' + shortTime(nxt.date) + ' · '
          + when(daysBetween(now, nxt.date)) + '</span></div>';
      }
    }

    if (bz) { h += chartHtml(bz, '八字 bāzì · a mai nap három pillére', null); }
    if (D.birth && D.birth.chart) { h += chartHtml(D.birth.chart, D.birth.title, D.birth.hourNote); }
    if (bz) { h += luckBlock(bz, D.birth && D.birth.chart); }

    if (fests.length) {
      h += '<div class="sep"></div><div class="eyebrow">节日 jiérì · ünnepek</div><ul class="fest">';
      fests.forEach(function (f) {
        h += '<li><span class="name">' + f.zh + ' ' + f.py + ' · ' + f.hu + '</span>'
          + '<span class="when">' + shortDate(f.date) + ' · ' + when(f.days) + '</span></li>';
      });
      h += '</ul>';
    }

    if (!selfResult.ok) {
      h += '<div class="foot warn">A beépített holdnaptár-önteszt hibát jelzett: '
        + selfResult.failed.join(', ') + '</div>';
    }
    card.innerHTML = h;
  }

  // ---- mai teendők (csak olvasható: a lapon nem lehet új teendőt írni) ------
  var todoState = null;

  function todayKey(now) {
    return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  }

  function loadTodos(now) {
    var saved = store('todos');
    var key = todayKey(now);
    if (!saved || saved.date !== key) {
      var keep = (saved && Array.isArray(saved.items))
        ? saved.items.filter(function (it) { return !it.done; }) : [];
      saved = { date: key, items: keep };
      store('todos', saved);
    }
    return saved;
  }

  function renderTodos() {
    var list = $('todo-list');
    list.innerHTML = '';
    var items = (todoState && Array.isArray(todoState.items)) ? todoState.items : [];
    if (!items.length) {
      list.appendChild(el('li', 'empty', 'Még nincs teendő mára.'));
    }
    items.forEach(function (it) {
      var li = el('li', 'todo-item' + (it.done ? ' done' : ''));
      li.appendChild(el('span', 'todo-mark', it.done ? '✓' : '○'));
      li.appendChild(el('span', 'todo-text', it.text));
      list.appendChild(li);
    });
    var done = items.filter(function (i) { return i.done; }).length;
    $('todo-count').textContent = items.length ? done + '/' + items.length + ' kész' : '';
  }

  // ---- indítás -------------------------------------------------------------
  todoState = loadTodos(new Date());
  renderTodos();
  tick();

  // a Jennilla-kép: a PWA-ban helyi img/jennilla-idle.webp, az iframe-ben a közös asset
  var topLevel = true;
  try { topLevel = window.self === window.top; } catch (e) { topLevel = false; }
  var dino = $('dino-img');
  if (dino) {
    var dinoFailed = function () {
      if (dino.getAttribute('src') !== DINO_FALLBACK) { dino.setAttribute('src', DINO_FALLBACK); return; }
      if (dino.parentNode) { dino.parentNode.style.display = 'none'; }
    };
    dino.addEventListener('error', dinoFailed);
    if (dino.complete && !dino.naturalWidth) { dinoFailed(); }
  }

  // A service worker csak a saját (GitHub Pages) PWA-ban kell: a Jenny App iframe-jében
  // (opaque origin) nem lehet és nem is kell regisztrálni.
  if (topLevel && 'serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
    });
  }
})();
