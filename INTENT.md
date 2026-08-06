# INTENT.md — Canlı Çok Oyunculu Wordle Platformu (Co-op & Rekabetçi)

> **Niyet Sözleşmesi**: Bu belge, plan ve geliştirme öncesinde projenin kapsamını, hedeflerini, kullanıcı işlerini (Jobs-to-be-Done), kesinleşmiş oyun mekaniklerini ve sınırlarını netleştirmek için hazırlanmıştır.

---

## Bağlam
* **Mevcut Durum:** Orijinal Wordle ve türevleri genellikle bireysel, asenkron ve tekil oturum odaklıdır.
* **Problem / Acı Noktası:** Arkadaş grupları veya online topluluklar Wordle'ı eşzamanlı (canlı) olarak yarışarak veya yan yana oynamak istediklerinde harici ekran paylaşımı veya mesajlaşma uygulamalarıyla çözüm aramaktadır.
* **Bariyerler:** Mevcut çok oyunculu oyunların çoğu zorunlu e-posta kaydı, şifre belirleme veya karmaşık kurulum gerektirerek anlık parti/oyun akışını baltalamaktadır.

---

## Hedef
Kullanıcıların herhangi bir üyelik veya kayıt engeli olmadan, anında tek başına "Günün Kelimesi"ni (süresiz) çözebileceği ya da 8 kişiye kadar public/private odalarda herkesin kendi tahtasında canlı yarışıp rakiplerinin renk matrislerini anlık izleyerek 5 tur boyunca puan topladığı, ultra hızlı ve modern bir web platformu sunmak.

---

## Kullanıcı
* **Hedef Kitle & Roller:**
  * **Hızlı Parti / Arkadaş Grupları:** Tek tıkla oda açıp linki paylaşıp oda yöneticisi başlattığı an yarışa girmek isteyenler.
  * **Gartic.io Tarzı Anonim Yarışçılar:** Public lobi listesinden aktif bir odaya takma adla girip anında 5 turluk kelime düellolarına katılmak isteyenler.
  * **Bireysel Günlük Oyuncular:** Günün global kelimesini klasik 6 denemede süresiz çözüp istatistik tutmak isteyenler.

* **Onboarding & Jobs-to-be-Done (JTBD) Çerçevesi:**
  * **Ana İş (Core Job):** *"Arkadaşlarımla veya çevrim içi oyuncularla bir araya geldiğimde, hiçbir form doldurmadan veya hesap açmadan anında bir lobiye girip canlı kelime yarışı yapmak istiyorum; böylece hem eğlenip hem de tatlı bir rekabet yaşayabilelim."*
  * **Mikro İşler (Situational Jobs):**
    1. **Durum (When):** Arkadaşlarımla Discord veya WhatsApp'tayken,
       * **İstek (I want to):** "Oda Kur" diyerek tek tıkla özel link üretmek,
       * **Sonuç (So that):** Arkadaşlarım linke tıklayıp sadece isim yazarak anında odama katılabilsin, host başlattığında oyun aksın.
    2. **Durum (When):** Yanımda arkadaşım yokken canlı bir rekabet aradığımda,
       * **İstek (I want to):** Public oda listesinden aktif bir lobiye katılmak,
       * **Sonuç (So that):** 90 saniyelik turlarda stratejik tahminlerle en az denemede kelimeyi bulup en yüksek puanı toplayabileyim.
    3. **Durum (When):** Günün kelimesini çözmek istediğimde,
       * **İstek (I want to):** Rahatça, süre baskısı olmadan günün 5 harfli bulmacasını tamamlamak,
       * **Sonuç (So that):** Günlük zihinsel egzersizimi yapıp başarı skorumu görebileyim.

---

