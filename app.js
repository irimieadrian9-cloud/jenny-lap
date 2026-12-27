/* Jenny-lap – óra, dátum, kínai holdnaptár és BaZi, mai teendők, jegyzet,
   Jenny-nek írt üzenet. Minden a telefon localStorage-ában marad. */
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

  function pillarHtml(label, p, extra) {
    return '<div class="pillar' + extra + '"><div class="p-lab">' + label + '</div>'
      + '<div class="p-zh">' + p.zh + '</div><div class="p-py">' + p.py + '</div></div>';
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

    if (bz) {
      var dm = bz.dayMaster;
      var dmHu = (dm.pol === 'jin' ? 'jin' : 'jang') + ' ' + dm.elem + ' ('
        + (dm.pol === 'jin' ? 'yin' : 'yang') + ' ' + D.elemEn[dm.elem] + ')';
      h += '<div class="sep"></div><div class="eyebrow">八字 bāzì · négy pillér · a mai nap</div>';
      h += '<div class="pillars">'
        + pillarHtml('年柱 niánzhù · év', bz.year, '')
        + pillarHtml('月柱 yuèzhù · hónap', bz.month, '')
        + pillarHtml('日柱 rìzhù · nap', bz.day, ' day') + '</div>';
      h += '<div class="dm">';
      h += '<div class="dm-line"><b>日主 rìzhǔ · nap mestere</b> <span class="big">' + dm.zh + ' ' + dm.py
        + '</span> · ' + dmHu + '</div>';
      h += '<div class="dm-line"><b>月令 yuèlìng · hónap ága</b> ' + bz.monthBranch.zh + ' ' + bz.monthBranch.py
        + ' · ' + bz.monthBranch.elem + ' → <b>fő qi</b> ' + bz.monthQi.zh + ' ' + bz.monthQi.py
        + ' · ' + bz.monthQi.elem + '</div>';
      h += '<div class="dm-line"><b>十神 shíshén · tíz isten</b> <span class="big">' + bz.tenGod.zh + ' '
        + bz.tenGod.py + ' · ' + bz.tenGod.hu + '</span></div>';
      h += '<div class="dm-note">' + bz.tenGod.note + '</div>';
      h += '<div class="foot">' + bz.month.zh + ' ' + bz.month.py + ' hónap: ' + bz.jie.meta.zh + ' '
        + bz.jie.meta.py + ' · ' + shortDate(bz.jie.date) + ' ' + shortTime(bz.jie.date) + ' óta · '
        + bz.year.zh + ' ' + bz.year.py + ' év: ' + bz.lichun.meta.zh + ' ' + bz.lichun.meta.py + ' · '
        + shortDate(bz.lichun.date) + ' óta.</div>';
      h += '<div class="foot">A naptári nap három pillére: az év 立春 lìchūn-tól, a hónap a jieqi-határoktól, '
        + 'a nap éjféltől vált. A születési négy pillérhez dátum és óra kellene.</div>';
      h += '</div>';
    }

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

  // ---- mai teendők ---------------------------------------------------------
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

  function saveTodos() { store('todos', todoState); }

  function renderTodos() {
    var list = $('todo-list');
    list.innerHTML = '';
    var items = todoState.items;
    if (!items.length) {
      list.appendChild(el('li', 'empty', 'Még nincs teendő mára.'));
    }
    items.forEach(function (it) {
      var li = el('li', 'todo-item' + (it.done ? ' done' : ''));
      var chk = el('button', 'todo-check', '✓');
      chk.type = 'button';
      chk.setAttribute('aria-label', it.done ? 'Kész – visszateszem' : 'Kész');
      chk.addEventListener('click', function () {
        it.done = !it.done;
        saveTodos();
        renderTodos();
      });
      var txt = el('span', 'todo-text', it.text);
      var del = el('button', 'todo-del', '×');
      del.type = 'button';
      del.setAttribute('aria-label', 'Törlés');
      del.addEventListener('click', function () {
        todoState.items = todoState.items.filter(function (x) { return x !== it; });
        saveTodos();
        renderTodos();
      });
      li.appendChild(chk);
      li.appendChild(txt);
      li.appendChild(del);
      list.appendChild(li);
    });
    var done = items.filter(function (i) { return i.done; }).length;
    $('todo-count').textContent = items.length ? done + '/' + items.length + ' kész' : '';
  }

  function addTodo() {
    var input = $('todo-input');
    var text = input.value.trim();
    if (!text) { input.focus(); return; }
    todoState.items.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: text, done: false });
    input.value = '';
    saveTodos();
    renderTodos();
    input.focus();
  }

  $('todo-add').addEventListener('click', addTodo);
  $('todo-input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); addTodo(); }
  });

  // ---- jegyzet és üzenet ---------------------------------------------------
  function bindTextarea(areaId, key, stateId) {
    var area = $(areaId);
    var saved = store(key);
    if (typeof saved === 'string') { area.value = saved; }
    if (area.value) { $(stateId).textContent = 'mentve'; }
    var timer = null;
    area.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var ok = store(key, area.value);
        $(stateId).textContent = ok ? 'mentve · ' + shortTime(new Date()) : 'a mentés nem sikerült';
      }, 400);
    });
  }

  bindTextarea('note', 'note', 'note-state');
  bindTextarea('msg', 'msg', 'msg-state');

  // ---- indítás -------------------------------------------------------------
  todoState = loadTodos(new Date());
  renderTodos();
  tick();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
