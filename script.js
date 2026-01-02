/* script.js - DÖNÜŞTÜR DOLABI
   Tam çalışan, temiz bir sürüm:
   - urunler.json + localStorage birleşimi
   - sepete ekle, miktar yönetimi, toplam hesaplama
   - urun-detay sayfası, urun-ekle sayfası
   - custom alert dialog ile uyumlu
*/

/* ===================================================
   KÜÇÜK YARDIMCI FONKSİYONLAR
   =================================================== */

// Güvenli fiyat -> sayı çevirici
function fiyatiSayiyaCevir(fiyat) {
  if (fiyat === undefined || fiyat === null) return 0;
  if (typeof fiyat === 'number') return fiyat;
  // "180 TL", "180,50 TL", "180₺" gibi formatları temizle
  const temiz = String(fiyat).replace(/[^\d.,-]/g, '').replace(',', '.');
  const n = Number(temiz);
  return isNaN(n) ? 0 : n;
}

// Sayıyı "123.45 TL" formatına getir
function fiyatiBicimlendir(sayi) {
  const num = Number(sayi) || 0;
  return num.toFixed(2) + ' TL';
}

// Custom alert (dialog) — HTML'de dialog, alert-message, confirm-buttons, alert-ok-btn, alert-cancel-btn olmalı
function showCustomAlert(message, isConfirm = false) {
  return new Promise(resolve => {
    const dialog = document.getElementById('custom-alert-dialog');
    const alertMessage = document.getElementById('alert-message');
    const confirmButtons = document.getElementById('confirm-buttons');
    const okButton = document.getElementById('alert-ok-btn');
    const cancelButton = document.getElementById('alert-cancel-btn');

    if (!dialog || !alertMessage || !okButton) {
      // Dialog yoksa fallback
      if (isConfirm) {
        const r = confirm(message);
        resolve(r);
      } else {
        alert(message);
        resolve(true);
      }
      return;
    }

    alertMessage.textContent = message;

    // Temizle / klonla önceki dinleyicileri kaldırmak için
    const newOk = okButton.cloneNode(true);
    okButton.parentNode.replaceChild(newOk, okButton);

    if (isConfirm) {
      confirmButtons.style.display = 'flex';
      const newCancel = cancelButton.cloneNode(true);
      cancelButton.parentNode.replaceChild(newCancel, cancelButton);

      newOk.textContent = 'Evet';
      newCancel.textContent = 'Hayır/İptal';

      newOk.addEventListener('click', () => { dialog.close(); resolve(true); }, { once: true });
      newCancel.addEventListener('click', () => { dialog.close(); resolve(false); }, { once: true });
    } else {
      confirmButtons.style.display = 'none';
      newOk.textContent = 'Tamam';
      newOk.addEventListener('click', () => { dialog.close(); resolve(true); }, { once: true });
    }

    dialog.showModal();
  });
}

/* ===================================================
   VERİ DÜZENLEME: ÜRÜNLER ve SEPET
   - tümUrunleri birleştir
   - sepet içindeki alanları normalize et (miktar)
   =================================================== */

// Birleştirici: tumUrunler (eski) ve urunler (yeni) varsa tek "urunler" anahtarına döker
(function unifyProductStorage() {
  try {
    const tum = JSON.parse(localStorage.getItem('tumUrunler')) || [];
    const urun = JSON.parse(localStorage.getItem('urunler')) || [];

    const birlesik = [...urun];

    tum.forEach(u => {
      if (!birlesik.some(x => x.isim === u.isim)) {
        birlesik.push(u);
      }
    });

    if (birlesik.length > 0) {
      localStorage.setItem('urunler', JSON.stringify(birlesik));
    }
    // temizlemek istiyorsan eski anahtarı sil
    localStorage.removeItem('tumUrunler');
  } catch (e) {
    console.warn('Ürün birleştirme hatası', e);
  }
})();

// Sepet içindeki tüm ürünleri normalize et: adet veya miktar varsa miktar ata, yoksa 1
(function normalizeCartStorage() {
  try {
    const sepetRaw = JSON.parse(localStorage.getItem('sepet'));
    if (Array.isArray(sepetRaw)) {
      const duzeltilmis = sepetRaw.map(u => ({
        isim: u.isim,
        aciklama: u.aciklama || '',
        fiyat: u.fiyat,
        resim: u.resim,
        miktar: Number(u.miktar ?? u.adet ?? 1)
      }));
      localStorage.setItem('sepet', JSON.stringify(duzeltilmis));
      console.log('Sepet normalize edildi:', duzeltilmis);
    }
  } catch (e) {
    console.warn('Sepet normalize hatası', e);
  }
})();