## Başarı Kriteri
1. **Sıfır Sürtünmeli Giriş:** %0 zorunlu üyelik / e-posta; %100 takma ad (Guest) ve lobi bağlantısı üzerinden anında erişim.
2. **Hızlı Başlangıç Süresi:** Siteye girişten oda kurup ilk harfin girilmesine kadar geçen sürenin **< 10 saniye** olması.
3. **Canlı Matris Senkronizasyonu (Anti-Cheat & Heyecan):** 
   * Her oyuncu kendi 6 denemelik tahtasında oynar.
   * Rakiplerin tahtaları mini-grid olarak anlık renk durumlarıyla (Yeşil/Sarı/Gri) canlı gösterilir (harfler round bitene kadar gizlidir).
   * WebSocket iletim gecikmesi **< 100ms** olmalıdır.
4. **5 Tur & Stratejik Sıralama Puanlama Sistemi:**
   * Maçlar 5 turdan oluşur; her tur 90 saniyedir.
   * **Öncelik:** 1. Kriter az denemede doğru bilmek; 2. Kriter deneme sayısı eşitse erken bitirme (Timestamp).
   * Puan Dağılımı: 1.: 100p, 2.: 75p, 3.: 50p, 4.+: 25p, bilemeyen: 0p.
   * Bir oyuncu bildikten sonra diğer oyuncular da süre bitene kadar oynamaya devam eder.
   * 5 tur sonunda en çok puanı toplayan şampiyon olur.
5. **Oyun Modları & Dil Desteği:**
   * **Günün Kelimesi (Single):** Klasik 6 denemeli, süresiz günlük tekil mod.
   * **Özel Oda (Private Lobby - Maks 8 Kişi):** Arkadaşlarla link/kod ile kilitli yarışma (Host başlatır).
   * **Açık Oda (Public Lobby - Maks 8 Kişi):** Gartic.io benzeri lobi listesi (Host başlatır).
   * **Varsayılan Dil:** İngilizce (isteğe bağlı tek tıkla Türkçe seçeneği).
6. **Sözlük Doğruluğu & Hızlı Doğrulama:** 
   * İngilizce ve Türkçe doğrulanmış 5 harfli kelime listeleri (`Set` / `Trie` ile anlık < 2ms sunucu doğrulaması).

---

## Kapsam Dışı
* E-posta, telefon, OAuth (Google/Discord vb.) ile üyelik, şifre veya hesap oluşturma.
* Dahili yazılı sohbet kutusu (chat) veya sesli/görüntülü iletişim (ekran sadece odaklanmış oyun tahtası ve skorboarddan oluşur).
* Ödeme sistemleri, uygulama içi satın alımlar veya para birimleri.
* 5 harf haricindeki kelime uzunlukları (ilk fazda sabit 5 harf).
* Sunucu tarafında kalıcı veritabanı kullanıcı profili (tüm veriler anlık bellek / LocalStorage üzerindedir).

---

## Riskler ve Azaltma Planı
1. **Risk: Kelime Hilesi (Network Sniffing / Client Inspection)**
   * *Azaltma:* Hedef kelime istemciye (frontend) asla tur bitmeden gönderilmez. Doğrulama ve renk kodları (🟩, 🟨, ⬛) tamamen sunucuda hesaplanıp istemcilere iletilir.
2. **Risk: Eşzamanlı Çoklu Oyuncularda Bağlantı Kopması**
   * *Azaltma:* Her oyuncuya oturum bazlı benzersiz bir geçici `sessionToken` atanır; sayfa yenilendiğinde aynı odaya ve tahtaya anında geri bağlanılır.
3. **Risk: Türkçe/İngilizce Karakter & Sözlük Uyuşmazlıkları**
   * *Azaltma:* Dil bazlı harf normalizasyonu (`toLocaleUpperCase('tr-TR')` veya `toUpperCase()`) standartlaştırılır.
4. **Risk: Terk Edilen (Zombi) Odalar ve Bellek Şişmesi**
   * *Azaltma:* Tüm oyuncuları ayrılan veya 10 dakika boyunca hareketsiz kalan odalar otomatik imha edilir.
