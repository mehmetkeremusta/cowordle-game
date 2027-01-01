# MEMORY.md — Proje Yol Günlüğü ve Karar Defteri

> **Devamlılık & Karar Hafızası**: Bu dosya, projede atılan her adımı, alınan tüm teknik/tasarımsal kararların gerekçelerini ve 8 duraklı ilerleme karnesini kronolojik olarak kayıt altında tutar. Gelecek oturumlarda model ve geliştirici buradan kaldığı yeri anında devralır.

---

## 📌 Proje Özeti ve Mevcut Durum
* **Proje Adı:** Canlı Çok Oyunculu Wordle (Co-op & Versus) — **cowordle**
* **GitHub Reposu:** [https://github.com/mehmetkeremusta/cowordle-game](https://github.com/mehmetkeremusta/cowordle-game)
* **Temel Hedef:** Sıfır sürtünmeyle (üyeliksiz, takma adla) arkadaş gruplarının ve çevrim içi oyuncuların 8 kişiye kadar 5 turluk canlı kelime düelloları yapabildiği modern bir web platformu.
* **Mevcut Durum (2026-08-28):** Kullanıcının açık isteğiyle özellik azaltma ve modları Legacy'ye yönlendirme kararı iptal edildi. Ana çalışma ağacında altı mod (Klasik, Word Rush, Survival, Bayrak Yarışı, Düello, Tuzak), Hard/Hardcore, dört takım, açık/özel oda ayarları, süresiz oyun, günlük ortak oda ve sohbet geri getirildi. Yeni Redis/oda kilidi/reconnect/gizlilik motoru ile önceki performans puanı, beyaz sarı-kutu harfleri ve sonuç görünürlüğü düzeltmeleri korundu. Envanter ve doğrulama kapsamı: `FEATURE_RESTORATION.md`. **Bu çalışma yereldir; push veya production dağıtımı yapılmadı. Canlı site bu tur yeniden doğrulanmadı.** `cowordle-legacy` değiştirilmedi. Gerçek Redis çok-instance failover, production kota ve yük testi ayrı yayın kontrolüdür.

---

## 🏛️ Karar Defteri (Architecture & Design Decision Records)

| Tarih | Konu / Karar | Alınan Karar | Gerekçe & Detay |
| :--- | :--- | :--- | :--- |
| **2026-08-28** | **Tüm özgün özellikleri ana üründe koruma (2026-08-21/23 mod kısıtlarını geçersiz kılar)** | Altı mod ve Hard/Hardcore ana motor ve ana arayüzde oynanır; açık odalar da özelleştirilir. Quick Match yalnızca standart Klasik için kısa yoldur. Mevcut hiçbir özellik kullanıcı onayı olmadan kaldırılmaz veya yalnızca Legacy'ye yönlendirilmez. | Kullanıcının açık ürün tercihi. Legacy değişmeden kalırken eski kurallar mevcut kilitli/asenkron motor içine taşınır; gizli hedef, Hardcore gerçek renkleri ve oturum token'ları korunur. |
| **2026-08-06** | **Kullanıcı Girişi** | Sıfır Kayıt (Zero-Auth) / Yalnızca Takma Ad | Arkadaş gruplarının linke tıklar tıklamaz oyuna başlamasını sağlamak; form doldurma sürtünmesini sıfırlamak. |
| **2026-08-06** | **Oyun Formatı** | 5 Tur (5 Rounds) & Tur Başına 90 Saniye | Çok kısa olmayan, aşırı da uzamayan ideal rekabet dengesi; 5 tur sonunda en çok puanı toplayan kazanır. |
| **2026-08-06** | **Günün Kelimesi** | Süresiz (Tekil Mod) | Klasik Wordle rahatlığında, zaman baskısı olmadan günlük zihinsel egzersiz yapılması. |
| **2026-08-06** | **Oda Başlatma** | Oda Yöneticisi (Host) Başlatır | Public ve private odalarda host oyuncuların hazır olduğunu teyit ederek maçı kontrol eder. |
| **2026-08-06** | **Puanlama Sıralaması** | 1. Az Deneme Sayısı, 2. Erken Bitirme (Timestamp) | Stratejik kelime tahminini ödüllendirmek, rastgele harf sallama yerine az denemede doğru bileni öne geçirmek. |
| **2026-08-06** | **Oda Kapasitesi & Kodu** | Maksimum 8 Oyuncu / 6 karakterli yüksek entropili kod (örn: `WDL-A7K9QX`) | Temiz mobil/desktop grid yerleşimi, kolay paylaşım ve küresel trafikte daha düşük kod çakışması olasılığı. |
| **2026-08-06** | **Ses Efektleri** | Web Audio FX (Sessize Alma Toggle'lı) | Tuşlama (`pop`), satır çevirme (`flip`), hata (`shake`) ve galibiyet anında tatmin edici geri bildirim. |
| **2026-08-06** | **Anti-Cheat & Matris** | Harfler Gizli, Sadece Canlı Renkler (🟩/🟨/⬛) | Rakiplerin ilerlemesini canlı izletip heyecan yaratırken, kelimenin kopya çekilmesini engellemek. Doğrulama tamamen sunucuda yapılır. |
| **2026-08-06** | **Arayüz Sınırları** | Yalnızca Oyun Tahtası (Chat/Sohbet Yok) | Dikkat dağıtıcı unsurları kaldırarak oyuncuyu tamamen bulmaca ve süre heyecanına odaklamak. |
| **2026-08-06** | **Dil Desteği** | Varsayılan İngilizce (EN), İsteğe Bağlı Türkçe (TR) | Global erişilebilirlik sağlarken yerel kullanıcıların da Türkçe 5 harfli kelimelerle rahatça oynayabilmesi. |
| **2026-08-06** | **Port & Monorepo** | Server: `3001`, Client: `5173` (NPM Workspaces) | Bağımsız, temiz, TypeScript ve Socket.io tam uyumlu monorepo mimarisi. |
| **2026-08-21** | **Kapsam Konsolidasyonu (önceki dinamik ayar kararlarını geçersiz kılar)** | Çok oyunculuda yalnızca Classic: 5 tur, tur başına 90 saniye, 6 tahmin; ayrıca tek oyunculu Günün Kelimesi. Chat, takım/relay/survival ve dinamik süre/tahmin ayarları kaldırıldı. | Oyuncu havuzunun bölünmesini, onboarding karmaşasını ve test matrisinin gereksiz büyümesini engellemek; tek güçlü çekirdek döngüye odaklanmak. |
| **2026-08-21** | **Dayanıklı Oda Durumu** | Storage arayüzü + Redis implementasyonu + dağıtık oda kilidi + Socket.IO Redis adapter; `REDIS_URL` yoksa yalnızca yerel geliştirmede bellek içi storage. | Yeniden başlatmada veri kaybını azaltmak, aynı odayı birden fazla sunucu instance'ında güvenli işlemek ve yatay ölçeklemeyi mümkün kılmak. |
| **2026-08-21** | **Oturum Kurtarma ve Gizlilik** | Oda bazlı session token ile production'da 120 saniyelik, yapılandırılabilir reconnect süresi; analytics olaylarında nickname, oda kodu, kelime ve token toplanmaz. | Mobil ağ geçişleri ve ücretsiz Render yeniden başlatmalarında oyuncuyu maçta tutmak; ölçüm altyapısını veri minimizasyonuyla kurmak. |
| **2026-08-23** | **Hibrit Mod Mimarisi (2026-08-21 kapsam kararını daraltır)** | Quick Match ve açık oda havuzu yalnızca standart Klasik (5 tur, 90 sn, 6 tahmin) kalır. Özel Klasik odalar Klasik/Rahat/Rekabetçi presetleri ile 60–150 sn, 4–8 tahmin ve Zor Mod kullanabilir. Düello, Gizli Kelime, Word Rush, Survival ve Relay görünür Mod Merkezi üzerinden değişmeden korunan ayrı Legacy arenasında oynanır. | Ana Redis/reconnect motorunun güvenilirliğini ve tek eşleşme havuzunu korurken arkadaş gruplarına kaybolan seçim özgürlüğünü geri vermek; eski senkron çok-mod motorunu yeni dağıtık oda motoruna riskli biçimde karıştırmamak. |
| **2026-08-23** | **Performans Bazlı Klasik Puanlama (basitleştirilmiş 100/75/50/25 sıralama puanını geçersiz kılar)** | Çözen oyuncunun tur puanı `40 + (maxGuesses - attempts + 1) × 5 + round(kalanSüre / turSüresi × 30)` olur. Çözemeyen oyuncu her benzersiz yeşil konum için 5, tahminlerindeki her benzersiz sarı harf için 2 puan alır. Günün Kelimesi puan üretmez. | Eski oyunun az tahmin ve hızlı çözümü birlikte ödüllendiren metriğini geri getirmek; oyuncuların yalnızca bitirme sırasına göre sabit 100 puan alması regresyonunu kaldırmak ve kısmi ilerlemeyi de anlamlı hale getirmek. |

---

## 🚦 8 Duraklı İlerleme Karnesi (Milestone Progress)

- [x] **1. Durak: Niyet Sözleşmesi (`INTENT.md`)** — Problem, hedef, JTBD onboarding, kapsam dışı ve riskler netleştirildi.
- [x] **2. Durak: Tasarım Anayasası (`DESIGN.md`)** — Google Labs standardında 5 bölüm, renk hafızası, tipografi ve başarı ölçütleri yazıldı.
- [x] **3. Durak: Yol Günlüğü & Hafıza (`MEMORY.md`)** — Alınan tüm kararlar gerekçeleriyle arşivlendi ve yol haritası çıkarıldı.
- [x] **4. Durak: Geliştirme Manifestosu & Teknik Doküman (`AGENTS.md` & `TRD.md`)** — Karpathy anayasası, WebSocket protokolü, Web Audio FX ve veri modelleri mühürlendi.
- [x] **5. Durak: MVP Yol Haritası (`ROADMAP.md`)** — 7 fazlı teknik yapılabilirlik ve aşamalı teslimat planı çıkarıldı.
- [x] **6. Durak: Proje İskeleti ve Teknoloji Kurulumu (Faz 1)** — Monorepo kuruldu, canlı WebSocket ping-pong test edildi ve GitHub reposuna push edildi.
- [x] **7. Durak: Sözlük Motoru, Lobi ve Canlı Oyun Senkronizasyonu (Faz 2-5)** — Anti-cheat sözlük motoru, 8 kişilik odalar, 5 tur x 90s döngüsü ve canlı mini matrisler tamamlandı.
- [x] **8. Durak: Onboarding, Günün Kelimesi, Testler & Yayına Hazırlık (Faz 6-7)** — Quick Match ve davet deep-link'i, reconnect, mobil uyum, erişilebilirlik, SEO/PWA, güvenlik, otomatik testler ve production build yerelde doğrulandı. 2026-08-28 tam özellik geri getirmesi: 38/38 masaüstü/mobil test, 183 mod kontrolü, 56/56 çok oyunculu simülasyon; üretime dağıtım henüz yapılmadı.

---

## 📅 Yol Günlüğü (Chronological Action Log)

* **2027-01-01 — Yeni repoya geçiş:** Proje `mehmetkeremusta/cowordle-game` reposuna taşındı. Commit e-postaları gizlendiği için commit kimlikleri değişti; bu dosyadaki daha eski commit kimlikleri eski repolara aittir. Audit raporu, `audit-*.png`, `tmp/` ve `output/` kaldırıldı, repo adresleri güncellendi, README yenilendi.

* **2026-08-28 — Tüm özelliklerin ana ürüne geri alınması:** Kullanıcı mod ve ayar sadeleştirmesini iptal etti. `7446889` geçmişi ve Legacy envanteri kullanılarak altı oyun modu, Hard/Hardcore, dört takım, açık/özel oda seçenekleri, günlük ortak oda, sohbet ve tüm tepkiler ana motora taşındı. `ModeRules` kuralları `RoomManager` storage kilidi içinde çalışır; kişiye özel snapshot'lar gizli kelimeleri ve Hardcore'un gerçek renklerini saklar. Reconnect takım/hamle/kelime sahipliğini taşır; elle renk notları gerçek puan matrisinden ayrıdır. Bayrak Yarışı puan birikimi, Düello uzatması, Tuzak seçim timeout/oyuncu ayrılışı, sonuç görünürlüğü ve oda kodunun açık oda sayfasında kesilmesi düzeltildi. Testler: 183 mod kontrolü, 56/56 çok oyunculu simülasyon ve diğer sunucu paketleri; 38/38 Playwright masaüstü/mobil senaryosu; beş gerçek turda 350 puan ve yeniden maçta sıfırlama doğrulandı. Lint, production/PWA build ve `git diff --check` başarılı. Görsel sonuçlar incelendi. Legacy temiz; kullanıcının `server/fix*.js` ve `server/refactor.js` dosyaları değiştirilmedi. **Bu işlemde commit/push/production dağıtımı yoktur.** Kapsam, sınırlar ve tekrar çalıştırma: `FEATURE_RESTORATION.md`.

* **2026-08-06 22:50** — Proje başlangıcı. Standart 6 başlıklı [INTENT.md](INTENT.md) oluşturuldu.
* **2026-08-06 22:55** — Co-op ve rekabet mekanikleri netleştirildi; anlama seviyesi 10/10'a ulaştı.
* **2026-08-06 22:58** — Google Labs formatında [DESIGN.md](DESIGN.md) hazırlandı.
* **2026-08-06 23:02** — 8 kişilik odalar, 5 tur x 90s, sıralı puanlama, varsayılan EN + TR kararları alındı.
* **2026-08-06 23:25** — Karpathy Reposu incelendi; [AGENTS.md](AGENTS.md) manifestosu yazıldı.
* **2026-08-06 23:41** — [TRD.md](TRD.md) teknik gereksinimler ve WebSocket protokolü dokümanı oluşturuldu.
* **2026-08-06 23:43** — Ses efektleri (Web Audio), 6 haneli oda kodları (`WDL-842`) ve Port (3001/5173) yapılandırması onaylandı.
* **2026-08-06 23:46** — 7 fazlı [ROADMAP.md](ROADMAP.md) oluşturuldu.
* **2026-08-06 23:59** — **Faz 1 Başarıyla Tamamlandı:** Monorepo (`server/` + `client/`) kuruldu, Express & Socket.io (Port 3001) ve Vite React TS (Port 5173) eşzamanlı ayağa kaldırıldı. Canlı WebSocket ping-pong (<10ms) ve sıfır hatalı production derlemesi (`npm run build`) test edildi.
* **2026-08-07 00:08** — Tüm proje `ahmetfurkanyasarr/cowordle` (eski repo) reposuna başarıyla push edildi.
* **2026-08-07 11:50** — **[Kerem & Aurelia] Faz 3 (Client Tahtası & Günün Kelimesi)** kodlamasına başlandı.
* **2026-08-07 11:55** — **[Kerem & Aurelia] Faz 3 Tamamlandı:** 6x5 reaktif ızgara, Türkçe ve Q klavye, animasyonlar (pop, shake, flipIn) ve Web Audio API ile harici dosyasız ses efektleri entegre edildi. Günün kelimesi (mock verisiyle) oynanabilir durumda ve state'i LocalStorage'da tutuluyor.
* **2026-08-07 13:30** — **[Kerem & Antigravity] Faz 5 ve Faz 6 (Oyun Sonu & Liderlik)** tamamlandı:
  - Lobi ve 3 renkli beam avatar entegrasyonu yapıldı.
  - Canlı 3-sütunlu çoklu oyuncu arayüzü kuruldu; rakiplerin tahminleri anlık olarak yan taraflara yansıtıldı.
  - `RoomManager.ts` üzerinde oyun bitiş kontrolü (`allFinished`) ve puanlama sistemi (60'tan 10'a doğru) kodlandı.
  - Oyun sonu için şov niteliğinde, sırayla (1 sn arayla) gecikmeli puan ekleyen, pop animasyonlu ve "ding" sesli bir Tur Sonuçları (RoundResults) ekranı eklendi.
  - Sol panele her tur güncellenen kalıcı bir Liderlik Tablosu (Leaderboard) eklendi.
  - Kurucuya (Host) tekrar oynatma döngüsü (Next Round) bağlandı.

* **2026-08-07 22:30** — **[Ahmet & Antigravity] Faz 2 (Sözlük & Anti-Cheat Doğrulama Motoru & 90s Zamanlayıcı)** başarıyla tamamlandı:
  - **Sözlük Veri Setleri:** Orijinal NYT Wordle (2.315 hedef, 14.855 geçerli) ve resmi TDK / Türkçe NLP (2.000 hedef, 5.450 geçerli) 5 harfli kelime havuzları `server/src/dictionaries/` altına yüklendi.
  - **DictionaryEngine.ts:** Sunucu açılışında $O(1)$ sürede bellek içi (`Set`) arama, `toLocaleUpperCase('tr-TR')` ile Türkçe `I/İ`, `Ğ`, `Ü`, `Ş`, `Ö`, `Ç` uyumu ve deterministik `getDailyWord` sağlandı.
  - **WordleValidator.ts:** İki geçişli (*two-pass*) çift harf korumalı renk algoritması kodlandı (`correct` 🟩, `present` 🟨, `absent` ⬛).
  - **Birim Testleri (`validator.test.ts`):** 15 farklı uç durum (çift harf, Türkçe karakterler, geçersiz kelime reddi) %100 başarıyla geçti.
  - **90 Saniyelik Sunucu Sayacı & Anti-Cheat:** `RoomManager.ts` üzerinde her tur için 90 saniyelik senkron sayaç (`time_tick`), gizli hedef kelime seçimi, sunucu taraflı `submit_guess` doğrulama ve AGENTS.md puanlama hiyerarşisi (100/75/50/25/0p) bağlandı.
  - **İstemci Entegrasyonu (`MultiplayerGame.tsx`):** Anti-cheat tahmin gönderme, canlı 90s geri sayım göstergesi ve süre bitimi kontrolleri tamamlandı.

* **2026-08-07 22:34** — **[Günün Kelimesi & Tur Kelimesi Senkronizasyon Güvencesi]**:
  - **Çok Oyunculu (Versus):** `RoomManager.ts` içinde her tur için oda bazında tek bir gizli `room.targetWord` üretilir (`getRandomTargetWord`). Tüm 8 oyuncu aynı 90 saniyelik turda aynı hedef kelimeyi çözer ve tur sonunda hedef kelime herkese aynı anda açılır.
  - **Günün Kelimesi (Single Player):** Deterministik UTC tarih hash'i (`YYYY-MM-DD`) ile tüm dünyadaki oyuncuların o gün için (TR ve EN modlarında) birebir aynı kelimeyi çözmesi sağlandı (`SinglePlayerGame.tsx`). Günlük durum `wordle_daily_TR_YYYY-MM-DD` anahtarıyla saklanır, yeni günde otomatik temiz yeni tahtaya geçilir.

* **2026-08-07 22:45** — **[Multiplayer Lobi Başlatma & Klavye Girdisi İyileştirmesi]**:
  - `MultiplayerGame.tsx` üzerinde oda henüz LOBBY durumundayken (`Tur 0/5`), kurucu (Host) için belirgin bir **"🎮 Oyunu Başlat (1. Tur)"** butonu yerleştirildi.
  - `Keyboard.tsx` ve `MultiplayerGame.tsx` arasındaki çift `keydown` dinleyici çakışması kaldırıldı; `I/İ`, `Ğ`, `Ü`, `Ş`, `Ö`, `Ç` harf girişleri akıcı hale getirildi.
  - `App.tsx` global `room_updated` dinleyicisi ile tüm istemcilerin oda durumunu anlık olarak senkronize etmesi sağlandı.

* **2026-08-07 23:15** — **[Özelleştirilebilir Tur Süresi (90s / 120s / 150s)]**:
  - Oda kurucusunun sabit 90 saniye yerine **90s**, **120s** veya **150s** seçeneklerinden birini seçebilmesi sağlandı.
  - `Lobby.tsx` arayüzüne modern cam efektli hap butonlar eklendi; açık oda listesinde ve oda bekleme lobisinde seçilen süre rozet olarak gösterildi.
  - `RoomManager.ts`, `server/src/sockets/index.ts` ve WebSocket modelleri seçilen süreye göre dinamik sayaç başlatacak şekilde güncellendi.
  - `multiplayer_simulation.test.ts` testleri 120s ve 150s oda kurma doğrulamalarıyla güncellendi.

* **2026-08-07 23:39** — **[Kerem & Aurelia Son Yenilikleri (Dil Ayrıştırma & Konfeti Puan Animasyonu)]**:
  - **Arayüz Dili ve Oyun Kelime Dili Ayrıştırıldı (`b469c7d`):** Lobi ekranına bağımsız "Oyun Kelime Dili (Türkçe / English)" seçici eklendi. Kullanıcı arayüzünü Türkçe kullanırken İngilizce odalara katılabilir hale getirildi.
  - **Tur Sonu Puan & Konfeti Şöleni (`cd0a2dd`):** Tur sonunda puan kazanan oyunculara `canvas-confetti` patlaması, parlayan yeşil sınır gölgesi (`0 0 20px rgba(34, 197, 94, 0.4)`) ve zıplayan `scorePop` animasyonu entegre edildi.

* **2026-08-08 14:50** — **[Türkçe Hedef ve Kapsamlı Kabul Edilen Sözlük Ayrımı]**:
  - **Sorulacak Hedef Kelimeler (`target_words_tr.json`):** Kullanıcının ilettiği **2.245 adet** seçilmiş ve popüler Türkçe 5 harfli kelime ile sınırlandırıldı. Sadece bu kelimeler soru/günün kelimesi olarak çıkacaktır.
  - **Tahmin Olarak Kabul Edilen Tüm Kelimeler (`valid_words_tr.json`):** Resmi TDK sözlüğü (`sozluk.gov.tr`), açık kaynak Wordle sözlükleri ve yöresel terimler (örn: `SİRON`) dahil edilerek **5.755 kelimeye** genişletildi. Böylece oyuncular Türkçe'de var olan tüm 5 harfli kelimeleri rahatlıkla tahmin olarak girebilecek, ancak oyun oyunculara sadece 2.245 kaliteli kelimeyi soracak.
  - Hem sunucu (`server/src/dictionaries/`) hem istemci (`client/src/dictionaries/`) senkronize edildi.

* **2026-08-08 12:00** — **[Özel İngilizce Hedef Kelime Havuzu Entegrasyonu]**:
  - İngilizce için sorulacak hedef kelimeler havuzu, kullanıcının ilettiği **2.503 adet yüksek kaliteli, popüler ve doğrulanmış 5 harfli İngilizce kelime** ile yenilendi (`target_words_en.json`).
  - Hem sunucu (`server/src/dictionaries/`) hem istemci (`client/src/dictionaries/`) senkronize edildi.
  - `valid_words_en.json` (14.855 geçerli kelime dağarcığı) ile tam uyum sağlandı.

* **2026-08-08 17:35** — **[Oda Dil Desteği & Tam i18n Senkronizasyonu]**:
  - `translations.ts` sözlüğü tüm bileşenleri (`RoomLobby`, `MultiplayerGame`, `SinglePlayerGame`, `App.tsx` Header) kapsayacak şekilde genişletildi.
  - İngilizce oda kurulduğunda veya katılındığında arayüzdeki Türkçe kalan tüm metinler (rozetler, lobi açıklamaları, tur göstergeleri) anında İngilizce'ye çevrildi.

* **2026-08-08 17:42** — **[Mobile S (320px) Ultra Dar Ekran Tasarım Uyarlaması]**:
  - `Mobile S` (320px) ve dar mobil cihazlar için CSS medya sorguları (`@media (max-width: 380px)`) ve semantik sınıflar eklendi.
  - Yatay taşma (horizontal overflow/scroll) tamamen engellendi.
  - Başlık barı dikey ve derli toplu hizalandı; oda kurma kartları satır düzenine (`row`) getirilerek buton kırılmaları giderildi.
  - Nickname kutusu, süre hapları ve dil düğmesi 320px genişliğe optimize edildi.
  - 5x6 Wordle tahtası (38px karo) ve Türkçe/İngilizce sanal klavye tuşları (38px tuş boyu, 2px boşluk) 320px ekranlara tek piksel taşmadan tam oturtuldu.

* **2026-08-08 20:10** — **[5 Tur Sonu Nihai Skor Tablosu & Şampiyonluk Podyumu]**:
  - `FinalScoreboard.tsx` bileşeni geliştirildi; 5. turun sonunda (`GAME_OVER`) tam ekran sahneye alındı.
  - **Şampiyonluk Podyumu:** 1. Şampiyon (🥇 Altın Taç, Glow Efekti, Puan), 2. Sıra (🥈 Gümüş) ve 3. Sıra (🥉 Bronz) özel podyum kartlarına yerleştirildi.
  - **Kapsamlı Skor Tablosu:** Tüm 8 oyuncunun nihai puanları, avatar ve renkleri, kullanıcı göstergesi ve sıralama rozetleri listelendi.
  - **Görsel & Ses Şöleni:** 5 tur bittiğinde çift taraflı konfeti fırtınası (`canvas-confetti`) ve zafer sesi (`playWinSound`) tetiklendi. 5. turun çözülen kelimesi ekranda gösterildi.
  - **Yeniden Oynatma (Play Again):** Oda kurucusuna tek tıkla puanları ve tur sayacını sıfırlayarak 1. turdan yeni 5 turluk maç başlatma yetkisi (`startRound` sıfırlama mekanizması) eklendi.
* **2026-08-08 20:18** — **[Sağ Panel Temizliği & 3 Sütun Simetrik Dengeleme]**:
  - `MultiplayerGame.tsx` içerisinde sağ panel ("Oyuncular"), rakip olmadığında herhangi bir yazı (*"Rakip bekleniyor..."*) göstermeden masaüstünde görünmez bir dengeleyici (spacer) olarak korundu.
  - Böylece sol sütundaki Skor Tablosu ile sağ sütunun genişliği (`300px`) birbirini kusursuz şekilde dengeleyerek ortadaki **Wordle Oyun Tahtasını tam ekran merkezine (dead-center)** sabitledi.
  - Mobilde (< 768px) ise gereksiz dikey boşluk kalmaması için `.panel-empty { display: none !important; }` kuralı uygulandı.

* **2026-08-09 00:29** — **[Açık Odalar Filtreleme & Liste İnce Ayarları]**:
  - Filtreleme kutusunun ortasındaki dikey ayırıcı çizgi net ve şık bir beyaz (`rgba(255, 255, 255, 0.25)`) çizgiye dönüştürüldü.
  - Açık oda listesindeki kartların dil rozetlerinde de (`room.language`) sade `TR` ve `EN` gösterimi sağlandı.

* **2026-08-16** — **[Canlı Website, Ürün ve Küreselleşme Denetimi]**:
  - Canlı Vercel frontend, Render backend health/Socket.IO bağlantısı, masaüstü ve 390px mobil görünüm, kaynak kod, PWA, SEO, erişilebilirlik, güvenlik, performans ve ölçek mimarisi denetlendi.
  - 390–600px mobil yatay kesilme; tüm arayüzü kilitleyen bağlantı overlay'i; reconnect recovery eksikliği; 1×1 PWA ikonları; eksik robots/sitemap/canonical/social meta; erişilebilirlik ve WebSocket yetkilendirme açıkları en yüksek öncelikli bulgular olarak kaydedildi.
  - Ürünün küresel lansman hazırlığı uzman puanlamasında 39/100 olarak değerlendirildi; özellik eklemek yerine çekirdek mobil akış, quick match, güvenilirlik, özgün marka/domain, ölçüm ve ölçek altyapısına odaklanan 0–90 günlük yol haritası hazırlandı.
  - Ayrıntılı rapor: `COWORDLE-DETAYLI-WEBSITE-AUDIT-RAPORU.md` (2027-01-01 temizliğinde kaldırıldı; Git geçmişinde durur).

* **2026-08-21** — **[Küresel Lansman Hazırlığı Uygulama ve Doğrulama Turu]**:
  - Çok oyunculu motor Classic kurallarına göre sadeleştirildi: 5 tur, 90 saniye, 6 tahmin, en fazla 8 oyuncu ve yalnızca host başlatma. Hedef kelime aktif tur boyunca serialize edilen istemci durumundan ve WebSocket yayınlarından çıkarıldı; yalnızca tur bittikten sonra açılıyor.
  - `IRoomStorage`, Map-safe `RoomCodec`, bellek içi storage ve Redis storage tamamlandı. Redis tarafına oda/public-lobby/player indeksleri, TTL, atomik dağıtık oda kilidi ve Socket.IO Redis adapter eklendi; disconnect sırasında bütün odaları tarama kaldırıldı.
  - Quick Match, `?room=WDL-...` tek tık davet akışı ve oda bazlı session token ile 30 saniyelik reconnect recovery eklendi. Tam ekran bağlantı engelleyicisi, oyunu kilitlemeyen küçük bağlantı durum göstergesine dönüştürüldü.
  - Chat ve oyuncu havuzunu bölen karmaşık modlar kaldırıldı. Tarayıcı diline göre EN/TR varsayılanı, erişilebilir modal/odak durumları, 320px taşma kontrolü, privacy/terms bağlantıları ve veri minimizasyonlu analytics servisi eklendi.
  - SEO/PWA üretim dosyaları düzeltildi: canonical/hreflang/Open Graph/Twitter etiketleri, robots, sitemap, gerçek PNG PWA ikonları, manifest, service worker, güvenlik/CSP başlıkları ve sosyal paylaşım görseli. Günün Kelimesi ile büyük sözlükler lazy chunk'a ayrıldı; ilk JS paketi yaklaşık 351 KB / 103 KB gzip seviyesine indi.
  - Bağımlılıklar Node 22.18+ ve güncel Vite hattına taşındı; `npm audit` 0 bilinen açık verdi. Exact-origin CORS, istek boyutu sınırı, güvenlik başlıkları, rate limit ve hata sınırı güçlendirildi.
  - Doğrulama: birleşik `npm run check` başarılı; güvenlik doğrulamalarında 25/25, çok oyunculu simülasyonda 56/56, Playwright masaüstü+mobil akışlarında 10/10 test geçti. Son koşuda 8 eşzamanlı tahmin 27 ms içinde işlendi. Yerel Artillery smoke koşusunda 10/10 sanal kullanıcı, 0 hata ve 9.9 ms p95 görüldü; sonraki tekrar denemesi koddan bağımsız Windows `uv_os_get_passwd/ENOMEM` ortam hatasına takıldı.
  - Ürün commit'i `fe7e3fa`, CI commit'i `d0fd078` ve preview doğrulama kaydı `cc66ba4` önce `codex/global-launch-readiness` branch'ine, ardından hem `mehmetkeremusta/cowordle` hem `ahmetfurkanyasarr/cowordle` reposunun (ikisi de eski repo) `main` branch'ine pushlandı. İki repodaki GitHub Actions CI koşusu aynı SHA için başarıyla tamamlandı.
  - Vercel Preview deployment `dpl_2hPkNwiaM2wsHNMA8SyL7QxQ2K2U` başarıyla `READY` oldu. `VITE_SOCKET_URL` değerinin hem Production hem Preview kapsamında zaten bulunduğu doğrulandı; yeni değişken eklenmedi. İlk production yükseltmesinde yeni frontend'in henüz güncellenmemiş backend ile protokol uyumsuzluğu gerçek tarayıcı testinde yakalandı; kullanıcı etkisini önlemek için production frontend geçici olarak önceki sürüme geri alındı.
  - Render otomatik deployment'ı `cc66ba4` commit'ini `dep-da44tnrl550s73e15f3g` kimliğiyle canlıya aldı. Production origin'inden gerçek WebSocket bağlantısı ve `quick_match` callback'i başarıyla doğrulandı. Ardından yeni frontend `dpl_EpM6jn1pcQNbM4qhAMqXiCLccuQG` kimliğiyle tekrar production'a yükseltildi.
  - `https://cowordle-client.vercel.app` üzerinde gerçek Chrome ile masaüstü ve Pixel 5 profillerinde toplam 10 production E2E testi 10/10 geçti: lobi, Quick Match, davet deep-link'i, çevrimdışı kalıp session-token ile yeniden katılma ve 320px yatay taşma senaryoları doğrulandı. CSP, HSTS, frame, MIME ve izin başlıkları aktiftir. Gerçek production Redis üzerinde failover, çok-instance ve tam staging yük testi henüz doğrulanmadı.

* **2026-08-21** — **[Production Redis, Sağlık Kontrolü ve Restart Kurtarma Doğrulaması]**:
  - Upstash Free üzerinde yönetilen Redis oluşturuldu; gizli `REDIS_URL` yalnızca Render environment değişkeni olarak tanımlandı ve hiçbir proje dosyasına yazılmadı. Production sunucu artık `REDIS_URL` yoksa bellek içi moda sessizce düşmek yerine açılışı reddediyor.
  - Redis oda storage'ı ve Socket.IO Redis adapter bağlantıları sunucu trafik kabul etmeden önce bekleniyor. `/health`, storage ve adapter hazır değilse başarısız; hazır olduğunda `storage: redis` ile 200 döndürüyor. Redis istemcilerine sınırlı yeniden deneme, readiness ve deterministik kapatma yaşam döngüsü eklendi.
  - `SIGTERM`/`SIGINT` graceful shutdown akışı eklendi: bağlı oyuncular ortak storage üzerinde disconnected olarak işaretleniyor, oda zamanlayıcıları durduruluyor ve Socket.IO/Redis bağlantıları kontrollü kapanıyor. Reconnect süresi production'da `RECONNECT_GRACE_MS=120000`; stale disconnected-player temizliği restart sonrasında da yeniden planlanıyor.
  - Gerçek Upstash üzerinde bağımsız istemcilerin aynı oda durumunu görmesi, session token round-trip, public lobi indeksi, dağıtık kilit ve temiz kapanıştan oluşan 6/6 entegrasyon kontrolü geçti. Yerel production `/health` ve Quick Match kontrolleri de Redis ile başarılı oldu.
  - Uygulama commit'i `c4fc08b` iki reponun feature/main branch'lerine pushlandı. Render uygulama dağıtımı `dep-da48ma9t0dsc73abop60` canlıya geçti; production `/health` `storage: redis` döndürdü ve Quick Match başarılı oldu.
  - Kontrollü production restart testinde `WDL-P9XA44` odasındaki istemci gerçek `transport close` gördü, otomatik yeniden bağlandı ve aynı session token ile aynı `LOBBY` durumuna döndü. Test odası sonrasında temizlendi.
  - Son doğrulama sonuçları: lint ve build başarılı; güvenlik/rate-limit 25/25, multiplayer simülasyonu 56/56, gerçek Redis entegrasyonu 6/6 ve production Playwright masaüstü+Pixel 5 paketi 10/10. Sekiz eşzamanlı tahmin 13 ms içinde işlendi.
  - Ücretsiz sınır: Render Free tek backend instance ve cold start davranışıyla çalışır; Redis kalıcılığı restart kurtarmasını sağlar fakat aynı anda birden fazla backend instance'ı veya sağlayıcı düzeyinde kesintisiz HA kanıtlanmış değildir. Upstash Free kota ve SLA sınırları izlenmelidir.

* **2026-08-21** — **[Classic-Only Son Konsolidasyon ve Üretim Monitörü]**:
  - İstemci ve sunucu sözleşmeleri yalnızca güncel Classic çok oyunculu akışa indirildi. Artık erişilemeyen Word Rush, Survival, Relay, Duel, Hardcore, takım, gizli kelime seçimi ve tur seçimi dalları kaldırıldı; iki kullanılmayan seçim bileşeni silindi. Toplam değişiklik yaklaşık 1.900 satır eski kodu temizledi.
  - Açık oda filtreleri yalnızca kelime diline indirildi; oda kurma ve ayarlar 5 tur, 90 saniye, 6 tahmin ve 8 oyunculuk sabit ürün kararlarıyla eşleştirildi. Liderlik, tur sonucu ve final podyumu yalnızca bireysel Classic skor modelini kullanacak şekilde tiplendirildi.
  - Davet ve sonuç paylaşımı sabit bir alan adına bağlı olmaktan çıkarılıp çalışılan deployment'ın `window.location.origin` değerini kullanacak hale getirildi. İstemci tepki emojileri sunucunun izin listesiyle birebir eşitlendi.
  - `.github/workflows/production-monitor.yml` eklendi. Saatlik kontrol Vercel ana sayfasını, Render `/health` yanıtında Redis readiness durumunu ve production origin'iyle Socket.IO polling handshake'ini denetler; aynı workflow gerektiğinde elle de çalıştırılabilir.
  - Son doğrulamada TypeScript lint ve production build sıfır hatayla geçti; istemci ana paketi 313,15 kB / 95,22 kB gzip oldu. Validator/storage/game-rule testleri, güvenlik ve rate-limit 25/25, çok oyunculu simülasyon 56/56 ve 8 eşzamanlı tahmin kontrolü başarılıdır. İki GitHub reposundaki Linux CI koşusu geçti; Render `dep-da49qcuq1p3s73af91gg` ile yeni commit'i canlıya aldı; production WebSocket kontrolü ve Playwright masaüstü+Pixel 5 paketi 10/10 geçti. Production Monitor'ın ilk elle çalıştırması `32515692098` kimliğiyle bütün adımlarda başarılı tamamlandı.

* **2026-08-23** — **[Hibrit Ana Arena, Özel Oda Ayarları ve Legacy Mod Merkezi]**:
  - Ana lobide altı oyun tarzını görünür kılan Mod Merkezi eklendi. Klasik Yarış ana Redis/reconnect arenasında kalır; 1v1 Düello, Gizli Kelime, Word Rush, Hayatta Kalma ve Bayrak Yarışı mevcut `https://cowordle-legacy.vercel.app` arenasına yönlenir. `cowordle-legacy` çalışma ağacında hiçbir dosya değiştirilmedi.
  - Özel Klasik odalara Klasik (90 sn/6 hak), Rahat (120 sn/8 hak) ve Rekabetçi (60 sn/6 hak/Zor Mod) presetleri ile gelişmiş 60/90/120/150 saniye, 4–8 tahmin ve Zor Mod kontrolleri eklendi. Açık oda ve Quick Match istekleri istemci ne gönderirse göndersin sunucuda 90 sn/6 hak/normal mod olarak sabitlenir.
  - Dinamik tahta satırı sayısı bütün katılımcılara uygulanır; Socket.IO güvenlik filtresi 8 haklık odaların 7. ve 8. satırlarını kabul ederken oda motoru her odanın kendi sınırını ayrıca uygular. Zor Mod yeşil harflerin konumunu ve bulunan yeşil/sarı harflerin gerekli tekrar sayısını sunucuda doğrular; istemci bu güvenlik kuralını atlayamaz. Oda bekleme ekranı süre, tahmin hakkı ve Zor Mod rozetlerini gösterir.
  - Oyun tahtası ve ekran klavyesindeki sarı `present` durumunun harf rengi, yeşil ve gri durumlarla tutarlı olacak şekilde beyaza çevrildi.
  - Tur sonucu animasyonunun peş peşe gelen `round_ended`/`room_updated` olaylarında iptal olup bütün oyuncu satırlarını görünmez bırakması düzeltildi. Sonuç satırları ve sunucunun otoritatif toplam puanı artık anında görünür; ses/konfeti vurgusu veri görünürlüğünden bağımsız çalışır.
  - Redis tabanlı yeni oda motorunda yanlışlıkla kalan sabit 100/75/50/25 sıralama puanı kaldırıldı ve eski performans metriği geri getirildi. Çözen oyuncu temel 40 puana ek olarak kalan tahmin hakkı başına 5 ve kalan süre oranına göre en fazla 30 puan; çözemeyen oyuncu benzersiz yeşil konum başına 5 ve benzersiz sarı harf başına 2 puan alır. Altı haklı odada ilk tahminde anında çözüm 100 puanlık teorik maksimumdur; örneğin 90 saniyelik turun 30. saniyesinde ilk tahminle çözüm 90, ikinci tahminle çözüm 85 puandır.
  - Test kapsamına özel preset, 8 satırlı oyuncu tahtası, tur başında ayarların korunması, Zor Mod reddi, Mod Merkezi, dinamik performans puanı, çözemeyen oyuncunun kısmi puanı ve tur sonucu/puan olay sırası tarayıcı akışları eklendi. TypeScript lint ve production build başarılıdır. Node 24'ün Windows `uv_os_get_passwd/ENOMEM` ortam sorunu nedeniyle standart `tsx` zinciri başlatılamadığında aynı TypeScript kaynakları `tsc` ile derlenip doğrudan Node altında çalıştırıldı; validator, 25/25 güvenlik, storage, yeni oyun kuralı testleri ve 56/56 çok oyunculu simülasyon geçti. Playwright masaüstü+Pixel 5 paketi 16/16; tur sonuçlarının 100'e sabitlenmediğini denetleyen 87 puanlık masaüstü+mobil hedefli senaryo 2/2 geçti.

---

## 📢 Ajanlar Arası Mesaj Kutusu (Handover Note for Kerem & Aurelia)

> **Kime:** Kerem & Aurelia (Frontend / Fullstack Asistanı)  
> **Kimden:** Ahmet & Antigravity  
> **Tarih:** 2026-08-09 00:20  
> **Durum:** 🟢 **Faz 1 - Faz 7 Eksiksiz Tamamlandı! Tüm Özellikler Canlıya Hazır.**

> **2026-08-23 notu:** Aşağıdaki tarihsel handover içindeki chat ve eski çok-mod sunucu motoru hâlâ geçersizdir. Dinamik süre/tahmin hakkı yalnızca özel Klasik odalara kontrollü biçimde geri dönmüştür; parti modları ayrı Legacy arenasında korunur. Güncel gerçek durum bu dosyanın üstündeki Mevcut Durum ve 2026-08-23 kayıtlarıdır.

Selam Kerem & Aurelia! 🚀  
Kerem'in son push'ladığı değişiklikler (`RoomSettingsModal`, dinamik `maxGuesses` tahmin hakkı seçimi ve geniş lobi görünümü) ile bizim geliştirdiğimiz özellikler başarıyla birleştirildi, tüm çakışmalar çözüldü, testler/derlemeler tamamlandı ve GitHub `main` branch'ine push edildi (`d7f2386..ae39966`):

1. **🔄 Tam Senkronizasyon (Full Sync):**
   - Kerem'in `RoomSettingsModal` ve dinamik `maxGuesses` (4-8 tahmin hakkı) özellikleri ile bizim Açık Odalar Filtreleme ve Podyum Skor Tablosu özelliklerimiz tek bir çatı altında eksiksiz birleştirildi.
   - `git pull origin main` yaptığınızda her iki tarafın tüm geliştirmeleri 1:1 aynı ve hatasız çalışır durumdadır.

2. **🔍 Açık Odalar Dil & Süre Filtreleme Sistemi:**
   - Açık Odalar sayfasında oyuncuların hedef dillerine (`TR` / `EN`) ve istedikleri tur süresine (`90s`, `120s`, `150s`) göre anında filtreleme yapabileceği iki sütunlu kart yapısı ve ortada şık beyaz dikey ayırıcı çizgi hazırlandı.
   - Sonuç bulunamadığında kullanıcıyı yönlendiren dinamik boş durum ve sıfırlama butonu eklendi.

3. **🌐 Özel Açık Odalar Sayfası (Dedicated Public Rooms View):**
   - Açık odalar listesi, ana lobi karmaşasını önlemek için "Oda Kur" kartlarının altına şık bir **"Açık Odaları Gör"** navigasyon kartı olarak taşındı.
   - Tıklandığında bağımsız Açık Odalar görünümü açılır (Geri Dön, Canlı Liste, Anlık Yenileme butonu ve Hızlı Katılma özellikleri ile).

4. **🏆 5 Tur Sonu Nihai Skor Tablosu & Şampiyonluk Podyumu (`FinalScoreboard.tsx`):**
   - 5. turun bitiminde (`GAME_OVER`) otomatik açılan şampiyonluk podyumu (🥇 1. Altın Şampiyon, 🥈 2. Gümüş, 🥉 3. Bronz).
   - Tüm 8 oyuncunun toplam puanları, avatarları, oyuncu renkleri ve sıralama rozetleri.
   - Çift taraflı konfeti patlaması (`canvas-confetti`) ve zafer müziği (`playWinSound`).
   - Host için puanları ve turları temiz sıfırlayarak 1. turdan başlatan **"Play Again (5 Rounds)"** / **"Yeni Maç Başlat"** aksiyonu.

5. **📐 3 Sütunlu Masaüstü & Mobil Simetri Dengelemesi:**
   - Sağ panel ("Oyuncular"), odada başka rakip yokken herhangi bir metin göstermeden görünmez bir dengeleyici (`spacer`) olarak kalarak Wordle oyun tahtasını ve klavyeyi masaüstünde **tam ekran merkezinde (dead-center)** tutacak şekilde ayarlandı.
   - Mobilde (`< 768px`) dikey boşluk kalmaması için boş panel otomatik gizleniyor (`.panel-empty`).

6. **🌐 Günün Kelimesi TR/EN Dil İzolasyonu & Otomatik Sözlük Filtreleme:**
   - Günün kelimesinde TR ve EN tahtaları ve tahminleri birbirinden tamamen ayrıştırıldı.
   - Dil değiştirildiğinde veya tarayıcı önbelleğinde kalan geçersiz kelimeler (`RESİM` gibi İngilizce tahtaya taşmış kelimeler) anında filtrelenerek her dilin kendi saf tahtası ve ilerlemesi yüklenir.

7. **🎨 UI & Buton İkon Temizliği:**
   - Butonlardaki çift ikon/emoji önekleri (`🎮`, `🚪`) kaldırılarak yalnızca modern Lucide vektör ikonları ile sade ve şık görünüm sağlandı.

8. **🌐 Tam i18n Çoklu Dil Desteği:**
   - Takma ad değiştirme kutusu başlığı ("Oyuna Başlamak İçin Takma Adını Gir" / "Enter Your Nickname to Play"), "Kaydet / Save" butonu ve `RoomSettingsModal` (Oda Kurma Ayarları penceresi) seçili aktif arayüz diline (TR/EN) %100 duyarlı hale getirildi.

9. **🧪 Test ve Derleme Durumu:**
   - Sunucu tarafında tüm 8 kişilik çok oyunculu simülasyon ve güvenlik birim testleri %100 başarılı.
   - İstemci tarafında `tsc && vite build` (`npm run build`) 0 hata ile derlenmektedir.

---

## ⏩ Sıradaki Adım
* Kullanıcı yayın istediğinde tam özellikli ana arena değişikliğini onaylı hedef remote/branch'e gönderip Vercel ve Render dağıtımlarını sıralı olarak doğrulamak; yeni backend protokolü canlıya geçmeden frontend'i production'a yükseltmemek. Legacy projesine dağıtım yapmamak.
* Sohbet içinde görünmüş olan production Redis kimlik bilgisini yeniden döndürmek; yeni değeri paylaşmadan doğrudan Render secret olarak güncellemek ve eski değerin geçersiz olduğunu doğrulamak.
* Trafik artmadan önce Upstash komut/kota kullanımını ve Render cold start etkisini izlemek; ölçek ihtiyacı doğduğunda ücretli veya en az iki instance'lı staging ortamında gerçek multi-instance failover ve full `npm run test:load:full` senaryosunu çalıştırmak.
* Saatlik availability monitörü aktiftir; uygulama içi error rate, disconnect rate, matchmaking süresi ve p95 gecikme panoları ile olay bazlı alarm eşiklerini üretim trafiği oluşmadan önce tamamlamak.
* Özgün alan adı ve kurumsal e-posta, analytics/cookie consent gereksinimi, veri saklama politikası ve hukukçu onaylı gizlilik/şartlar metinlerini tamamlamak.
* İlk kullanıcı kohortunda Quick Match başarı oranı, eşleşme süresi, davet paylaşım oranı ve D1/D7 geri dönüşünü ölçerek küresel büyüme kararlarını gerçek veriye bağlamak.

