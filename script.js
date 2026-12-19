(function () {
  var $ = function (id) { return document.getElementById(id); };
  var data = null;
  var photoData = null;
  var MAX_SIDE = 1400;
  var SONG_HOSTS = ['open.spotify.com', 'spotify.link', 'spotify.app.link', 'music.youtube.com',
                    'youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'];

  if (!window.API_URL) {
    showLoadError(new Error('API_URL di config.js belum diisi.'));
  } else {
    fetch(window.API_URL)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || d.error || !d.divisions) throw new Error((d && d.error) || 'Data tidak lengkap.');
        init(d);
      })
      .catch(showLoadError);
  }

  function showLoadError(e) {
    $('loading').hidden = true;
    var box = $('loadError');
    box.textContent = 'Form gagal dimuat. Muat ulang halaman, atau hubungi admin kalau masih gagal. ' + (e && e.message ? '(' + e.message + ')' : '');
    box.hidden = false;
  }

  function init(d) {
    data = d;
    $('event').textContent = d.event.replace(' - ', ' – ');
    var sel = $('division');
    d.divisions.forEach(function (div) {
      var o = document.createElement('option');
      o.value = div.name; o.textContent = div.name;
      sel.appendChild(o);
    });
    $('codeField').hidden = !d.needCode;
    $('quote').maxLength = d.maxQuote;
    updateCount();
    $('loading').hidden = true;
    $('form').hidden = false;
  }

  $('division').addEventListener('change', function () {
    var nameSel = $('name');
    nameSel.innerHTML = '';
    var div = data.divisions.filter(function (x) { return x.name === $('division').value; })[0];
    if (!div) {
      nameSel.innerHTML = '<option value="">Pilih divisi dulu</option>';
      nameSel.disabled = true;
      return;
    }
    var first = document.createElement('option');
    first.value = ''; first.textContent = 'Pilih nama';
    nameSel.appendChild(first);
    div.members.forEach(function (m) {
      var o = document.createElement('option');
      o.value = m.name;
      o.textContent = m.role === 'Anggota' ? m.name : m.name + ' (' + m.role + ')';
      nameSel.appendChild(o);
    });
    nameSel.disabled = false;
  });

  function updateCount() {
    var n = $('quote').value.length;
    var c = $('count');
    c.textContent = n + ' / ' + (data ? data.maxQuote : 280);
    c.classList.toggle('over', data && n > data.maxQuote);
  }
  $('quote').addEventListener('input', updateCount);

  $('photo').addEventListener('change', function (ev) {
    var file = ev.target.files && ev.target.files[0];
    photoData = null;
    $('frame').classList.remove('filled');
    if (!file) return;
    if (!/^image\//.test(file.type)) { setStatus('File harus berupa gambar.', 'err'); return; }
    setStatus('Memproses foto...', 'busy');
    resize(file).then(function (url) {
      photoData = url;
      $('preview').src = url;
      $('frame').classList.add('filled');
      $('photoName').textContent = file.name;
      $('photoBtn').textContent = 'Ganti foto';
      setStatus('', '');
    }).catch(function () {
      setStatus('Foto tidak bisa dibaca. Coba foto lain berformat JPG atau PNG.', 'err');
    });
  });

  function resize(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var s = Math.min(1, MAX_SIDE / Math.max(w, h));
        w = Math.round(w * s); h = Math.round(h * s);
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('img')); };
      img.src = url;
    });
  }

  function setStatus(msg, kind) {
    var s = $('status');
    s.textContent = msg;
    s.className = 'status' + (kind ? ' ' + kind : '');
  }

  function songOk(raw) {
    var u = String(raw || '').trim();
    if (!u) return 'Link lagu belum diisi.';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    var m = u.match(/^https?:\/\/([^\/?#:]+)/i);
    var host = m ? m[1].toLowerCase() : '';
    if (SONG_HOSTS.indexOf(host) === -1) return 'Link lagu harus dari Spotify, YouTube Music, atau YouTube.';
    return '';
  }

  function igOk(raw) {
    var v = String(raw || '').trim()
      .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
      .replace(/[\/?#].*$/, '')
      .replace(/^@/, '');
    if (!v) return 'Username Instagram belum diisi.';
    if (!/^[A-Za-z0-9._]{1,30}$/.test(v)) return 'Username Instagram tidak valid.';
    return '';
  }

  $('form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var division = $('division').value, name = $('name').value;
    var song = $('song').value.trim(), quote = $('quote').value.trim();
    var instagram = $('instagram').value.trim();
    var err = '';
    if (!division) err = 'Pilih divisi dulu.';
    else if (!name) err = 'Pilih namamu.';
    else if (data.needCode && !$('code').value.trim()) err = 'Isi kode panitia.';
    else if (!photoData) err = 'Unggah fotomu dulu.';
    else if ((err = igOk(instagram))) { }
    else if ((err = songOk(song))) { }
    else if (!quote) err = 'Tulis kata-kata motivasinya dulu.';
    else if (quote.length > data.maxQuote) err = 'Kata-kata motivasi terlalu panjang.';
    if (err) { setStatus(err, 'err'); return; }

    var btn = $('submit');
    btn.disabled = true;
    setStatus('Mengirim, tunggu sebentar...', 'busy');

    fetch(window.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        division: division,
        name: name,
        code: $('code').value,
        song: song,
        instagram: instagram,
        quote: quote,
        photo: { mime: 'image/jpeg', data: photoData.split(',')[1] }
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || 'Gagal mengirim.');
        btn.disabled = false;
        setStatus('', '');
        $('thanksName').textContent = name.split(' ')[0];
        $('thanksNote').textContent = res.updated ? 'Datamu sebelumnya sudah diperbarui.' : 'Datamu sudah masuk.';
        $('form').hidden = true;
        $('thanks').classList.add('show');
        window.scrollTo(0, 0);
      })
      .catch(function (e) {
        btn.disabled = false;
        var msg = e instanceof TypeError ? 'Koneksi gagal. Cek internet lalu coba kirim lagi.' : (e.message || 'Gagal mengirim.');
        setStatus(msg, 'err');
      });
  });

  $('again').addEventListener('click', function () {
    $('thanks').classList.remove('show');
    $('form').hidden = false;
    setStatus('', '');
  });
})();
