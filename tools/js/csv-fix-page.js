/* CSVの文字化け直しと列の抜き出し：画面の動き（外部には何も送りません） */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var bytes = null, rows = [], fileName = 'data.csv';

  function el(tag, text, cls) { var e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }

  function load() {
    if (!bytes) return;
    var r = CsvLib.decode(bytes, $('enc').value);
    rows = CsvLib.parse(r.text);
    var width = rows.reduce(function (n, x) { return Math.max(n, x.length); }, 0);
    $('info').textContent = '文字コード：' + r.encoding + '　／　' + rows.length + '行（見出しを含む）・' + width + '列';
    var cols = $('cols');
    cols.textContent = '';
    var head = rows[0] || [];
    for (var i = 0; i < width; i++) {
      var lab = el('label');
      var cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = true; cb.value = i; cb.addEventListener('change', preview);
      lab.appendChild(cb);
      lab.appendChild(document.createTextNode(head[i] !== undefined && head[i] !== '' ? head[i] : '（' + (i + 1) + '列目）'));
      cols.appendChild(lab);
    }
    ['all', 'none', 'save'].forEach(function (id) { $(id).disabled = rows.length === 0; });
    preview();
  }

  function selected() {
    return Array.prototype.filter.call($('cols').querySelectorAll('input'), function (c) { return c.checked; })
      .map(function (c) { return Number(c.value); });
  }

  function preview() {
    var t = $('preview');
    t.textContent = '';
    var cols = selected();
    $('save').disabled = cols.length === 0 || rows.length === 0;
    var data = CsvLib.selectColumns(rows.slice(0, 51), cols);
    data.forEach(function (r, i) {
      var tr = document.createElement('tr');
      r.forEach(function (v) { tr.appendChild(el(i === 0 ? 'th' : 'td', v)); });
      t.appendChild(tr);
    });
    $('previewNote').textContent = rows.length > 51 ? '最初の50行を表示しています（保存するときは全部の行が入ります）。' : '全部の行を表示しています。';
  }

  $('file').addEventListener('change', function (e) {
    var f = e.target.files[0];
    if (!f) return;
    fileName = f.name.replace(/\.[^.]*$/, '') || 'data';
    var reader = new FileReader();  // ファイルはブラウザの中で読むだけ
    reader.onload = function () { bytes = new Uint8Array(reader.result); load(); };
    reader.readAsArrayBuffer(f);
  });
  $('enc').addEventListener('change', load);
  $('all').addEventListener('click', function () { $('cols').querySelectorAll('input').forEach(function (c) { c.checked = true; }); preview(); });
  $('none').addEventListener('click', function () { $('cols').querySelectorAll('input').forEach(function (c) { c.checked = false; }); preview(); });
  $('save').addEventListener('click', function () {
    var csv = CsvLib.stringify(CsvLib.selectColumns(rows, selected()), true);
    var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));  // ブラウザの中だけで作るファイル
    var a = document.createElement('a');
    a.href = url; a.download = fileName + '_変換済み.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
})();
