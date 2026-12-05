# AGENTS.md — Proje Anayasası ve Karpathy Geliştirme Manifestosu

## Güncel ürün kararı — 2026-08-28

Kullanıcının açık talebiyle özellik azaltma kararı iptal edildi. Aşağıdaki tarihsel ilk-faz kısıtlarından farklı olarak **mevcut hiçbir özellik ayrıca onay alınmadan kaldırılmayacak veya Legacy'ye yönlendirilerek ana üründen saklanmayacak**.

- **Ana Git Reposu:** `mehmetkeremusta/cowordle` (`origin-kerem`) ana repodur. Kullanıcı açıkça aksini istemedikçe tüm push işlemleri `origin-kerem` (`mehmetkeremusta/cowordle`) üzerine yapılır; `origin` (`ahmetfurkanyasarr/cowordle`) üzerine otomatik push yapılmaz.
- Ana sitede CLASSIC, WORD_RUSH, SURVIVAL, RELAY_RACE, SECRET_WORD ve DUEL; Hard ve Hardcore seçenekleri; dört takım; açık/özel oda ayarları; 4–8 tahmin; desteklenen süreler ve süresiz oyun; günlük ortak oda; isteğe bağlı oda sohbeti korunur.
- Quick Match standart Classic için kısa yoldur. Kullanıcının kurduğu açık odalar da özelleştirilebilir.
- Klasik puanlama 100/75/50/25 değildir: 40 temel + tahmin bonusu + süre bonusu; çözemeyene benzersiz ipucu puanı. Tuzak kelime sahibinin özgün 0–100 / -50 metriği; Düello tur galibiyeti; Word Rush kelime sayısı; Survival hayatta kalma sırası korunur.
- Redis/oda kilidi, gizli hedef ve reconnect güvenliği korunur. Hardcore'un gerçek renkleri istemciye sızmaz; elle renk notları doğrulama matrisinden ayrıdır. Tuzak kelimesi yalnızca onu belirleyen oyuncunun kişisel snapshot'ında görünür.
- `cowordle-legacy` ayrı çalışma ağacıdır; ana ürün değişiklikleri onu değiştirmez.
- `npm run test` derlenmiş testleri çalıştırır. Playwright sabit kelimeleri yalnızca loopback test sunucusunda kullanır; production'a test endpoint'i eklenmez.
- Bu karar, aşağıdaki sohbet/mod kaldırma ve sabit puanlama hükümleriyle çeliştiğinde önceliklidir.

> **Tek Doğru Kaynağı (Single Source of Truth)**: Bu dosya, projede çalışacak tüm AI ajanları ve geliştiriciler için kalıcı çalışma belleğidir. Çelişki durumunda bu dosya ve `DESIGN.md` esastır.

---

# Proje
**Canlı Çok Oyunculu Wordle (Co-op & Versus Platform)**
Kullanıcıların hiçbir kayıt, e-posta veya şifre engeline takılmadan, yalnızca bir takma ad ile tek tıkla arkadaşlarıyla (özel oda) veya yabancılarla (açık oda) 8 kişiye kadar 5 turluk canlı kelime yarışları yapabileceği ve klasik "Günün Kelimesi"ni (süresiz) çözebileceği ultra hızlı, gerçek zamanlı web platformu.

---

# Stack
* **Backend:** Node.js (v18+), Express, Socket.io (Düşük gecikmeli WebSocket senkronizasyonu), In-Memory `Set` / `Trie` Sözlük Doğrulama Motoru.
* **Frontend:** React 18+, Vite, TypeScript, Modern Vanilla CSS / Tailwind tasarım sistemi, Lucide Icons, Canvas FX (Konfeti efektleri).
* **Dizin Mimarisi:** Temiz Monorepo:
  * `/server`: WebSocket oda yönetimi, host kontrolü, anti-cheat doğrulama motoru, TR/EN sözlük havuzları.
  * `/client`: React SPA, reaktif 6x5 oyun tahtası, canlı rakip matrisleri (harfler gizli, renkler canlı), sanal klavye.

