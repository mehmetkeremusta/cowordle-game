# ROADMAP.md — Canlı Çok Oyunculu Wordle Yol Haritası (MVP & Faz Planı)

> **Geliştirme Stratejisi**: Bu belge, projeyi Andrej Karpathy'nin *Goal-Driven Execution* ve *Simplicity First* prensiplerine göre teknik yapılabilirlik sırasına koyan, aşamalı ve doğrulanabilir MVP geliştirme planıdır.

---

## 🎯 MVP Stratejisi ve Geliştirme Felsefesi
* **Aşamalı Teslimat (Incremental Delivery):** Her faz bağımsız olarak çalışır, test edilebilir ve ölçülebilir bir çıktı üretir.
* **Önce Çekirdek, Sonra Çok Oyunculu:** Önce kelime motoru ve tekil tahta mükemmelleştirilir; ardından gerçek zamanlı WebSocket ağı üzerine inşa edilir.
* **Sıfır Sürtünme:** Kullanıcıyı bekletmeyen, kayıt istemeyen ve doğrudan aksiyona geçiren Jobs-to-be-Done akışı korunur.

---

## 🗺️ Faz 1: Temel Monorepo Altyapısı & Çift Yönlü İskelet
**Hedef:** Node.js backend ve React frontend ortamlarının kurulması; ilk WebSocket el sıkışmasının (handshake) doğrulanması.

- [x] **1.1 Monorepo Kurulumu:**
  - Kök dizinde `/server` ve `/client` klasörlerinin açılması.
  - TypeScript, ESLint ve paket yöneticisi yapılandırmaları.
- [x] **1.2 Backend Çekirdeği (`server`):**
  - Express HTTP sunucusu ve `Socket.io` yapılandırması (`PORT: 3001`).
  - CORS ayarları ve temel `/health` endpoint'i.
- [x] **1.3 Frontend Çekirdeği (`client`):**
  - Vite + React 18 + TypeScript kurulumu (`PORT: 5173`).
  - Tasarım sistemi değişkenleri (Slate-900 arka plan, Emerald-500, Amber-500, Slate-700 renkleri).
- [x] **1.4 İletişim Doğrulaması:**
  - İstemci ile sunucu arasında temel `ping` / `pong` WebSocket bağlantısının test edilmesi (<10ms).

---

## 🧠 Faz 2: Anti-Cheat Sözlük & Kelime Doğrulama Motoru
**Hedef:** 5 harfli Türkçe ve İngilizce kelimelerin $O(1)$ hızında doğrulanması ve iki geçişli (two-pass) renk motorunun yazılması.

- [x] **2.1 Kelime Havuzlarının Hazırlanması:**
  - `valid_words_en.json` & `target_words_en.json` (Doğrulanmış 5 harfli İngilizce listeler).
  - `valid_words_tr.json` & `target_words_tr.json` (TDK uyumlu 5 harfli Türkçe listeler).
- [x] **2.2 In-Memory Sözlük Servisi (`DictionaryEngine`):**
  - Kelimelerin sunucu açılışında `Set<string>` içine yüklenmesi.
  - Büyük/küçük harf ve Türkçe karakter normalizasyonu (`İ/I`, `Ğ`, `Ü`, `Ş`, `Ö`, `Ç`).
- [x] **2.3 İki Geçişli Renk Algoritması (`WordleValidator`):**
  - 1. Geçiş: Tam eşleşen harflere `correct` (🟩) atanması.
  - 2. Geçiş: Kalan harflere `present` (🟨) veya `absent` (⬛) atanması (tekrar eden harf kuralı güvenliği).
- [x] **2.4 Birim Testleri:**
  - Çift harfli kelimeler (örn: "SPEED", "KAZAN") ve geçersiz kelime senaryolarının test edilmesi.

---

## 🕹️ Faz 3: Tek Oyunculu "Günün Kelimesi" & Temel Tahta Arayüzü
**Hedef:** 6x5 oyun tahtası, sanal/fiziksel klavye, mikro-animasyonlar ve süresiz tekil modun tamamlanması.

- [x] **3.1 6x5 Grid & Tile Bileşenleri:**
  - Harf girişi `pop` ölçekleme animasyonu.
  - Satır gönderildiğinde 3D `flip` kart dönüş animasyonu (100ms kademeli).
  - Hatalı kelimede yatay `shake` titreme efekti.
- [x] **3.2 Sanal & Fiziksel Klavye Entegrasyonu:**
  - Fiziksel tuş basımları (Harfler, Enter, Backspace) dinleyicisi.
  - Sanal klavye tuşlarında en yüksek öncelikli renk durumlarının (Yeşil > Sarı > Gri) reaktif güncellenmesi.
- [x] **3.3 Web Audio Efektleri:**
  - Tuş tıklama (`pop`), satır çevrilme (`flip`), hata (`shake`) ve galibiyet melodisi.
  - Arayüzde ses açma/kapama (mute) butonu.
- [x] **3.4 Günün Kelimesi Mantığı:**
  - Güne özel değişen deterministik kelime seçimi.
  - Süresiz oyun deneyimi ve LocalStorage üzerinde günlük kazanma/tamamlama istatistikleri.

