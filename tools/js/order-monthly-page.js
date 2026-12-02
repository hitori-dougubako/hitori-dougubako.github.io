/* 注文CSVの月別集計：画面の動き（集計は monthly.js。外部には何も送りません） */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var rows = [], last = null, fileName = 'orders';
  var SELECTS = ['dateCol', 'amountCol', 'idCol', 'statusCol'];
  var GUESS = {
    dateCol: /注文日|日時|日付|購入日|created at|date/i,
    amountCol: /合計金額|小計|金額|売上|total|amount|price/i,
    idCol: /注文番号|注文id|注文ＩＤ|order|^name$|受注番号/i,
    statusCol: /状態|状況|ステータス|status/i
  };

  function el(tag, text, cls) { var e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }
  function yen(n) { return n.toLocaleString('ja-JP'); }

  function setupSelects() {
    var head = rows[0] || [];
    SELECTS.forEach(function (id) {
      var s = $(id);
      s.textContent = '';
      if (id === 'statusCol') s.appendChild(new Option('使わない', '-1'));
      head.forEach(function (h, i) { s.appendChild(new Option(h || '（' + (i + 1) + '列目）', String(i))); });
      var found = head.findIndex(function (h) { return GUESS[id].test(h); });
      if (found >= 0) s.value = String(found); else if (id !== 'statusCol') s.value = '0';
      s.disabled = false;
    });
  }

  function run() {
    if (rows.length < 2) return;
    var words = $('words').value.split(/[、,，]/).map(function (w) { return w.trim(); }).filter(Boolean);
    last = Monthly.summarize(rows, {
      dateCol: Number($('dateCol').value), amountCol: Number($('amountCol').value),
      idCol: Number($('idCol').value), statusCol: Number($('statusCol').value), cancelWords: words
    });
    var table = $('result');
    table.textContent = '';
    var data = Monthly.toRows(last);
    data.forEach(function (r, i) {
      var tr = document.createElement('tr');
      r.forEach(function (v, j) {
        var c = el(i === 0 ? 'th' : 'td', i > 0 && j > 0 ? yen(Number(v)) : v);
        if (j > 0) c.className = 'num';
        tr.appendChild(c);
      });
      table.appendChild(tr);
    });
    $('summary').textContent = (rows.length - 1) + '行を読みました。キャンセルとして除いた行：' + last.cancelled + '行　／　集計に入れなかった行：' + last.skipped.length + '行';
    var sk = $('skipped');
    sk.textContent = '';
    if (last.skipped.length) {
      sk.appendChild(el('p', '集計に入れなかった行（CSVの行番号と理由。最初の20件）', 'warn'));
      var ul = el('ul', undefined, 'note');
      last.skipped.slice(0, 20).forEach(function (s) { ul.appendChild(el('li', s.line + '行目：' + s.reason)); });
      sk.appendChild(ul);
    }
    $('save').disabled = last.months.length === 0;
  }

  $('file').addEventListener('change', function (e) {
    var f = e.target.files[0];
    if (!f) return;
    fileName = f.name.replace(/\.[^.]*$/, '') || 'orders';
    var reader = new FileReader();  // ファイルはブラウザの中で読むだけ
    reader.onload = function () {
      var r = CsvLib.decode(new Uint8Array(reader.result), 'auto');
      rows = CsvLib.parse(r.text);
      $('info').textContent = '文字コード：' + r.encoding + '　／　' + rows.length + '行（見出しを含む）';
      setupSelects();
      run();
    };
    reader.readAsArrayBuffer(f);
  });
  SELECTS.forEach(function (id) { $(id).addEventListener('change', run); });
  $('words').addEventListener('input', run);
  $('save').addEventListener('click', function () {
    if (!last) return;
    var csv = CsvLib.stringify(Monthly.toRows(last), true);
    var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));  // ブラウザの中だけで作るファイル
    var a = document.createElement('a');
    a.href = url; a.download = fileName + '_月別集計.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
})();
