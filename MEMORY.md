# MEMORY.md — Proje Yol Günlüğü ve Karar Defteri

> **Devamlılık & Karar Hafızası**: Bu dosya, projede atılan her adımı, alınan tüm teknik/tasarımsal kararların gerekçelerini ve 8 duraklı ilerleme karnesini kronolojik olarak kayıt altında tutar. Gelecek oturumlarda model ve geliştirici buradan kaldığı yeri anında devralır.

---

## 📌 Proje Özeti ve Mevcut Durum
* **Proje Adı:** Canlı Çok Oyunculu Wordle (Co-op & Versus) — **cowordle**
* **GitHub Reposu:** [https://github.com/ahmetfurkanyasarr/cowordle](https://github.com/ahmetfurkanyasarr/cowordle)
* **Temel Hedef:** Sıfır sürtünmeyle (üyeliksiz, takma adla) arkadaş gruplarının ve çevrim içi oyuncuların 8 kişiye kadar 5 turluk canlı kelime düelloları yapabildiği modern bir web platformu.
* **Mevcut Durum:** 🟢 **Faz 1 Tamamlandı & GitHub'a Push Edildi!** — **Faz 2 (Anti-Cheat Sözlük Motoru)** aşamasına hazır.

---

## 🏛️ Karar Defteri (Architecture & Design Decision Records)

| Tarih | Konu / Karar | Alınan Karar | Gerekçe & Detay |
| :--- | :--- | :--- | :--- |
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

---

## 🚦 8 Duraklı İlerleme Karnesi (Milestone Progress)

- [x] **1. Durak: Niyet Sözleşmesi (`INTENT.md`)** — Problem, hedef, JTBD onboarding, kapsam dışı ve riskler netleştirildi.
- [x] **2. Durak: Tasarım Anayasası (`DESIGN.md`)** — Google Labs standardında 5 bölüm, renk hafızası, tipografi ve başarı ölçütleri yazıldı.
- [x] **3. Durak: Yol Günlüğü & Hafıza (`MEMORY.md`)** — Alınan tüm kararlar gerekçeleriyle arşivlendi ve yol haritası çıkarıldı.
- [x] **4. Durak: Geliştirme Manifestosu & Teknik Doküman (`AGENTS.md` & `TRD.md`)** — Karpathy anayasası, WebSocket protokolü, Web Audio FX ve veri modelleri mühürlendi.
- [x] **5. Durak: MVP Yol Haritası (`ROADMAP.md`)** — 7 fazlı teknik yapılabilirlik ve aşamalı teslimat planı çıkarıldı.
- [x] **6. Durak: Proje İskeleti ve Teknoloji Kurulumu (Faz 1)** — Monorepo kuruldu, canlı WebSocket ping-pong test edildi ve GitHub reposuna push edildi.
- [ ] **7. Durak: Sözlük Motoru, Lobi ve Canlı Oyun Senkronizasyonu (Faz 2-5)** — Anti-cheat sözlük motoru, 8 kişilik odalar, 5 tur x 90s döngüsü ve canlı mini matrisler.
- [ ] **8. Durak: Onboarding, Günün Kelimesi, Testler & Yayına Hazırlık (Faz 6-7)** — JTBD karşılama sayfası, ses efektleri, mobil uyum ve production build doğrulaması.

---

## 📅 Yol Günlüğü (Chronological Action Log)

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

---

## ⏩ Sıradaki Adım (Next Step for Continuity)
* **Faz 2:** TR/EN 5 harfli kelime havuzları, $O(1)$ `Set` mimarisi ve iki geçişli (two-pass) anti-cheat renk doğrulama motorunun yazılması.