---

# Kurallar

### 1. Karpathy İlkeleri (Düşünce & Kodlama Standardı)
* **Think Before Coding (Kodlamadan Önce Düşün):** 
  * Varsayımda bulunma; belirsizlik varsa açıkça sor ve alternatiflerin artı/eksilerini sun.
  * Kafan karıştığında veya bir kural çeliştiğinde dur, çelişkiyi tanımla ve kullanıcıdan onay al.
* **Simplicity First (Önce Sadelik):** 
  * Yalnızca istenen problemi çözen minimum kodu yaz. Spekülatif, "ileride lazım olur" özellikleri ve gereksiz soyutlamaları ekleme.
  * 50 satırda çözülebilecek mantığı 200 satıra yayma.
* **Surgical Changes (Nokta Atışı Değişiklikler):** 
  * Yalnızca görevin gerektirdiği dosyaları ve satırları değiştir. Çalışan ilgisiz kodları, yorum satırlarını veya formatı keyfi olarak yeniden yazma.
* **Goal-Driven Execution (Hedef Odaklı İcraat):** 
  * Her adımın ölçülebilir bir çıktısı olsun. Her prompt sonunda dev server ve socket bağlantıları hatasız çalışmalıdır.

### 2. Oyun ve Mimari Kuralları
* **Oda Yönetimi & Başlama:** Hem public hem private odalarda oyunu oda yöneticisi (Host) istediği an "Oyunu Başlat" ile başlatır.
* **Günün Kelimesi (Single):** Klasik ve rahatlatıcı tekil moddur, süresizdir.
* **Anti-Cheat Doğrulama:** Hedef kelime istemciye (frontend) asla tur bitmeden gönderilmez. Doğrulama ve renk kodları (🟩 Yeşil, 🟨 Sarı, ⬛ Gri) tamamen sunucuda hesaplanıp broadcast edilir.
* **Canlı Matris Senkronizasyonu:** Rakiplerin 6x5 ızgaralarında harfler gizli tutulur, sadece anlık renk geçişleri WebSocket ile diğer oyunculara <100ms içinde aktarılır.
* **Maç Akışı:** Maçlar 5 turdan oluşur, tur başına süre 90 saniyedir. Tur süre dolana veya herkes bilene kadar sürer.
* **Puanlama & Sıralama Hiyerarşisi:** 
  * 1. Kriter: **Daha az denemede doğru tahmin eden** öne geçer (örn: 3. tahminde bilen, 5. tahminde bilenin önündedir).
  * 2. Kriter: **Deneme sayısı eşitse, daha erken tamamlayan (Timestamp)** öne geçer.
  * Tur Puan Dağılımı: 1.: 100p, 2.: 75p, 3.: 50p, 4.+: 25p, bilemeyen: 0p. 5 tur sonunda en çok puanı toplayan şampiyon olur.
* **Durak Takibi:** Her tamamlanan görev sonrası `MEMORY.md` üzerindeki 8 duraklı karne ve yol günlüğü güncellenir.

---

# Yapma (Açık Yasaklar)
* **YAPMA:** E-posta, şifre, OAuth (Google/Discord vb.) ile üyelik veya veritabanı kayıt sistemi ekleme.
* **YAPMA:** Oyun ekranına dahili yazılı sohbet kutusu (chat) veya açılır reklam pop-up'ları koyma.
* **YAPMA:** Hedef kelimeyi frontend state'inde veya ağ yanıtında açık metin olarak sızdırma.
* **YAPMA:** İstenmeyen harf uzunlukları (4, 6, 7 harf) veya karmaşık oyun modları üretme (ilk fazda yalnızca 5 harf).
* **YAPMA:** `any` tipi veya çözülmemiş lint/build hataları barındıran kod commit etme / çalıştırma.
* **YAPMA:** Var olan ve çalışan kod bloklarını sebepsiz yere refactor etme.