/* ===================================================
   SEPETE EKLEME
   - sepeteEkle(urun) tüm yerlerden çağrılacak
   =================================================== */
function sepeteEkle(urun) {
  try {
    if (!urun || !urun.isim) {
      console.warn('sepeteEkle: geçersiz ürün', urun);
      showCustomAlert('Ürün bilgisi eksik, sepete eklenemedi.');
      return;
    }

    // 🟢 DEĞİŞİKLİK: Kullanıcıya özel sepet kontrolü
    const aktifKullanici = JSON.parse(localStorage.getItem('girisYapanKullanici'));
    let sepet = [];
    if (aktifKullanici) {
      sepet = aktifKullanici.sepet || [];
    } else {
      sepet = JSON.parse(localStorage.getItem('sepet')) || [];
    }

    // normalize gelen urun (eğer fiyat sayısal değilse olduğu gibi bırak, gösterirken parse ederiz)
    const gelen = {
      isim: urun.isim,
      aciklama: urun.aciklama || '',
      fiyat: urun.fiyat,
      resim: urun.resim || '',
      miktar: 1
    };

    const mevcut = sepet.find(i => i.isim === gelen.isim);
    if (mevcut) {
      mevcut.miktar = Number(mevcut.miktar || 1) + 1;
    } else {
      sepet.push(gelen);
    }

    // 🟢 DEĞİŞİKLİK: Sepeti doğru yere kaydet
    if (aktifKullanici) {
      aktifKullanici.sepet = sepet;
      localStorage.setItem('girisYapanKullanici', JSON.stringify(aktifKullanici));
      
      // Ana kullanıcı listesini de güncelle (kalıcı olması için)
      const kullanicilar = JSON.parse(localStorage.getItem('kullanicilar')) || [];
      const idx = kullanicilar.findIndex(k => k.email === aktifKullanici.email);
      if (idx !== -1) {
        kullanicilar[idx].sepet = sepet;
        localStorage.setItem('kullanicilar', JSON.stringify(kullanicilar));
      }
    } else {
      localStorage.setItem('sepet', JSON.stringify(sepet));
    }

    showCustomAlert(`${gelen.isim} sepete eklendi.`);
    // Eğer kullanıcı hemen sepet sayfasındaysa yenile
    if (window.location.pathname.includes('sepet.html')) {
      sepetiYukle(); // hemen yeniden çiz
    }
  } catch (e) {
    console.error('sepeteEkle hata', e);
    showCustomAlert('Sepete eklerken hata oluştu.');
  }
}

/* ===================================================
   URUNLER SAYFASI (urunler.html)
   - urunler.json + localStorage urunler birleşimini gösterir
   =================================================== */
