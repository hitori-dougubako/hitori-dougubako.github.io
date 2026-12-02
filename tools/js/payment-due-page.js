/* 支払期限の計算：画面の動き（計算は paydue.js。外部には何も送りません） */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var WEEK = ['日', '月', '火', '水', '木', '金', '土'];
  var holidays = null;

  function fmt(d) { return d.y + '年' + d.m + '月' + d.d + '日（' + WEEK[PayDue.weekday(d)] + '）'; }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }

  function render() {
    var out = $('out');
    out.textContent = '';
    var v = $('base').value;
    if (!v) { out.appendChild(el('p', '請求日を入れると、ここに表示されます。', 'note')); return; }
    var p = v.split('-').map(Number);
    var num = function (x) { return x === 'end' ? 'end' : Number(x); };
    var r = PayDue.compute({
      base: { y: p[0], m: p[1], d: p[2] }, closing: num($('closing').value), monthOffset: Number($('offset').value),
      payDay: num($('payday').value), adjust: $('adjust').value, holidays: holidays, yearEnd: $('yearend').checked
    });
    out.appendChild(el('p', fmt(r.due), 'big'));
    out.appendChild(el('p', '締め日：' + fmt(r.closingDate) + '　／　条件どおりの支払日：' + fmt(r.rawDue), 'note'));
    if (r.moved.length) {
      out.appendChild(el('p', '休みの日を飛ばしました：' + r.moved.map(function (m) { return m.date.m + '/' + m.date.d + '（' + m.reason + '）'; }).join('、'), 'note'));
    }
    r.warnings.forEach(function (w) { out.appendChild(el('p', w, 'warn')); });
    if (!holidays) out.appendChild(el('p', '祝日のデータを読み込めなかったため、土日だけで計算しています。', 'warn'));
  }

  ['base', 'closing', 'offset', 'payday', 'adjust', 'yearend'].forEach(function (id) {
    $(id).addEventListener('change', render);
    $(id).addEventListener('input', render);
  });

  // 同じサイトの中にある祝日CSVを読む（外部には通信しない）
  fetch('../data/holidays-2026-2027.csv').then(function (res) {
    if (!res.ok) throw new Error(res.status);
    return res.text();
  }).then(function (text) {
    holidays = PayDue.parseHolidays(text);
    if (holidays.years.length) $('hrange').textContent = holidays.years[0] + '〜' + holidays.years[holidays.years.length - 1] + '年';
  }).catch(function () { holidays = null; }).then(render);

  var t = new Date();
  $('base').value = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
})();
