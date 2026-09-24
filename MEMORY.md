# MEMORY.md — Proje Yol Günlüğü ve Karar Defteri

> **Devamlılık & Karar Hafızası**: Bu dosya, projede atılan her adımı, alınan tüm teknik/tasarımsal kararların gerekçelerini ve 8 duraklı ilerleme karnesini kronolojik olarak kayıt altında tutar. Gelecek oturumlarda model ve geliştirici buradan kaldığı yeri anında devralır.

---

## 📌 Proje Özeti ve Mevcut Durum
* **2026-09-24 kurtarma ve güvenlik yayını:** `07428c9` ile canlı backend mevcut ücretsiz Redis'e `cowordle:legacy:*` ayrı anahtarlarıyla oda anlık görüntüsü kaydediyor; son bir saatte etkin odaları restartta yüklüyor. İstemci `resume_room` ve oturum anahtarıyla kopan oyuncuyu aynı skor/oda kimliğine döndürüyor. `676b53e` eski callback yarışını çözdü. `0b1ca37` ve `507133c` Express bağımlılıklarındaki üç orta düzey uyarıyı giderdi; `npm audit` sıfır. Render `507133c` live, Vercel güncel paket `index-BopQGUFc.js`. Yerel `npm run check`, canlı iki oyunculu create/join/start/reconnect, Redis snapshot/cleanup ve health geçti. Ücretsiz plan korundu; 15 dakikalık uyku ve soğuk başlangıç gecikmesi devam ediyor.
* **2026-09-23 yayın tamamlandı:** Render ve Vercel yönetim girişleri kullanıcı tarafından onaylandı. `srv-da4t2jrncjis73f1upcg` eski `legacy-modes` dalını izliyordu; `main` olarak düzeltildi ve `0b8fadd` commit'i `dep-dapsfbs9v7es739p67og` ile live oldu. Vercel production eski `VITE_SOCKET_URL` override'ı yedek bağlantıyı kapatıyordu; production target kaldırılıp `dpl_Ckk8yhPnsR3aPPKdDPVPJRdMjjDA` yeniden dağıtıldı. Canlı paket `index-DM5A_vLY.js`. İki oyunculu özel oda/start/tahmin/gizli harfler testi ve gerçek tarayıcı WebSocket frame doğrulaması geçti; son ping örneği 248 ms, 390px yatay taşma ve JS hatası yok. Backend alanı engellenerek canlı proxy fallback ayrıca doğrulandı. GitHub Actions 35860591495 başarılı. Kullanıcı yaklaşık 7 USD/ay ücretli plana geçişi reddetti; ücretsiz plan korunacak. Kalıcı oda/oturum kurtarma ve free cold-start sınırlamaları devam ediyor; bunlar çözülmüş sayılmayacak.
* **2026-09-23 yayın devamı:** Kullanıcı canlıya yayın yetkisi verdi. `origin-kerem` (`mehmetkeremusta/cowordle`) main dalına sunucu `f903938`, ardından arayüz `0b8fadd` gönderildi. Vercel production başarılı; `play-cowordle.vercel.app` üzerinde gerçek tarayıcıda oda/start/tahmin ve 390px taşma kontrolü geçti. Render eski sürümde kaldı; kayıtlı CLI oturumu süresi dolduğu için resmi cihaz girişi kullanıcı onayı bekliyor. Vercel yönetim girişi de istendi; GitHub üzerinden arayüz yayını erişim beklemeden tamamlandı. Render servis kimliği `srv-da4t2jrncjis73f1upcg`; eski backend yayını kontrol edilmeden tüm lansman tamamlandı denmemeli. Güncel durum `RELEASE_CHECK.md`.
* **2026-09-23 performans/yayın kontrolü:** Doğru hedef `play-cowordle.vercel.app` ve bu çalışma ağacıdır. Doğrudan Socket.IO yolundaki son `/` düzeltildi; WebSocket + Vercel polling yedeği hazırlandı. Canlı beş örnekte ortanca 399 → 242 ms; bu ölçüm yük testi değildir. Ping zaman aşımı, tahmin/lobi beklemeleri, sayaç çift azaltımı, hücre timer temizliği ve kopuşta eski tahtada kalma düzeltildi. Günlük oyun lazy-load ile ana paket yaklaşık 578 → 364 KB. Canlı tahmin harfleri kişiselleştirilmiş snapshot ile rakiplerden gizlendi. Detay ve kalan hosting/kalıcı oturum sınırları `RELEASE_CHECK.md` içinde. Değişiklikler canlıya gönderilmedi.
* **Proje Adı:** Canlı Çok Oyunculu Wordle (Co-op & Versus) — **cowordle**
* **GitHub Reposu:** [https://github.com/ahmetfurkanyasarr/cowordle](https://github.com/ahmetfurkanyasarr/cowordle)
* **Temel Hedef:** Sıfır sürtünmeyle (üyeliksiz, takma adla) arkadaş gruplarının ve çevrim içi oyuncuların 8 kişiye kadar 5 turluk canlı kelime düelloları yapabildiği modern bir web platformu.
* **Mevcut Durum (2026-09-13):** 🟢 Tam çok-modlu sürüm ana **CoWordle** ürünüdür. Vercel proje adı `cowordle`, kullanıcı adresi [play-cowordle.vercel.app](https://play-cowordle.vercel.app) ve production dalı `main` olarak seçildi. Classic/Team, Word Rush, Survival, Relay Race, Secret Word, Duel, Hard ve Hardcore aktiftir. Günlük Kelime istatistikleri cihazda ve TR/EN için ayrı tutulur; her günlük bulmaca bir kez sayılır, gerçek gün serisi ve 1–6 tahmin dağılımı gösterilir. Oda motoru bellekte olduğu için ücretsiz backend uyku/restart sırasında aktif odalar kaybolabilir.

---

## 🏛️ Karar Defteri (Architecture & Design Decision Records)

| Tarih | Konu / Karar | Alınan Karar | Gerekçe & Detay |
| :--- | :--- | :--- | :--- |
| **2026-09-13** | **Günlük Kelime istatistikleri** | Genel “kişisel oyun” sayacı yerine TR/EN bazlı günlük bulmaca istatistikleri kullanılacak; oynanan gün, kazanma oranı, gerçek takvim serisi, en uzun seri ve tahmin dağılımı cihazda tutulacak. | Üyelik sistemi olmadan anlamlı oyuncu geri bildirimi sunmak; yeniden yükleme veya pratik sıfırlamada aynı günlük sonucu ikinci kez saymamak. Ürün/sahip analitiği lansman sonrasına ertelendi. |
| **2026-09-07** | **Tam modlu sürüm ana ürün** | Ayrı Legacy ürün ayrımı sona erdi; tam modlu Vercel projesi `cowordle` adını ve `play-cowordle.vercel.app` adresini kullanır. | Kullanıcının açık tercihi: eklenen modlar kalabalık kabul edilmiyor ve hiçbir özellik kaldırılmayacak. |
| **2026-08-06** | **Kullanıcı Girişi** | Sıfır Kayıt (Zero-Auth) / Yalnızca Takma Ad | Arkadaş gruplarının linke tıklar tıklamaz oyuna başlamasını sağlamak; form doldurma sürtünmesini sıfırlamak. |
| **2026-08-06** | **Oyun Formatı** | 5 Tur (5 Rounds) & Tur Başına 90 Saniye | Çok kısa olmayan, aşırı da uzamayan ideal rekabet dengesi; 5 tur sonunda en çok puanı toplayan kazanır. |
| **2026-08-06** | **Günün Kelimesi** | Süresiz (Tekil Mod) | Klasik Wordle rahatlığında, zaman baskısı olmadan günlük zihinsel egzersiz yapılması. |
| **2026-08-06** | **Oda Başlatma** | Oda Yöneticisi (Host) Başlatır | Public ve private odalarda host oyuncuların hazır olduğunu teyit ederek maçı kontrol eder. |
| **2026-08-06** | **Puanlama Sıralaması** | 1. Az Deneme Sayısı, 2. Erken Bitirme (Timestamp) | Stratejik kelime tahminini ödüllendirmek, rastgele harf sallama yerine az denemede doğru bileni öne geçirmek. |
| **2026-08-06** | **Oda Kapasitesi & Kodu** | Maksimum 8 Oyuncu / 6 Haneli Kod (örn: `WDL-842`) | Temiz mobil/desktop grid yerleşimi, kolay paylaşılabilir ve akılda kalıcı oda kodları. |
| **2026-08-06** | **Ses Efektleri** | Web Audio FX (Sessize Alma Toggle'lı) | Tuşlama (`pop`), satır çevirme (`flip`), hata (`shake`) ve galibiyet anında tatmin edici geri bildirim. |
| **2026-08-06** | **Anti-Cheat & Matris** | Harfler Gizli, Sadece Canlı Renkler (🟩/🟨/⬛) | Rakiplerin ilerlemesini canlı izletip heyecan yaratırken, kelimenin kopya çekilmesini engellemek. Doğrulama tamamen sunucuda yapılır. |
| **2026-08-06** | **Arayüz Sınırları** | Yalnızca Oyun Tahtası (Chat/Sohbet Yok) | Dikkat dağıtıcı unsurları kaldırarak oyuncuyu tamamen bulmaca ve süre heyecanına odaklamak. |
| **2026-08-06** | **Dil Desteği** | Varsayılan İngilizce (EN), İsteğe Bağlı Türkçe (TR) | Global erişilebilirlik sağlarken yerel kullanıcıların da Türkçe 5 harfli kelimelerle rahatça oynayabilmesi. |
| **2026-08-06** | **Port & Monorepo** | Server: `3001`, Client: `5173` (NPM Workspaces) | Bağımsız, temiz, TypeScript ve Socket.io tam uyumlu monorepo mimarisi. |
| **2026-08-22** | **Legacy İzolasyonu** | Son tam çok-modlu sürüm ayrı `legacy-modes` branch'inde, ayrı frontend ve backend ile çalışır; ana Classic production ile oda, trafik veya deployment paylaşmaz. | Word Rush, Survival, Relay, Secret Word, Duel ve Hardcore modlarını arkadaşlarla korurken ana ürünün sade, dayanıklı ve ölçeklenebilir mimarisini bozmamak. |

---

## 🚦 8 Duraklı İlerleme Karnesi (Milestone Progress)

- [x] **1. Durak: Niyet Sözleşmesi (`INTENT.md`)** — Problem, hedef, JTBD onboarding, kapsam dışı ve riskler netleştirildi.
- [x] **2. Durak: Tasarım Anayasası (`DESIGN.md`)** — Google Labs standardında 5 bölüm, renk hafızası, tipografi ve başarı ölçütleri yazıldı.
- [x] **3. Durak: Yol Günlüğü & Hafıza (`MEMORY.md`)** — Alınan tüm kararlar gerekçeleriyle arşivlendi ve yol haritası çıkarıldı.
- [x] **4. Durak: Geliştirme Manifestosu & Teknik Doküman (`AGENTS.md` & `TRD.md`)** — Karpathy anayasası, WebSocket protokolü, Web Audio FX ve veri modelleri mühürlendi.
- [x] **5. Durak: MVP Yol Haritası (`ROADMAP.md`)** — 7 fazlı teknik yapılabilirlik ve aşamalı teslimat planı çıkarıldı.
- [x] **6. Durak: Proje İskeleti ve Teknoloji Kurulumu (Faz 1)** — Monorepo kuruldu, canlı WebSocket ping-pong test edildi ve GitHub reposuna push edildi.
- [x] **7. Durak: Sözlük Motoru, Lobi ve Canlı Oyun Senkronizasyonu (Faz 2-5)** — Anti-cheat sözlük motoru, 8 kişilik odalar, 5 tur x 90s döngüsü ve canlı mini matrisler tamamlandı.
- [ ] **8. Durak: Onboarding, Günün Kelimesi, Testler & Yayına Hazırlık (Faz 6-7)** — 2026-09-23: performans ve donma düzeltmeleri, sunucu ve 14 masaüstü/mobil regresyon senaryosu, production build doğrulaması. Canlı dağıtım, uyumayan backend ve restart/oturum kalıcılığı tamamlanmadan kesintisiz geniş lansman bitmiş sayılmaz; `RELEASE_CHECK.md`.

---

## 📅 Yol Günlüğü (Chronological Action Log)

* **2026-09-13** — **[Günlük Kelime İstatistikleri v2]**: Eski, her component mount işleminde sonucu yeniden sayabilen genel sayaç kaldırıldı. Türkçe ve İngilizce günlük bulmacalar ayrı istatistiklere geçirildi; her tarih yalnızca bir kez sayılıyor, seri ardışık UTC günlerine göre hesaplanıyor ve 1–6 tahmin dağılımı gösteriliyor. Kaçırılan gün, tekrar kayıt, dil izolasyonu ve dağılım senaryoları doğrulandı; tüm lint, sunucu testleri, mod entegrasyonları ve production build başarılı geçti. Ürün/sahip analitiği lansman sonrasına ertelendi.

* **2026-08-06 22:50** — Proje başlangıcı. Standart 6 başlıklı [INTENT.md](INTENT.md) oluşturuldu.
* **2026-08-06 22:55** — Co-op ve rekabet mekanikleri netleştirildi; anlama seviyesi 10/10'a ulaştı.
* **2026-08-06 22:58** — Google Labs formatında [DESIGN.md](DESIGN.md) hazırlandı.
* **2026-08-06 23:02** — 8 kişilik odalar, 5 tur x 90s, sıralı puanlama, varsayılan EN + TR kararları alındı.
* **2026-08-06 23:25** — Karpathy Reposu incelendi; [AGENTS.md](AGENTS.md) manifestosu yazıldı.
* **2026-08-06 23:41** — [TRD.md](TRD.md) teknik gereksinimler ve WebSocket protokolü dokümanı oluşturuldu.
* **2026-08-06 23:43** — Ses efektleri (Web Audio), 6 haneli oda kodları (`WDL-842`) ve Port (3001/5173) yapılandırması onaylandı.
* **2026-08-06 23:46** — 7 fazlı [ROADMAP.md](ROADMAP.md) oluşturuldu.
* **2026-08-06 23:59** — **Faz 1 Başarıyla Tamamlandı:** Monorepo (`server/` + `client/`) kuruldu, Express & Socket.io (Port 3001) ve Vite React TS (Port 5173) eşzamanlı ayağa kaldırıldı. Canlı WebSocket ping-pong (<10ms) ve sıfır hatalı production derlemesi (`npm run build`) test edildi.
* **2026-08-07 00:08** — Tüm proje [github.com/ahmetfurkanyasarr/cowordle](https://github.com/ahmetfurkanyasarr/cowordle) reposuna başarıyla push edildi.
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
  - Ayrıntılı rapor: [`COWORDLE-DETAYLI-WEBSITE-AUDIT-RAPORU.md`](COWORDLE-DETAYLI-WEBSITE-AUDIT-RAPORU.md).

* **2026-08-22** — **[CoWordle Legacy Ayrıştırma ve Güvenlik Turu]**:
  - Son tam çok-modlu commit `7446889` izole bir worktree ve `legacy-modes` branch'ine çıkarıldı. Classic/Team, Word Rush, Survival, Relay Race, Secret Word, Duel ve Hardcore korunurken ana production koduna dokunulmadı.
  - Frontend `CoWordle Legacy` olarak markalandı; ayrı Vercel frontend + ayrı Render Free Socket.IO backend sözleşmesi, kesin-origin CORS ve örnek environment dosyaları eklendi. `render.yaml`, GitHub Actions Legacy CI ve deployment devri için `LEGACY.md` oluşturuldu.
  - Vite 8.2.2 ve güncel build araçlarına geçildi; `npm audit` 0 bilinen açık döndürüyor. Dinamik tahmin hakkı satır doğrulaması düzeltildi ve RateLimiter temizleme sayacı test süreçlerini açık tutmayacak hale getirildi.
  - Secret Word modunda tüm oyuncuların gelecek gizli kelimelerini oda yayınında görebilmesine yol açan sızıntı kapatıldı. Sunucu artık yalnızca seçim yapıldı bilgisini yayınlıyor; oyuncunun kendi kelimesi yalnızca kendi tarayıcı oturumunda tutuluyor.
  - Doğrulama: TypeScript lint ve production build başarılı; validator testleri, güvenlik/rate-limit 24/24 ve sekiz oyunculu simülasyon 56/56 geçti. Yeni Legacy entegrasyon testi bütün modlarda oda kurma, ikinci oyuncu katılımı ve doğru başlangıç durumunu; ayrıca Secret Word gizliliğini doğruladı.
  - Ayrı ücretsiz Render servisi (`srv-da4t2jrncjis73f1upcg`) ve ayrı Vercel projesi (`prj_IgPF0gRUwMNq6gz8aLpi9Me6AkqJ`) oluşturuldu. Vercel root `client`, Render root `server`, iki tarafta da production branch `legacy-modes` olarak ayarlandı.
  - Canlı doğrulama: Vercel sayfası HTTP 200; gerçek Chrome'da backend bağlantısı, oda ayarları ve bütün eski mod seçenekleri hatasız; gerçek Origin/CORS üzerinden iki Socket.IO istemcisiyle Duel odası create/join/start başarılı. Canlı adres: [https://cowordle-legacy.vercel.app](https://cowordle-legacy.vercel.app).
  - Render Free soğuk başlangıcında eski arayüzün tüm sayfayı “internet yok” perdesiyle kilitlemesi düzeltildi. Socket.IO bağlantı zaman aşımı 70 saniyeye çıkarıldı, polling ile güvenilir uyandırma + WebSocket yükseltmesi ve `/health` warm-up eklendi. Tam ekran perde yerine süreyi gösteren, yeniden deneme düğmeli ve arayüzü engellemeyen bağlantı kartı kullanılıyor; PWA eski cache'leri otomatik temizleyip yeni sürümü devralıyor.
  - Bazı kullanıcı ağlarında `onrender.com` bağlantısının tarayıcıdan engellenmesi üzerine Vercel external rewrite reverse proxy eklendi. Production istemcisi artık health ve Socket.IO polling trafiğini yalnızca `cowordle-legacy.vercel.app` same-origin yollarından gönderiyor; Render adresi tarayıcı tarafından doğrudan çözülmüyor. Proxy health, Socket.IO handshake ve gerçek iki-oyunculu akış canlıda doğrulandı.
  - Production Socket.IO adresi koşulsuz olarak Vercel same-origin'e sabitlendi; eski `VITE_SOCKET_URL` değeri yalnızca yerel geliştirmede kullanılabiliyor. Üretim bundle'ında doğrudan Render URL'si bulunmadığı ayrıca doğrulandı.
  - Legacy çevrimdışı oynanamadığı için PWA üretimi kaldırıldı. `/sw.js` artık eski Workbox önbelleklerini silen, açık sekmeleri ağ sürümüne taşıyan ve kendisini unregister eden emekliye ayırma worker'ıdır; böylece eski socket bundle'ı cihazlarda kalıcı olamaz.

---

## 📢 Ajanlar Arası Mesaj Kutusu (Handover Note for Kerem & Aurelia)

> **Kime:** Kerem & Aurelia (Frontend / Fullstack Asistanı)  
> **Kimden:** Ahmet & Antigravity  
> **Tarih:** 2026-08-09 00:20  
> **Durum:** 🟢 **Faz 1 - Faz 7 Eksiksiz Tamamlandı! Tüm Özellikler Canlıya Hazır.**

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

## ⏩ Sıradaki Adım (Next Step for Kerem & Aurelia / Ortak Faz 7)
* `git pull origin main` ile son güncellemeleri çekmek.
* Canlı yayına alma (Vercel / Render / Railway vb.) ve genel kullanıcı kabul testleri.

