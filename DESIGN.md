# DESIGN.md — Canlı Çok Oyunculu Wordle Tasarım Sözleşmesi

> **2026-08-28 güncellemesi:** Kullanıcı özellik azaltma kararını iptal etti. Modlar, Hard/Hardcore, takımlar, oda ayarları ve isteğe bağlı sohbet ana üründe korunur. Aşağıdaki metin ilk-faz tasarım geçmişidir; güncel özellik/puanlama kapsamı `AGENTS.md`, `MEMORY.md` ve `FEATURE_RESTORATION.md` içindedir.

> **Google Labs Standardı**: Beş bölüm, ölçülebilir kararlar ve gerekçeler zinciri. Bu belge arayüz, deneyim, mimari ve görsel tasarım kararlarının tek anayasasıdır.

---

# Problem
* **Eşzamanlı Sosyal Deneyim Eksikliği:** Orijinal Wordle asenkron ve tekil oturum odaklıdır. İnsanlar aynı anda bir araya gelip kelime düellosu yapmak istediklerinde harici ekran paylaşımı veya mesajlaşma araçlarına bağımlı kalmaktadır.
* **Kayıt ve Kurulum Sürtünmesi:** Çok oyunculu web oyunlarının çoğu e-posta ve şifre kaydı isteyerek partinin hızını kesmekte; arkadaş grupları oyuna başlamadan önce dakikalar kaybetmektedir.
* **Görsel Geri Bildirim ve Anti-Cheat Çıkmazı:** Rakiplerin ne yaptığını canlı izleyememek rekabet heyecanını düşürmekte; harfleri açık göstermek ise kopya çekilmesine yol açmaktadır.

---

# Hedef kullanıcı
* **Hızlı Parti Oyuncuları (Arkadaş Grupları):** Kayıt olmadan tek bir link ile odaya katılıp hemen yarışmak isteyen sosyal kitle.
* **Rastgele / Anonim Rekabetçiler:** Public lobi listesinden istediği odaya girip yabancılarla 5 turluk kelime düellolarına katılmak isteyenler.
* **Günün Kelimesi Müdavimleri:** Her gün tek başına 5 harfli global bulmacayı süresiz ve rahatça çözüp istatistik tutmak isteyen bireysel kullanıcılar.

---

# Çözüm yaklaşımı
* **Sıfır Giriş (Zero-Auth) & Misafir Akışı:** Sadece bir takma ad (Nickname) girilerek tek tıkla oda oluşturma veya açık lobiye katılma.
* **Lobi ve Oda Boyutu:** 
  * Maksimum **8 oyuncu** kapasiteli public ve private lobiler.
  * **Oda Yönetimi:** Oyun oda yöneticisi (Host) tarafından istendiği an "Oyunu Başlat" butonuyla başlatılır.
  * **Dil Seçeneği:** Varsayılan **İngilizce (EN)**, istendiğinde tek tıkla **Türkçe (TR)** geçişi.
* **Maç Yapısı ve Puanlama:**
  * Maçlar toplam **5 turdan (5 Rounds)** oluşur.
  * Her tur için süre **90 saniyedir** (Günün Kelimesi tekil modunda süre sınırsızdır).
  * **Sıralama Önceliği:** 1. Kriter: Daha az denemede doğru bulan öne geçer; 2. Kriter: Deneme sayısı eşitse daha erken tamamlayan (Timestamp) öne geçer.
  * Tur Puan Dağılımı: 1.: 100p, 2.: 75p, 3.: 50p, 4.+: 25p, bilemeyen/süre biten: 0p.
  * Bir oyuncu bildiğinde tur durmaz; **tüm oyuncular bilene veya 90 saniye bitene kadar** devam eder.
  * 5 turun sonunda en yüksek toplam puana ulaşan oyuncu maçın şampiyonu olur.
* **Çift Katmanlı Arayüz (Oyuncu Tahtası + Canlı Matrisler):**
  * **Merkez:** Oyuncunun kendi 6 satırlık büyük oyun tahtası ve sanal klavyesi.
  * **Yan/Üst Panel:** Rakiplerin 6x5 mini ızgaraları (yalnızca 🟩 Yeşil, 🟨 Sarı, ⬛ Gri renk durumları canlı akar; harfler round bitene kadar gizlidir).