if (window.location.pathname.includes('urunler.html')) {
// ANA SAYFADAN KATEGORİ SEÇİLEREK GELİNDİYSE
const seciliKategori = localStorage.getItem('seciliKategori');
if (seciliKategori) {
    document.addEventListener('DOMContentLoaded', () => {
        const tum = JSON.parse(localStorage.getItem('urunler')) || [];

        // filtrele
        const filtreli = tum.filter(u => {
            if (!u.kategori) return false; // kategori yoksa gösterme
            return u.kategori.trim().toLowerCase() === seciliKategori.trim().toLowerCase();
        });

        // eşleşen varsa onları göster, yoksa boş göster
        if (filtreli.length > 0) {
            showList(filtreli);
        } else {
            showList([]); // yanlış ürün göstermesin
        }
    });

    localStorage.removeItem('seciliKategori'); // bir kez çalışsın
}


  document.addEventListener('DOMContentLoaded', () => {
    const urunlerContainer = document.querySelector('.urunler-container');
    const filtreBtns = document.querySelectorAll('.filtre-btn');
    const aramaInput = document.getElementById('aramaInput');

    // Lokal kayıtlı kullanıcı ürünleri (farklı anahtar kullanılmış olabilir)
    const kayitliUrunler = JSON.parse(localStorage.getItem('tumUrunler')) || JSON.parse(localStorage.getItem('urunler')) || [];

    // Fetch json ve birleştir
    fetch('urunler.json')
      .then(res => {
        if (!res.ok) throw new Error('urunler.json yüklenemedi');
        return res.json();
      })
      .then(jsonData => {
        const combined = [...jsonData, ...kayitliUrunler];
        // benzersizleştir
        const benzersiz = combined.filter((u, idx, self) =>
          idx === self.findIndex(t => t.isim === u.isim)
        );
        // kaydet (tek anahtar)
        localStorage.setItem('urunler', JSON.stringify(benzersiz));
        showList(benzersiz);
      })
      .catch(err => {
        console.warn('urunler.json hatası, localden yükleniyor', err);
        const fromLocal = JSON.parse(localStorage.getItem('urunler')) || [];
        showList(fromLocal);
      });

    function showList(list) {
      if (!urunlerContainer) return;
      urunlerContainer.innerHTML = '';
      if (!list || list.length === 0) {
        urunlerContainer.innerHTML = '<p>Ürün bulunamadı.</p>';
        return;
      }

      list.forEach(u => {
        const fiyatStr = fiyatiBicimlendir(fiyatiSayiyaCevir(u.fiyat));
        const div = document.createElement('div');
        div.className = 'urun-karti';
        div.innerHTML = `
          <a href="urun-detay.html?isim=${encodeURIComponent(u.isim)}">
            <img src="${u.resim || 'https://via.placeholder.com/300'}" alt="${u.isim}">
            <h3>${u.isim}</h3>
          </a>
          <p class="aciklama">${u.aciklama || ''}</p>
          <span class="fiyat">${fiyatStr}</span>
          <div class="urun-actions">
            <button class="sepet-btn" data-isim="${u.isim}">Sepete Ekle</button>
          </div>
        `;
        urunlerContainer.appendChild(div);

        const btn = div.querySelector('.sepet-btn');
        if (btn) {
          btn.addEventListener('click', () => {
            // sepete eklerken tam ürün bilgisini gönder
            sepeteEkle(u);
          });
        }
      });
    }

    // filtre butonları
    filtreBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        filtreBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const k = btn.dataset.kategori;
        const tum = JSON.parse(localStorage.getItem('urunler')) || [];
        if (!k || k === 'Tümü') showList(tum);
        else showList(tum.filter(x => (x.kategori || '').toLowerCase() === k.toLowerCase()));
      });
    });

    // arama
    if (aramaInput) {
      aramaInput.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        const tum = JSON.parse(localStorage.getItem('urunler')) || [];
        showList(tum.filter(u => u.isim.toLowerCase().includes(q) || (u.aciklama || '').toLowerCase().includes(q)));
      });
    }
  });
}

/* ===================================================
   URUN DETAY (urun-detay.html)
   =================================================== */
if (window.location.pathname.includes('urun-detay.html')) {
  document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('urun-detay');
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const isim = decodeURIComponent(params.get('isim') || '');

    const tum = JSON.parse(localStorage.getItem('urunler')) || [];
    const urun = tum.find(u => u.isim === isim);

    if (!urun) {
      container.innerHTML = '<p>Ürün bulunamadı.</p>';
      return;
    }

    const fiyatStr = fiyatiBicimlendir(fiyatiSayiyaCevir(urun.fiyat));
    const resimler = urun.tumResimler || [urun.resim || 'https://via.placeholder.com/600'];

    container.innerHTML = `
      <div class="urun-detay-grid">
        <div class="resim-galerisi">
          <img id="ana-resim" src="${resimler[0]}" alt="${urun.isim} Ana">
          <div class="kucuk-resimler-kutusu">
            ${resimler.map((r,i)=>`<img class="kucuk-resim" data-src="${r}" src="${r}" alt="${urun.isim} - ${i+1}">`).join('')}
          </div>
        </div>
        <div class="urun-bilgi">
          <h2>${urun.isim}</h2>
          <p>${urun.aciklama || ''}</p>
          <h3 class="fiyat">${fiyatStr}</h3>
          <button id="detay-sepete-ekle" class="sepet-btn">Sepete Ekle</button>
        </div>
      </div>
    `;

    // sepete ekle
    const detayBtn = document.getElementById('detay-sepete-ekle');
    if (detayBtn) detayBtn.addEventListener('click', () => sepeteEkle(urun));

    // küçük resim değişimi
    const kucuk = container.querySelectorAll('.kucuk-resim');
    const ana = container.querySelector('#ana-resim');
    kucuk.forEach(k => k.addEventListener('click', (e) => {
      const s = e.currentTarget.getAttribute('data-src');
      if (ana) ana.src = s;
    }));
  });
}

/* ===================================================
   SEPET (sepet.html)
   - sepetiYukle, miktar arttır/azalt, sil, boşalt, ödeme
   =================================================== */