---

## 🌐 Faz 4: Lobi & Oda Yönetim Motoru (Multiplayer Rooms)
**Hedef:** 8 kişilik Public/Private oda mekanizması, Host yönetimi ve auto-reconnect altyapısı.

- [x] **4.1 Oda Modeli & Bellek Durumu (`RoomManager`):**
  - 6 haneli oda kodu üretimi (`WDL-842`).
  - Maksimum 8 oyuncu sınırı ve Host rolü ataması.
  - Oda durum makinesi: `LOBBY` ➔ `PLAYING` ➔ `ROUND_END` ➔ `MATCH_END`.
- [x] **4.2 Lobi Olayları (Socket Events):**
  - `create_room`, `join_room`, `leave_room` olaylarının kodlanması.
  - Aktif public odaları listeleyen `get_public_rooms` yayını.
- [x] **4.3 Bağlantı Kurtarma (Session Token & Reconnect):**
  - İstemciye geçici `sessionToken` verilmesi; sayfa yenilendiğinde odaya ve tahtaya anında geri bağlanma.
- [x] **4.4 Zombi Oda Temizliği:**
  - 10 dakika boyunca boş kalan veya hareketsiz odaların bellekten otomatik temizlenmesi (GC).

---

## ⚔️ Faz 5: Canlı Çok Oyunculu Maç Döngüsü & Matris Senkronizasyonu
**Hedef:** 5 tur x 90 saniye oyun döngüsü, canlı rakip mini matrisleri ve stratejik puanlama sistemi.

- [x] **5.1 5 Turluk Oyun Döngüsü & Zamanlayıcı:**
  - Host "Oyunu Başlat" butonuna bastığında 1. turun başlaması.
  - Sunucu taraflı 90 saniyelik senkron sayaç (`time_tick` ve `game_started` olayları).
- [x] **5.2 Canlı Rakip Mini Matrisleri (Anti-Cheat Mirrored Grids):**
  - Oyuncu bir satır gönderdiğinde, sunucunun rakiplere yalnızca renk dizisini (`opponent_guess: [🟩, ⬛, 🟨, ⬛, 🟩]`) yayınlaması.
  - İstemcide diğer oyuncuların mini 6x5 ızgaralarında renklerin anlık (<100ms) güncellenmesi (harfler gizli).
- [x] **5.3 Stratejik Sıralama & Puanlama:**
  - 1. Kriter: Daha az denemede doğru tahmin eden.
  - 2. Kriter: Deneme sayısı eşitse daha erken bitiren (Timestamp).
  - Puan dağıtımı: 1.: 100p, 2.: 75p, 3.: 50p, 4.+: 25p, bilemeyen: 0p.
- [x] **5.4 Tur Sonu ve Şampiyonluk Ekranı:**
  - 90 saniye bittiğinde veya herkes bildiğinde kelimenin ifşası (`round_ended`).
  - 5 turun sonunda kümülatif skorla şampiyonun ilan edilmesi, konfeti efekti ve lobiye dönüş butonu.

---

## 🎨 Faz 6: JTBD Onboarding, Dil Desteği & UI/UX Cilası
**Hedef:** Sıfır sürtünmeli karşılama sayfası, akıcı tema, Türkçe/İngilizce desteği ve mobil uyum.

- [x] **6.1 Jobs-to-be-Done Onboarding Sayfası:**
  - Sade ve şık karşılama kartları: "Hızlı Özel Oda Kur", "Açık Odalara Göz At", "Günün Kelimesi".
  - Takma ad (Nickname) hızlı giriş alanı.
- [x] **6.2 Dil Desteği (EN / TR):**
  - Varsayılan İngilizce arayüz ve sözlük; tek tıkla Türkçe dil ve klavye geçişi.
- [x] **6.3 Mobil & Responsive Optimizasyon:**
  - Mobilde klavye ve grid ölçeklenmesi; 8 rakip mini matrisinin akıcı kaydırılabilir (horizontal scroll/compact grid) yerleşimi.
  - WCAG AA kontrast ve klavye erişilebilirliği doğrulaması.

---

## 🧪 Faz 7: Güvenlik, Yük Testi & Yayına Hazırlık
**Hedef:** Anti-cheat doğrulaması, hız sınırlayıcılar, çoklu oyuncu stres testleri ve production derlemesi.

- [x] **7.1 Güvenlik & Anti-Spam:**
  - Tahminler için rate limiting (oyuncu başına saniyede maks. 3 tahmin / min 250ms aralık).
  - Ağ isteklerinde hedef kelime sızıntısının olmamasının doğrulanması (`targetWord` gizleme).
  - Giriş sanitization ve XSS koruması (`InputValidator.ts`).
- [x] **7.2 Eşzamanlılık & Gecikme Testleri:**
  - 8 simüle edilmiş oyuncunun aynı anda tahmin yapması ve senkronizasyonun test edilmesi (54/54 test PASS, <10ms gecikme).
- [x] **7.3 Production Build:**
  - Frontend (`npm run build`) ve Backend derleme testleri; sıfır hata ve sıfır lint uyarısı.