* **Anti-Cheat Sunucu Mimarisi:**
  * Hedef kelime istemciye (frontend) asla gönderilmez.
  * Tahminler sunucuda doğrulanır (`Node.js/Socket.io` + In-Memory `Set`), istemcilere sadece renk durumları senkronize edilir.

---

# Tasarım prensipleri

### 1. Renk Paleti ve Gerekçeleri (Color System & Decision Memory)
* **Koyu Slate Arka Plan (`#0F172A` / `#1E293B`):** Göz yorgunluğunu önler, modern ve odaklanmış bir oyun salonu hissi verir.
* **Doğru Konum / Yeşil (`#22C55E` - Emerald/Green 500):** Klasik Wordle yeşili ile WCAG AA kontrast standardını sağlar; anında başarı hissi uyandırır.
* **Yanlış Konum / Sarı (`#EAB308` - Amber 500):** Dikkat çekici, koyu arka planda yüksek görünürlük sunan net uyarı tonu.
* **Bulunmayan Harf / Koyu Gri (`#334155` - Slate 700):** Aktif olmayan harfleri arka plandan ayıran ama dikkati dağıtmayan nötr ton.
* **Vurgu & Aksiyon / Neon Indigo (`#6366F1`):** "Oda Kur", "Katıl", "Oyunu Başlat" gibi birincil aksiyon butonlarında modern bir kimlik yaratır.

### 2. Tipografi (Typography)
* **Yazı Tipi:** `Inter` veya `Plus Jakarta Sans` (Google Fonts).
* **Gerekçe:** Geometrik, harf genişlikleri dengeli ve 5 harfli grid hücrelerinde harflerin kusursuz ortalanmasını sağlayan modern sans-serif yapısı.
* **Hiyerarşi:**
  * Başlıklar: Bold / ExtraBold (700-800)
  * Grid Harfleri: Bold (700), büyük harf (uppercase)
  * Puan, Tur (Round 3/5) & Süre Sayaçları (90s): Monospace / Tabular rakamlar (`font-mono`) ile değişimlerde kayma/titreme önlenir.

### 3. Arayüz & Etkileşim Kuralları (UI/UX)
* **Sadece Oyun Tahtası:** Chat kutusu, açılır pop-up veya reklam kalabalığı kesinlikle yasaktır. Tüm odak tahtada, süre sayacında ve rakip mini matrislerindedir.
* **Mikro-Animasyonlar:**
  * Harf girişi: Hafif `pop` / `scale(1.1)` ölçeklenme.
  * Satır doğrulaması: Sırayla 0.1s gecikmeli 3D `flip` kart dönüşü.
  * Hatalı/Geçersiz kelime: Yatay `shake` titreme efekti.
* **Tam Klavye & Mobil Desteği:**
  * Masaüstünde fiziksel klavye (Enter/Backspace/Harfler).
  * Mobilde ekran boyutuna göre otomatik ölçeklenen ergonomik Q/Türkçe dokunmatik klavye.
* **Erişilebilirlik (A11y):** WCAG AA kontrast uyumu, ekran okuyucular için ARIA durum etiketleri.
* **Nezih ve Etken Dil:** Hatalar doğrudan ve kibar bildirilir ("Kelime sözlükte bulunamadı", "Oda bağlantısı koptu, yeniden bağlanılıyor...").

---

# Başarı ölçütleri
1. **İlk Boya & Yükleme Hızı:** LCP (Largest Contentful Paint) **< 1.2 saniye**, TBT (Total Blocking Time) **< 50ms**.
2. **Odaya Katılım Süresi:** Ana sayfadan bir public/private odaya katılıp hazır duruma geçme süresi **< 5 saniye**.
3. **Senkronizasyon Akıcılığı:** 8 oyunculu bir odada rakip tahmin renklerinin diğer oyuncuların ekranına yansıma süresi **< 100ms**.
4. **Erişilebilirlik Puanı:** Lighthouse Accessibility skoru **>= 95/100**.
5. **Hata Oranı:** Geçersiz WebSocket durumu veya senkron kopması oranı **< %0.1**.