if (window.location.pathname.includes('sepet.html')) {
  document.addEventListener('DOMContentLoaded', () => {
    const sepetContainer = document.getElementById('sepet-container');
    const toplamFiyatEl = document.getElementById('toplam-fiyat');
    const bosaltBtn = document.getElementById('bosalt-btn');
    const odemeBtn = document.getElementById('odeme-btn');

    if (!sepetContainer) return;

    // 🟢 YARDIMCI: Aktif sepeti getir
    function getAktifSepet() {
      const aktifKullanici = JSON.parse(localStorage.getItem('girisYapanKullanici'));
      if (aktifKullanici) {
        return aktifKullanici.sepet || [];
      }
      return JSON.parse(localStorage.getItem('sepet')) || [];
    }

    // 🟢 YARDIMCI: Aktif sepeti kaydet
    function saveAktifSepet(yeniSepet) {
      const aktifKullanici = JSON.parse(localStorage.getItem('girisYapanKullanici'));
      if (aktifKullanici) {
        aktifKullanici.sepet = yeniSepet;
        localStorage.setItem('girisYapanKullanici', JSON.stringify(aktifKullanici));
        
        const kullanicilar = JSON.parse(localStorage.getItem('kullanicilar')) || [];
        const idx = kullanicilar.findIndex(k => k.email === aktifKullanici.email);
        if (idx !== -1) {
          kullanicilar[idx].sepet = yeniSepet;
          localStorage.setItem('kullanicilar', JSON.stringify(kullanicilar));
        }
      } else {
        localStorage.setItem('sepet', JSON.stringify(yeniSepet));
      }
    }

    // sepeti yükle ve DOM'a yaz
    function sepetiYukle() {
      const sepet = getAktifSepet();
      sepetContainer.innerHTML = '';
      if (sepet.length === 0) {
        sepetContainer.innerHTML = '<p>Sepetiniz boş.</p>';
        if (toplamFiyatEl) toplamFiyatEl.innerHTML = '';
        return;
      }

      let genelToplam = 0;

      sepet.forEach((u, idx) => {
        const birim = fiyatiSayiyaCevir(u.fiyat);
        const miktar = Number(u.miktar || 1);
        const toplam = birim * miktar;
        genelToplam += toplam;

        const kart = document.createElement('div');
        kart.className = 'urun-kart'; // ürünler sayfası stillerine uyar
        kart.innerHTML = `
          <img src="${u.resim || 'https://via.placeholder.com/300'}" alt="${u.isim}">
          <h3>${u.isim}</h3>
          <p class="aciklama">${u.aciklama || ''}</p>
          <p class="fiyat">Birim Fiyatı: ${fiyatiBicimlendir(birim)}</p>

          <div style="margin-top:10px; display:flex; align-items:center; gap:8px; justify-content:center;">
            <button class="miktar-azalt-btn" data-idx="${idx}">-</button>
            <span class="miktar-goster" data-idx="${idx}">${miktar}</span>
            <button class="miktar-arttir-btn" data-idx="${idx}">+</button>
          </div>

          <p style="margin-top:8px;">Toplam: <strong>${fiyatiBicimlendir(toplam)}</strong></p>

          <div style="margin-top:10px; text-align:center;">
            <button class="kaldir-btn" data-idx="${idx}">Kaldır</button>
          </div>
        `;
        sepetContainer.appendChild(kart);
      });

      if (toplamFiyatEl) toplamFiyatEl.innerHTML = `<h3>Sepet Toplamı: ${fiyatiBicimlendir(genelToplam)}</h3>`;

      // butonları bağla
      document.querySelectorAll('.miktar-arttir-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.idx);
          const sepetNow = getAktifSepet();
          if (!sepetNow[i]) return;
          sepetNow[i].miktar = Number(sepetNow[i].miktar || 1) + 1;
          saveAktifSepet(sepetNow);
          sepetiYukle();
        });
      });

      document.querySelectorAll('.miktar-azalt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.idx);
          const sepetNow = getAktifSepet();
          if (!sepetNow[i]) return;
          const yeni = Number(sepetNow[i].miktar || 1) - 1;
          if (yeni <= 0) sepetNow.splice(i, 1);
          else sepetNow[i].miktar = yeni;
          saveAktifSepet(sepetNow);
          sepetiYukle();
        });
      });

      document.querySelectorAll('.kaldir-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const i = Number(e.currentTarget.dataset.idx);
          const confirmed = await showCustomAlert('Bu ürünü sepetten tamamen kaldırmak istediğinize emin misiniz?', true);
          if (!confirmed) return;
          const sepetNow = getAktifSepet();
          sepetNow.splice(i, 1);
          saveAktifSepet(sepetNow);
          sepetiYukle();
        });
      });
    }

    // sepette boşalt butonu
    if (bosaltBtn) {
      bosaltBtn.addEventListener('click', async () => {
        const confirmed = await showCustomAlert('Sepeti tamamen boşaltmak istiyor musunuz?', true);
        if (confirmed) {
          saveAktifSepet([]); // Boş dizi kaydet
          sepetiYukle();
        }
      });
    }

    // ödeme butonu (demo)
    if (odemeBtn) {
      odemeBtn.addEventListener('click', () => {
        const sepetNow = getAktifSepet();
        if (!sepetNow.length) {
          showCustomAlert('Ödeme yapmak için sepetinizde ürün bulunmuyor.');
          return;
        }
        const toplam = document.getElementById('toplam-fiyat')?.textContent || '';
        showCustomAlert(`Ödeme sayfasına yönlendiriliyorsunuz. ${toplam}`);
      });
    }

    // İlk yükleme
    sepetiYukle();
  });
}

/* ===================================================
   URUN EKLE (urun-ekle.html)
   =================================================== */
// ÜRÜN EKLEME SAYFASI
if (window.location.pathname.includes('urun-ekle.html')) {
  document.addEventListener('DOMContentLoaded', () => {

    const urunForm = document.getElementById('urunForm');
    if (!urunForm) return;

    urunForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const isim = document.getElementById('urunIsim').value.trim();
      const aciklama = document.getElementById('urunAciklama').value.trim();
      const fiyat = document.getElementById('urunFiyat').value.trim();
      const kategori = document.getElementById('urunKategori').value.trim();
      const resim = document.getElementById('urunResim').value.trim();

      if (!isim || !aciklama || !fiyat || !kategori || !resim) {
        showCustomAlert("Lütfen tüm alanları doldurun!");
        return;
      }

      // Giriş yapan kullanıcı
      const girisYapanKullanici = JSON.parse(localStorage.getItem("girisYapanKullanici"));
      if (!girisYapanKullanici) {
        showCustomAlert("Ürün eklemek için giriş yapmalısınız!");
        return;
      }

      // Yeni ürün objesi
      const yeniUrun = {
        isim,
        aciklama,
        fiyat: fiyat + " TL",
        kategori,
        resim,
        ekleyen: girisYapanKullanici.email,
        eklenmeTarihi: new Date().toISOString()
      };

      // Tüm ürünler
      let tumUrunler = JSON.parse(localStorage.getItem("urunler")) || [];

      // Aynı isimde ürün var mı? (Engelle)
      if (tumUrunler.some(u => u.isim === isim)) {
        showCustomAlert("Bu isimde bir ürün zaten var, lütfen farklı isim kullanın.");
        return;
      }

      // Yeni ürünü ekle
      tumUrunler.push(yeniUrun);
      localStorage.setItem("urunler", JSON.stringify(tumUrunler));

      showCustomAlert("Ürün başarıyla eklendi!");
      urunForm.reset();
    });
  });
}

/* ===================================================
   Genel küçük güvenlik: birden fazla script yüklenirse çakışmayı önle
   (aynı dosyanın tekrar eklenmesi durumunda globaller karışmasın)
   =================================================== */
window.__DONUSTUR_DOLABI_SCRIPT_LOADED = true;
/* ===================================================
   ANASAYFADA ÜRÜNLERİ GÖSTER
   =================================================== */
if (window.location.pathname.includes('index.html') || window.location.pathname === '/' ) {
  document.addEventListener('DOMContentLoaded', () => {

    const listeAlan = document.getElementById('anasayfaUrunListesi');
    if (!listeAlan) return;

    // Tüm ürünleri al (json + kullanıcı ürünleri birleşmiş)
    const tumUrunler = JSON.parse(localStorage.getItem('urunler')) || [];

    // Son 6 ürünü göster (yeni eklenenler)
    const gosterilecek = tumUrunler.slice(-6).reverse();

    if (gosterilecek.length === 0) {
      listeAlan.innerHTML = "<p>Henüz ürün eklenmemiş.</p>";
      return;
    }

    gosterilecek.forEach(u => {
      const fiyatStr = fiyatiBicimlendir(fiyatiSayiyaCevir(u.fiyat));

      const div = document.createElement('div');
      div.className = "urun-karti";
      div.innerHTML = `
        <a href="urun-detay.html?isim=${encodeURIComponent(u.isim)}">
          <img src="${u.resim || 'https://via.placeholder.com/300'}" alt="${u.isim}">
          <h3>${u.isim}</h3>
        </a>
        <span class="fiyat">${fiyatStr}</span>
      `;

      listeAlan.appendChild(div);
    });
  });
}
