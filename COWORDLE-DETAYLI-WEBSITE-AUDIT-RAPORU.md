# CoWordle — Detaylı Website, Ürün ve Küreselleşme Denetimi

**Denetim tarihi:** 16 Ağustos 2026  
**Canlı adres:** <https://cowordle-client.vercel.app/>  
**İncelenen kapsam:** Canlı ürün, masaüstü ve mobil arayüz, kullanıcı akışları, kaynak kod, PWA, SEO, erişilebilirlik, performans, güvenlik, gerçek zamanlı mimari, ürün stratejisi, büyüme ve küreselleşme  
**Rapor tipi:** Lansman öncesi ürün/teknik denetim — kod değişikliği yapılmadan durum tespiti ve yol haritası

---

## 1. Yönetici özeti

CoWordle'ın temeli iyi: kayıt istemeden odaya girme, Türkçe ve İngilizce kelime havuzları, sunucu taraflı çok oyunculu doğrulama, canlı rakip matrisleri, farklı oyun modları, renk körü modu, karanlık/açık tema ve sonuç paylaşımı gibi doğru ürün parçaları var. Ürün bir “teknik demo”dan daha ileride ve oynanabilir bir MVP olma potansiyeline sahip.

Ancak bugün küresel lansmana hazır değil. Bunun ana nedeni özellik eksikliği değil; ürünün en kritik halkalarının henüz güvenilir, anlaşılır ve büyümeye uygun bir bütün oluşturmaması:

1. **Mobil ana sayfa 390 px genişlikte yatay olarak kesiliyor.** İkinci oda kartı ve “Katıl” düğmesinin bir bölümü ekran dışında kalıyor. Bu, güncel telefonların önemli bir bölümünü doğrudan etkileyen P0 bir kullanılabilirlik hatasıdır.
2. **İlk değer anı yeterince hızlı değil.** Kullanıcının önünde üç ayrı yön (günün kelimesi, gizli oda, açık oda), oda ayarları ve kodla katılım var; fakat küresel ürün için en önemli CTA olan “Hemen rakip bul” yok.
3. **Boş lobi problemi var.** Denetim sırasında açık oda listesi boştu. Kullanıcı bir “global oda” kursa bile başka oyuncu gelmeyebilir. Eşzamanlı çok oyunculu ürünlerde bu durum büyüme başlamadan büyümeyi durduran bir soğuk başlangıç döngüsüdür.
4. **Marka ve arama alanı kalabalık.** “Cowordle” adıyla hâlihazırda indekslenmiş başka siteler, eski oyunlar ve uygulamalar bulunuyor. Ayrıca “WORDLE” The New York Times adına kayıtlı bir markadır. Mevcut isim hem SEO rekabeti hem de marka riski yaratıyor.
5. **SEO yüzeyi neredeyse yok.** `robots.txt`, `sitemap.xml`, canonical, Open Graph, Twitter Card, `hreflang`, yapılandırılmış veri ve indekslenebilir açıklayıcı sayfalar yok. Arama sırasında canlı Vercel alan adı sonuçlarda görünmedi; aynı isimli başka bir ürün öne çıktı.
6. **Erişilebilirlik seviyesi düşük.** Kaynak kodda `aria-*` niteliği ve `role="dialog"` kullanımı sıfır. Modal odak yönetimi/focus trap yok, logo tıklanabilir `div`, ikon düğmelerinin erişilebilir adları yok ve viewport yakınlaştırması kapatılmış.
7. **Gerçek zamanlı mimari tek sunucu ve bellek içi oda durumuna bağlı.** Yeniden başlatma/dağıtım odaları siler; yatay ölçeklemede sunucular oda durumunu paylaşmaz. Mobil ağ değişimi veya kısa kopmada oyuncu odadan düşer; oluşturulan `sessionToken` istemcide yeniden bağlanmak için kullanılmıyor.
8. **Güven ve güvenlik katmanı lansman seviyesinde değil.** CORS bütün origin'lere açık, özel oda kodları yalnızca 900 olasılıktan oluşuyor, rate limit Socket ID bazlı olduğu için yeniden bağlanmayla aşılabilir, WebSocket mesajlarında bazı üyelik kontrolleri eksik ve temel güvenlik başlıkları görünmüyor.
9. **Sohbet özelliği ürün anayasasıyla çelişiyor ve küresel moderasyon yükü doğuruyor.** Mevcut `AGENTS.md` oyun içi yazılı sohbeti açıkça yasaklıyor; buna rağmen istemci ve sunucuda serbest metin sohbet bulunuyor. Faz 1 için tepkiler/hazır ifadeler daha güvenli ve daha odaklıdır.
10. **Ölçüm yok.** Aktivasyon, oyun başlatma başarısı, bekleme süresi, kopma oranı, tekrar oynama, paylaşım ve geri dönüş davranışları izlenmediği için hangi iyileştirmenin işe yaradığını bilmek mümkün değil.

### Nihai hüküm

Ürün **umut veren bir MVP**, fakat şu an **küresel ürün değil**. Önce “telefonumda açıldı → tek dokunuşla oyun buldum → bağlantı kopmadan bitirdim → sonucu paylaştım → ertesi gün geri geldim” zinciri kusursuzlaştırılmalı. Yeni mod eklemek bu aşamada kaliteyi artırmaz; tersine oda havuzunu parçalayarak eşleşmeyi zorlaştırır.

**Önerilen strateji:** Özellik sayısını değil, çekirdek döngünün güvenilirliğini ve dağıtımını büyütmek.

---

## 2. Denetim yöntemi ve doğrulanan kanıtlar

Bu rapor genel website tavsiyelerinden ibaret değildir. Aşağıdaki kontroller gerçekleştirildi:

- Canlı ana sayfa ve dağıtılan HTML incelendi.
- 1440×1200 masaüstü ve 390×844 mobil ekran görüntüleri alındı.
- Canlı backend `/health` uç noktası test edildi: `200 OK`.
- Canlı Socket.IO polling el sıkışması test edildi: `200 OK` ve geçerli `sid` döndü.
- Gerçek `socket.io-client` ile WebSocket bağlantısı kuruldu ve `get_public_rooms` olayı başarıyla çağrıldı.
- Canlı frontend JavaScript paketi ölçüldü: yaklaşık **569.581 bayt ham JS**.
- Canlı `robots.txt`, `sitemap.xml`, Apple touch icon ve mask icon uçları test edildi: `404`.
- PWA ikon dosyaları incelendi: isimleri 192×192 ve 512×512 olmasına rağmen gerçek dosyalar **1×1 piksel ve 70 bayt**.
- Kaynak kod tarandı: **69 `any` kullanımı**, **472 inline style nesnesi**, **0 `aria-*`**, **0 dialog rolü**.
- TypeScript kontrolü son doğrulamada hem client hem server için geçti.
- Tam Vite build, denetim ortamının workspace üst dizinine erişim kısıtı nedeniyle tamamlanamadı; bu sonuç proje hatası olarak sınıflandırılmadı.
- `npm audit` sonucu: 0 kritik, 2 yüksek, 1 orta seviye bulgu. Bulgular Vite/esbuild/nanoid zincirinde; çoğu geliştirme aracı bağlamında, yine de planlı yükseltme gerekiyor.
- Google PageSpeed API ile ölçüm denendi; API `429 Too Many Requests` verdiği için rapora uydurma Lighthouse puanı eklenmedi.

### Görsel kanıtlar

**Masaüstü ana lobi:**

![CoWordle masaüstü ana lobi](audit-local-desktop.png)

**390 px mobil görünüm — sağ taraf kesiliyor:**

![CoWordle mobil yatay kesilme](audit-local-mobile.png)

> Not: Ekran görüntüsü alınırken canlı sayfadaki headless tarayıcı WebSocket oturumu kuramadığı için bağlantı katmanı da ayrıca yakalandı. Bağımsız Socket.IO istemcisi canlı backend'e başarılı biçimde bağlandığından “backend tamamen kapalı” sonucu çıkarılmadı. Buna karşılık bağlantı hatasında bütün ürünü kilitleyen mevcut overlay davranışı gerçek ve tasarımsal bir risk olarak değerlendirilmiştir.

---

## 3. Puan kartı

Puanlar mutlak gerçek değil; lansman hazırlığını karşılaştırılabilir biçimde göstermek için kullanılan uzman değerlendirmesidir.

| Alan | Puan | Durum | Ana gerekçe |
|---|---:|---|---|
| Ürün fikri / potansiyel | 78/100 | Güçlü | Kayıtsız canlı kelime oyunu, paylaşılabilir ve sosyal bir çekirdeğe sahip |
| Masaüstü kullanılabilirliği | 64/100 | Orta | Akış anlaşılır fakat boşluk, tekrar ve CTA hiyerarşisi zayıf |
| Mobil kullanılabilirlik | 28/100 | Kritik | 390 px'de içerik kesiliyor; ana dönüşüm aksiyonları ekran dışında |
| Görsel kimlik | 56/100 | Orta | Temiz ama jenerik; Wordle klonu algısı güçlü, ayırt edici dünya yok |
| Onboarding / aktivasyon | 45/100 | Zayıf | “Hızlı eşleş” yok; ilk oyuna kadar karar yükü yüksek |
| Erişilebilirlik | 24/100 | Kritik | Zoom kapalı, ARIA yok, modal/klavye/focus sorunları, kontrast açıkları |
| SEO / keşfedilebilirlik | 16/100 | Kritik | CSR tek sayfa, eksik robots/sitemap/canonical/social meta/i18n URL |
| Performans hazırlığı | 55/100 | Orta | Görsel yük hafif ama başlangıç JS'si ve sözlükler gereksiz büyük |
| Güvenilirlik | 39/100 | Zayıf | Tüm UI socket'e bağlı, reconnect recovery yok, bellek içi oda durumu |
| Güvenlik / kötüye kullanım | 35/100 | Zayıf | Açık CORS, tahmin edilebilir oda kodu, socket-bazlı rate limit, chat riski |
| Kod sürdürülebilirliği | 42/100 | Zayıf-orta | TypeScript var ama 69 `any`, 472 inline style, client testi yok |
| Küresel ölçeklenebilirlik | 25/100 | Kritik | Tek bölge/tek process/bellek içi oda, dağıtık adapter ve dayanıklılık yok |
| Büyüme altyapısı | 22/100 | Kritik | Analytics, attribution, referral ve ölçülen funnel yok |
| **Genel lansman hazırlığı** | **39/100** | **MVP / kapalı beta** | Küresel trafik satın almadan önce P0/P1 çalışmaları tamamlanmalı |

---

## 4. Üründe bugün iyi olan şeyler

Bir denetimin yalnızca kusur listesi olması doğru değildir. Korunması gereken güçlü yönler şunlar:

### 4.1 Kayıtsız giriş doğru karar

Takma adla başlama, kelime oyunu gibi düşük bağlılık gerektiren bir ürün için sürtünmeyi azaltıyor. E-posta/şifre istememek ürünün “arkadaşıma link attım, hemen girdik” vaadiyle uyumlu.

### 4.2 Sunucu taraflı multiplayer doğrulama doğru

Canlı tur hedefi frontend'e tur bitmeden gönderilmiyor; tahmin renkleri sunucuda hesaplanıyor. İstemcinin gönderdiği fazladan `playerId` yerine socket kimliğinin kullanılması da doğru anti-cheat yönüdür.

### 4.3 Oyun sonucu paylaşma doğal büyüme yüzeyi

Renk matrisi paylaşımı ürünün kendi dağıtım mekanizmasına dönüşebilir. Bu yüzey henüz oda davetine ve attribution'a bağlanmamış olsa da doğru çekirdek vardır.

### 4.4 TR/EN sözlük ayrımı değerli

Hedef kelimeler ile kabul edilen tahminlerin ayrı havuzlarda tutulması oyun kalitesini yükseltir. Türkçe karakter normalizasyonu düşünülmüş.

### 4.5 Tema, ses ve renk körü modu iyi niyetli kalite sinyalleri

Bu ayarlar ürünün yalnızca işlevsel değil, kişiselleştirilebilir olmasını sağlıyor. Erişilebilirlik uygulaması eksik olsa da temel farkındalık var.

### 4.6 Canlı rakip ilerlemesi ürünün en ayırt edici parçası

Rakibin harflerini göstermeden renk matrisini göstermek gerilim yaratıyor ve kopyayı zorlaştırıyor. Global marka kimliği bunun etrafında kurulabilir: “Aynı kelime, aynı an, farklı zihinler.”

---

## 5. P0 — Küresel tanıtımdan önce mutlaka çözülmesi gerekenler

### P0.1 Mobil 390–600 px aralığı kırık

**Kanıt:** 390×844 ekran görüntüsünde iki oda kartı yan yana kalıyor; ikinci kart, açıklamalar ve “Katıl” düğmesi sağdan kesiliyor. `body { overflow-x: hidden; }` sorunu çözmüyor, yalnızca taşan içeriği görünmez yapıyor.

**Kök neden:** `.room-create-grid` tek sütuna yalnızca `@media (max-width: 380px)` içinde geçiyor. 390 px ve 412 px gibi çok yaygın viewport'lar bu kuralı almıyor. Inline `gridTemplateColumns: '1fr 1fr'` kullanımı da CSS düzeltmelerini zorlaştırıyor.

**Etkisi:** Kullanıcı temel aksiyonu göremiyor veya dokunamıyor; ilk oturum dönüşümü doğrudan düşer. Mobil trafik küresel bir tüketici oyununda ikincil değil, ana trafiktir.

**Çözüm:**

- Tek sütun kuralını en az `max-width: 600px` kapsamına taşı.
- `min-width: 0`, `width: 100%` ve esnek input/button satırı kullan.
- 320, 360, 375, 390, 393, 412, 430, 768 ve 1024 px görsel regresyon testleri ekle.
- `overflow-x: hidden` ile kusur gizlemek yerine `document.documentElement.scrollWidth === innerWidth` kabul testi koy.
- Safe area (`env(safe-area-inset-*)`) ve yatay/dikey yön testleri yap.

**Bitti kriteri:** Desteklenen tüm viewport'larda hiçbir ana CTA kesilmiyor; yatay scroll ve gizli taşma yok.

### P0.2 Viewport yakınlaştırması kapalı

HTML şu ayarı kullanıyor:

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
```

Bu, düşük görme yetisine sahip kullanıcıların pinch-to-zoom yapmasını engeller. `maximum-scale` ve `user-scalable=no` kaldırılmalı.

**Bitti kriteri:** Kullanıcı mobil tarayıcıda en az %200 yakınlaştırabilir; içerik iki eksende kaybolmaz.

### P0.3 Socket bağlantısı bütün ürünü kilitlememeli

Şu an `!isConnected` olduğunda ekranı kaplayan, `z-index: 9999` tam sayfa overlay açılıyor. Mesaj “internet bağlantınızı kontrol edin” diyor; oysa hata internet, DNS, backend soğuk başlangıç, CORS, deploy veya bölgesel ağ kaynaklı olabilir.

**Etkisi:** Backend geçici olarak yavaşsa kullanıcı tek oyunculu/daily içeriğe bile erişemiyor. Yanlış hata mesajı kullanıcıya kendi internetini suçlatıyor. Headless testte bu ekran iki kez gözlendi.

**Çözüm:**

- İlk bağlantıda 3–5 saniye iskelet/sessiz durum göster; hemen tam ekran bloklama yapma.
- “Sunucuya bağlanılamadı” ve “çevrimdışısınız” durumlarını ayır.
- Tek oyunculu günlük modu gerçekten client-side tutulacaksa offline çalıştır; multiplayer CTA'larını disable et.
- “Tekrar dene”, “durum sayfası” ve teknik detay kopyalama aksiyonu ekle.
- Bağlantı geri geldiğinde ekranı ve state'i otomatik toparla.
- Socket bağlantı süresi, hata kodu ve transport türünü telemetry'ye gönder.

### P0.4 Mobil kopma ve reconnect recovery

Oyuncu kimliği Socket ID'ye bağlı. Bağlantı kopunca `handleDisconnect` oyuncuyu odadan çıkarıyor. `sessionToken` üretiliyor fakat istemciye güvenli yeniden bağlanma akışında kullanılmıyor.

**Etkisi:** Telefon Wi-Fi'dan mobil veriye geçince, uygulama arka plana alınınca veya kısa ağ kesintisinde maç ve skor kaybolabilir. Bu davranış küresel mobil ürün için kabul edilemez.

**Çözüm:**

- Odaya katılımda kısa ömürlü, imzalı reconnect token döndür.
- 30–90 saniyelik reconnect grace period uygula; oyuncuyu hemen silme.
- `roomId + playerSessionId` ile state recovery yap.
- Host koparsa grace süresi sonunda host devri yap.
- Aynı token'ın eşzamanlı kötüye kullanımını engelle.
- “Yeniden bağlanılıyor…” durumunda tahta ve sayaç server snapshot'ından toparlansın.

### P0.5 Özel oda gerçekten özel değil

Arayüz “şifreli bir oda” diyor; uygulama parola kullanmıyor. Kodlar `WDL-100`–`WDL-999` aralığında yalnızca 900 olasılığa sahip ve `Math.random()` ile üretiliyor.

**Etkisi:** Bot veya meraklı kullanıcı bütün oda kodlarını tarayabilir. “Şifreli” ifadesi güven açısından yanlış vaat oluşturuyor.

**Çözüm seçenekleri:**

1. Metni dürüstçe “liste dışı davet odası” yap ve en az 8–10 karakter kriptografik kod kullan.
2. Gerçek gizlilik isteniyorsa ayrı oda ID + davet token'ı kullan.
3. Odaya ayrıca kullanıcı tarafından seçilmeyen, linkte taşınan entropy ekle.

Öneri: İlk fazda parola UI'si eklemek yerine, uzun ve tahmin edilemez davet linki kullan.

### P0.6 WebSocket origin ve mesaj yetkilendirmesi

Backend CORS callback'i test amacıyla bütün origin'lere izin veriyor. `credentials: true` ile birlikte bu ayar production için gevşek. `send_chat_message` ve tepki olaylarında göndericinin gerçekten hedef odaya üye olduğunun açık bir kontrolü görünmüyor.

OWASP; WebSocket el sıkışmasında açık origin allowlist'i, her mesajda yetkilendirme, payload sınırı, rate limit ve güvenlik olaylarının loglanmasını önerir: [OWASP WebSocket Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html).

**Çözüm:**

- Production origin allowlist: sadece yeni özel domain ve gerekli preview origin'leri.
- Her socket event'i için schema doğrulaması ve “socket bu odanın üyesi mi?” kontrolü.
- `maxHttpBufferSize`/payload sınırı; per-IP + per-session + per-action limit.
- Socket ID değiştirerek rate limit sıfırlanmasını önle.
- Yetkisiz origin, oda tarama ve rate-limit ihlal metrikleri.

### P0.7 Sohbet konusunda ürün kararı

Proje anayasası yazılı sohbeti yasaklıyor; mevcut kod ise sohbeti varsayılan açık oluşturuyor ve her multiplayer oyununda `ChatBox` render ediyor.

**Öneri:** Faz 1'de serbest metin sohbeti kaldır. Yerine:

- 6–10 emoji tepki,
- “İyi oyun”, “Hazırım”, “Tekrar?”, “Tebrikler” gibi yerelleştirilmiş hazır mesajlar,
- kullanıcı bazlı sessize alma,
- tepki cooldown'u.

Serbest chat korunacaksa global açılımdan önce profanity/homoglyph filtresi, raporla, engelle, mute, reşit olmayan kullanıcı politikası, moderasyon SLA'sı, kanıt saklama/retention politikası ve itiraz süreci gerekir. Bu, küçük bir UI özelliği değil operasyon işidir.

### P0.8 Marka kararı ve özel domain

`vercel.app` alan adı prototip algısı yaratır. Daha önemlisi, “Cowordle” aramasında başka ürünler zaten bulunuyor ve `cowordle.top` indekslenmiş durumda. “WORDLE” markası için USPTO kayıtları ve NYT'nin itiraz süreçleri bulunuyor; örneğin [USPTO TTAB kaydı](https://ttabvue.uspto.gov/ttabvue/v?eno=2&mode=frame&pno=91291631&pty=OPP) aktif WORDLE kayıtlarını gösteriyor.

**Öneri:** Pazarlama bütçesi harcamadan önce hukuk uzmanıyla isim taraması yap ve ayırt edici yeni marka seç. Ürün adı mümkünse “wordle” son ekine dayanmasın. Açıklamada “multiplayer word guessing game” denebilir; markanın kendisi özgün olmalı.

**İyi marka kriterleri:**

- 6–10 harf, telaffuzu kolay,
- `.com` veya güçlü alternatif domain uygunluğu,
- App Store/Play Store ve sosyal kullanıcı adları uygunluğu,
- başlıca dillerde olumsuz anlam taşımaması,
- tescil sınıflarında belirgin çakışma olmaması,
- “word game” anahtar kelimesine mahkûm olmadan hatırlanması.

Bu bölüm hukuki görüş değil, risk işaretidir; nihai karar marka vekiliyle verilmelidir.

---

## 6. Kullanıcı deneyimi ve bilgi mimarisi

### 6.1 Ana sayfa fazla seçenek sunuyor, net bir “en iyi başlangıç” sunmuyor

Bugünkü seçenekler:

- Günün Kelimesi / günlük co-op,
- gizli oda kur,
- herkese açık oda kur,
- açık odaları gör,
- koda göre katıl,
- yardım, istatistik, ayarlar.

Bu seçeneklerin her biri mantıklı; fakat yeni kullanıcı “hangisine basmalıyım?” diye düşünmek zorunda kalıyor. Global tüketici oyununda ana CTA şu olmalı:

> **Hemen Oyna — Rakip bul**

İkincil aksiyonlar:

1. Arkadaşınla oyna
2. Günlük bulmaca
3. Oda koduyla katıl

“Açık oda kur” kullanıcı işi olmamalı; matchmaking servisi arka planda uygun odayı bulmalı veya kurmalı.

### 6.2 Hızlı eşleşme eksik

Kullanıcının rastgele rakiplerle oynamak için oda oluşturması ve beklemesi gerekiyor. Bunun yerine:

1. Dil seçimi cihazdan tahmin edilir.
2. “Hemen oyna” tıklanır.
3. Sistem 5–10 saniye içinde uygun kuyruk/odayı bulur.
4. Bulamazsa seçenek sunar: botla antrenman, arkadaş davet et, kuyrukta kal.

Bot kullanılırsa bot olduğu açıkça belirtilmeli; sahte oyuncu gibi gösterilmemeli.

### 6.3 Boş oda ölüm döngüsü

Boş liste → kullanıcı oda kurar → kimse gelmez → çıkar → sonraki kullanıcı yine boş liste görür.

Bu döngüyü kırmak için:

- dil ve mod başına ayrı küçük havuzlar oluşturma; başlangıçta tek ana rekabet modu,
- eşleşme kuyruğu,
- arkadaş davet linki,
- planlı “happy hour” etkinlikleri,
- Discord/Reddit/kelime topluluklarından zamanlı trafik,
- kuyruk süresini gerçek zamanlı gösterme,
- yalnızca yeterli likidite oluşunca yeni mod açma.

### 6.4 Mod sayısı erken aşamada fazla

Classic, Word Rush, Survival, Relay Race, Team Play, Strict ve Hardcore kombinasyonları oda havuzunu böler ve QA matrisini büyütür.

**Önerilen lansman seti:**

- Quick Match: 1v1 klasik, 5 harf, 6 tahmin, 90 saniye.
- Friends: aynı kurallar, özel davet.
- Daily: tek günlük bulmaca veya günlük co-op.

Word Rush/Survival/Relay daha sonra haftalık etkinlik olarak test edilebilir. En güçlü mod kalıcı hale getirilir.

### 6.5 Oda ayarları fazla erken gösteriliyor

Yeni kullanıcı oyun oynamadan önce süre, tahmin hakkı, dil, mod, oyun tarzı, takım ve chat kararı görüyor. Bu, uzman ayarıdır.

**Çözüm:**

- “Önerilen ayarlar” ile tek tık oda oluştur.
- “Gelişmiş ayarlar”ı collapsible alan yap.
- Son kullanılan ayarları hatırla.
- Her seçimin kısa ve sonuç odaklı açıklamasını göster.

### 6.6 Masaüstünde büyük boş alan, zayıf ürün atmosferi

600 px kartın çevresinde çok geniş siyah boşluk var. Sadelik iyi fakat burada ürün kimliği ve sosyal enerji eksik kalıyor.

Yapılabilecekler:

- Arka planda çok hafif, performanslı kelime/tile dokusu.
- “Şu an X oyuncu oynuyor” gibi yalnızca gerçek veri.
- Son maçlardan anonim, gecikmeli sonuç şeridi.
- Küçük “Nasıl çalışır?” üç adımlı alan.
- Aktif turnuva veya günlük seri bilgisi.

Sahte sayaç ve sahte sosyal kanıt kullanılmamalı.

### 6.7 Header fazla teknik

“Bağlandı” ve milisaniye etiketi geliştirici için yararlı, normal oyuncu için gürültü. Bağlantı iyi olduğunda durum gizlenmeli; yalnızca sorun olduğunda kullanıcıya eyleme dönük bilgi verilmeli. Gecikme bilgisi ayarlar içindeki “Bağlantı tanılama” bölümüne taşınabilir.

### 6.8 Metin ve terminoloji tutarsız

Türkçe arayüzde “global oda”, “Nickname”, “Host”, “Hardcore”, “Word Rush”, “Co-op” gibi karışık terimler var. Bazı hata ve filtre metinleri hardcoded Türkçe.

**Terminoloji sözlüğü oluştur:**

| Kavram | Türkçe öneri | İngilizce |
|---|---|---|
| Public room | Açık oda | Public room |
| Private room | Davet odası | Invite-only room |
| Host | Oda yöneticisi | Host |
| Quick match | Hızlı eşleşme | Quick match |
| Daily | Günlük bulmaca | Daily puzzle |
| Hard mode | Zor mod | Hard mode |

---

## 7. Görsel tasarım ve marka kimliği

### 7.1 Neden şu an “çok iyi website” hissi vermiyor?

- Logo yalnızca yeşil kutuda `W`; özgün sembol veya hikâye yok.
- Ana sayfa ve oyun yüzeyi Wordle estetiğine çok yakın; özgün dünya kurmuyor.
- Başlık hem header'da hem kart içinde tekrar ediyor.
- Bütün yüzeyler benzer siyah/gri kutular; görsel hiyerarşi zayıf.
- Birincil ve ikincil aksiyonların ağırlığı birbirine çok yakın.
- Teknik badge'ler, ayar ikonları ve uzun kart metinleri ilk bakışı kalabalıklaştırıyor.
- Masaüstünde içerik küçük bir yönetim paneli gibi; oyun markası gibi enerjik değil.
- Açık tema renk kontrastı ve renk sistemi karanlık temanın doğrudan terslenmesi gibi duruyor.

### 7.2 Önerilen görsel yön

Marka Wordle'ı taklit etmek yerine “canlı rekabet”i sahiplenmeli:

- Ana motif: aynı anda atan iki kelime matrisi / karşı karşıya iki imleç.
- Renk: tek Wordle yeşiline bağlı kalmadan özgün ana renk + durum renkleri.
- Hareket: rakip ilerlediğinde hafif pulse; skor anında kontrollü motion.
- Tipografi: oyun başlıklarında karakterli display font, gövde ve UI'da hızlı okunan sans.
- Sonuç kartları: paylaşınca markayı ve davet linkini taşıyan güçlü sosyal görsel.

### 7.3 Tasarım sistemi ihtiyacı

472 inline style nesnesi tutarlılığı ve responsive düzeltmeyi zorlaştırıyor. Bir tasarım sistemi kurulmalı:

- spacing: 4/8/12/16/24/32/48,
- radius: small/medium/large,
- semantic colors: surface, border, text, success, warning, danger, focus,
- button variants: primary, secondary, quiet, danger,
- form field, modal, badge, card, empty state,
- breakpoint ve container kuralları,
- motion token'ları ve `prefers-reduced-motion`.

Tam Tailwind geçişi şart değil; CSS Modules veya sade bileşen sınıfları yeterlidir. Önemli olan inline kuralların merkezi token'lara taşınmasıdır.

---

## 8. Erişilebilirlik denetimi

Hedef en az **WCAG 2.2 AA** olmalı. W3C; bütün işlevlerin klavyeyle çalışmasını, görünür odağı ve minimum hedef boyutlarını açıkça tanımlar: [WCAG 2.2](https://www.w3.org/TR/WCAG22/) ve [WCAG 2.2 yenilikleri](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/).

### 8.1 Kaynak kod bulguları

- `aria-*`: 0
- `role="dialog"`: 0
- Header logosu: tıklanabilir `div`, klavyeyle erişilemez
- Modal close düğmeleri: yalnız ikon, erişilebilir ad yok
- Modal focus trap: yok
- Modal açıldığında önceki focus'u saklama/geri verme: yok
- Birçok modal Escape ile kapanmıyor
- Form input'larında programatik `<label>` bağlantısı eksik
- Oyun karolarında screen reader açıklaması yok
- Renk durumu yalnızca renk üzerinden aktarılıyor
- Dinamik toast, tur sonucu ve bağlantı durumu için `aria-live` yok
- `prefers-reduced-motion` desteği yok
- Mobil zoom kapalı

### 8.2 Kontrast ölçümleri

Kodda kullanılan renklerden hesaplanan örnek oranlar:

| Ön plan / arka plan | Oran | Yorum |
|---|---:|---|
| Beyaz `#FFF` / koyu yeşil `#16A34A` | 3.30:1 | Normal boy metinde AA 4.5:1'i geçmez |
| Beyaz / açık tema yeşili `#4FAD5B` | 2.81:1 | Normal metinde başarısız |
| Muted `#71717A` / kart `#111` | 3.91:1 | Küçük normal metinde başarısız |
| Muted `#9AA0A6` / beyaz | 2.64:1 | Açık temada başarısız |

**Çözüm:** Renk token'larını iki tema için otomatik kontrast testiyle üret; normal metin en az 4.5:1, büyük metin ve UI çizgileri uygun WCAG eşiğini geçsin.

### 8.3 Modal standardı

Her modal:

- `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, gerekirse `aria-describedby`,
- açılışta anlamlı ilk elemana focus,
- Tab/Shift+Tab focus trap,
- Escape ile kapanma,
- kapanınca tetikleyiciye focus dönüşü,
- arka planın `inert` olması,
- close butonunda yerelleştirilmiş `aria-label`

içermeli.

### 8.4 Oyun tahtası erişilebilirliği

- Her satır “1. tahmin: KALEM; K yok, A doğru yerde…” şeklinde canlı ama kontrollü okunabilmeli.
- Karolar `aria-hidden` görsel katman olabilir; satır sonucu ayrı metin olarak screen reader'a verilebilir.
- Klavye tuşlarında harf ve durum adı olmalı.
- Renk körü modu yalnızca renk değiştirmekle kalmamalı; desen/ikon/şekil alternatifi sunmalı.
- Animasyonlar reduced motion tercihinde kapanmalı.

---

## 9. SEO ve keşfedilebilirlik

### 9.1 Mevcut durum

Var:

- Türkçe `lang="tr"`
- title
- meta description
- temel favicon data URI

Eksik:

- özel domain
- `robots.txt`
- `sitemap.xml`
- canonical
- Open Graph
- Twitter/X Card
- `hreflang`
- locale bazlı URL
- JSON-LD
- indekslenebilir “Nasıl oynanır”, modlar, SSS, gizlilik, kullanım şartları
- gerçek sosyal paylaşım görseli
- Search Console ve Bing Webmaster doğrulaması

Google, JavaScript uygulamalarını render edebilse de JS tabanlı sitelerin özel kısıtları olduğunu; benzersiz title/description, açık canonical ve crawl edilebilir URL'ler kullanılmasını önerir: [Google JavaScript SEO rehberi](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics). Sitemap tercih edilen canonical URL'leri arama motorlarına bildirir: [Google sitemap rehberi](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

### 9.2 Neden mevcut SPA SEO açısından zayıf?

İlk HTML gövdesi yalnızca `<div id="root"></div>` içeriyor. Ürünün nasıl oynandığı, neden farklı olduğu ve hangi dilleri desteklediği render öncesi HTML'de yok. Arama motoru render etse bile tek URL ve az metinle çok sınırlı sorgu yüzeyi oluşur.

### 9.3 Önerilen URL yapısı

```text
/
/en/
/tr/
/en/how-to-play/
/tr/nasil-oynanir/
/en/multiplayer-word-game/
/tr/cok-oyunculu-kelime-oyunu/
/en/daily/
/tr/gunluk/
/privacy/
/terms/
/community-guidelines/
```

Oyun odaları indekslenmemeli. Davet URL'leri `noindex` olmalı ve hassas token'lar analytics/referrer'a sızmamalı.

### 9.4 Teknik SEO yapılacaklar

- Özel domain ve tüm eski URL'lerden 301.
- Her dil için SSR/SSG/prerender landing sayfası.
- `<html lang>` seçili dile göre doğru olmalı.
- `hreflang="tr"`, `hreflang="en"`, `x-default`.
- Self canonical.
- `og:title`, `og:description`, `og:image`, `og:url`, `og:locale`.
- Twitter Card.
- WebSite, VideoGame veya uygun SoftwareApplication JSON-LD; gerçek olmayan rating ekleme.
- `robots.txt` içinde sitemap.
- XML sitemap.
- Search Console, Bing Webmaster, IndexNow değerlendirmesi.
- 404 sayfası ve SPA fallback'in gerçek 404'leri 200'e çevirmemesini sağlama.
- İç linkler gerçek `<a href>` olmalı.

### 9.5 İçerik stratejisi

Programatik, düşük kaliteli binlerce sayfa üretme. İlk içerikler:

- Arkadaşlarla online kelime oyunu nasıl oynanır?
- Multiplayer kelime oyunu stratejileri
- Türkçe 5 harfli kelime oyunu rehberi
- Word Rush / Survival kuralları
- Sınıf, ekip ve Discord toplulukları için özel odalar
- Günlük sonuç sayfası: hedef kelimeyi aynı gün ifşa etmeyecek spoiler politikasıyla

Her sayfa ürün içinde gerçek bir işe bağlanmalı; yalnız anahtar kelime doldurmak için yazılmamalı.

---

## 10. PWA ve uygulama benzeri deneyim

### 10.1 Kritik PWA ikon hatası

`pwa-192x192.png` ve `pwa-512x512.png` gerçekte 1×1 pikseldir. Manifest boyut beyanı dosyayla uyuşmuyor. `favicon.ico` da ICO değil, 1×1 PNG içeriği taşıyor. Config'te listelenen `apple-touch-icon.png` ve `masked-icon.svg` canlıda 404 dönüyor.

**Etkisi:** Ana ekrana ekleme görseli bozuk/boş olabilir; Lighthouse PWA denetimi başarısız olur; marka güveni düşer.

**Çözüm:**

- Gerçek 192, 512 ve maskable ikonlar.
- 180×180 Apple touch icon.
- SVG favicon + çok boyutlu ICO.
- Maskable safe-zone testi.
- Manifest screenshot, category, locale ve özgün açıklama.
- Manifest'te `lang: en`, HTML'de `lang: tr` çelişkisini gider.
- “Multiplayer Wordle Clone” yerine özgün ürün açıklaması kullan.

### 10.2 Offline davranış

Service worker var, fakat offline ürün davranışı açıkça tasarlanmamış. Şunlar belirlenmeli:

- Landing ve shell offline açılır mı?
- Günlük bulmaca offline oynanır mı?
- Multiplayer butonları nasıl açıklanır?
- Yeni deploy'da kullanıcıya kontrollü refresh bildirimi nasıl verilir?
- Eski bundle/yeni server protokolü uyumsuzluğu nasıl önlenir?

---

## 11. Performans denetimi

### 11.1 Başlangıç paketi

Canlı JS paketi yaklaşık **569 KB ham**. Dört sözlük dosyası frontend'e başlangıçta import ediliyor. Bu, kullanıcı yalnız lobiye bakarken bile TR ve EN hedef/geçerli kelime havuzlarının parse edilmesi anlamına gelir.

### 11.2 Ana optimizasyonlar

1. TR ve EN sözlüklerini dil seçimine göre lazy-load et.
2. Multiplayer doğrulama için frontend'de sözlük tutma; sunucu zaten doğruluyor.
3. Günlük mod server-authoritative olacaksa hedef listelerini client bundle'dan çıkar.
4. Modal, istatistik, tutorial, final scoreboard, confetti ve avatar kütüphanesini route/component bazında lazy-load et.
5. Google Fonts'tan çok sayıda weight istemek yerine variable font self-host et veya system stack kullan.
6. Hashed JS/CSS için `Cache-Control: public, max-age=31536000, immutable`; HTML için kısa cache/revalidation.
7. Bundle analyzer ve boyut bütçesi ekle.

### 11.3 Performans hedefleri

Google'ın iyi Core Web Vitals eşikleri: LCP ≤2.5 sn, INP ≤200 ms, CLS ≤0.1 ve kullanıcıların en az %75'inde bu seviyeler: [web.dev Core Web Vitals eşikleri](https://web.dev/articles/defining-core-web-vitals-thresholds).

Önerilen ek bütçeler:

- İlk route sıkıştırılmış JS: ≤170 KB
- İlk route CSS: ≤30 KB
- Mobil TTFB p75: ≤800 ms
- Socket connect p75: ≤1.5 sn, p95 ≤3 sn
- Quick match p50: ≤8 sn, p95 ≤25 sn
- Etkileşimden görsel geri bildirime: ≤100 ms

Gerçek kullanıcı ölçümü olmadan laboratuvar puanı tek başına yeterli değildir. `web-vitals` ile LCP/INP/CLS telemetry toplanmalı.

---

## 12. Güvenilirlik ve backend mimarisi

### 12.1 Bellek içi oda durumu

`RoomManager` odaları ve timer'ları process içindeki `Map`lerde tutuyor. Sonuçları:

- process restart/deploy bütün odaları siler,
- iki instance aynı oda listesini paylaşmaz,
- global scale-out yapılamaz,
- instance çökmesi aktif maçları bitirir.

### 12.2 Render soğuk başlangıç riski

Backend `onrender.com` üzerinde. Planın Free olup olmadığı dashboard'dan doğrulanmalı. Eğer Free ise Render, 15 dakika trafik almayan servisi uyutur ve yeniden açılma yaklaşık bir dakika sürebilir; Render kendi dokümanında Free instance'ların production için kullanılmamasını söyler: [Render Free hizmet sınırları](https://render.com/docs/free).

**Küresel lansman için:** always-on ücretli instance, health check, autoscaling planı, sentetik uptime probe ve hata bütçesi gerekir.

### 12.3 Çoklu node yolu

Socket.IO'nun resmi dokümanı çoklu node'da iki konuyu zorunlu sayar: load balancing/sticky session ve sunucular arası mesaj iletimi. Oda broadcast'leri için Redis/Postgres/başka adapter gerekir: [Socket.IO multiple nodes](https://socket.io/docs/v4/using-multiple-nodes/) ve [Redis adapter](https://socket.io/docs/v4/redis-adapter/).

**Önerilen aşamalı mimari:**

```text
CDN / statik frontend
        |
Global yönlendirme / load balancer
        |
Socket gateway (region A) ---- Redis/KeyDB PubSub ---- Socket gateway (region A, ikinci instance)
        |                               |
Oda state store / snapshot         Analytics event stream
        |
Kalıcı sonuçlar ve abuse kayıtları için DB
```

İlk 1.000 eşzamanlı kullanıcı için tek bölge + iki instance + adapter yeterli olabilir. Gerçek multi-region daha sonra; odadaki bütün oyuncular aynı “home region”a sabitlenmeli.

### 12.4 Timer doğruluğu

Her oda için `setInterval` ölçek büyüdükçe pahalı ve restart'a duyarlı. Authoritative `roundEndsAt` timestamp sakla; client kalan süreyi bundan hesaplasın, server belirli aralıklarla düzeltme snapshot'ı göndersin. Timer kaçırılması oyunun adaletini bozmamalı.

### 12.5 Gözlemlenebilirlik

Gerekli minimum:

- frontend error boundary + Sentry/alternatif,
- backend exception tracking,
- structured JSON logs,
- deploy commit SHA,
- socket connect/disconnect reason,
- room lifecycle event'leri,
- p50/p95 latency,
- aktif bağlantı/oda/maç,
- error rate ve reconnect rate,
- synthetic health ve gerçek quick-match canary,
- status page.

---

## 13. Güvenlik ve kötüye kullanım

### 13.1 Olumlu noktalar

- Tahmin uzunluğu/karakter doğrulaması var.
- Sözlük kontrolü server-side.
- Hedef kelime canlı turda serialize edilmiyor.
- Nickname HTML'ye React üzerinden metin olarak basılıyor; doğrudan `innerHTML` kullanılmıyor.
- Bazı socket aksiyonlarında rate limit var.

### 13.2 Eksik/riskli noktalar

- Production CORS allowlist yok.
- Rate limit anahtarı socket ID; reconnect ile yeni kimlik alınabilir.
- Oda kodu alanı çok küçük.
- Serbest chat ve nickname için çok dilli profanity/homoglyph koruması yok.
- Chat/tepki olaylarında oda üyeliği kontrolü açık değil.
- Socket.IO varsayılan payload limiti 1 MB; ürün ihtiyacından büyük.
- Güvenlik başlıkları eksik: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, frame kısıtı.
- Backend `X-Powered-By: Express` yayımlıyor.
- Bağımlılık denetiminde 2 high + 1 moderate bulgu.
- Kullanıcı raporlama/engelleme ve abuse operasyonu yok.

### 13.3 Önerilen başlık politikası

- `Content-Security-Policy` — script/style/font/connect origin'lerini açıkça sınırla.
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` — kullanılmayan kamera/mikrofon/konum kapalı.
- `frame-ancestors 'none'` veya kontrollü embed politikası.
- HTTPS/HSTS zaten olumlu.

CSP, Google Fonts ve inline style yoğunluğu nedeniyle bugün zor uygulanır. Inline style azaltımı güvenlik ve sürdürülebilirlik için de önemlidir.

### 13.4 Dependency planı

`npm audit` bulguları doğrudan production exploit anlamına gelmez; Vite/esbuild çoğunlukla geliştirme zinciridir. Yine de:

- ayrı branch'te Vite ve PWA plugin yükselt,
- build/preview/E2E regresyon testi yap,
- Dependabot/Renovate haftalık PR açsın,
- CI high/critical production dependency bulgusunda fail etsin,
- lockfile değişiklikleri gözden geçirilsin.

---

## 14. Kod kalitesi, test ve release süreci

### 14.1 TypeScript kullanılıyor ama tip güvenliği delinmiş

Kaynakta 69 `any` var. En yoğun alanlar socket callback'leri, room/player state'i ve leaderboard bileşenleri. Bu alanlar tam da protokol uyumsuzluğunun en pahalı olduğu yerler.

**Çözüm:**

- Client/server ortak `packages/protocol` paketi.
- Socket event map tipleri.
- `RoomPublicView`, `PlayerPublicView`, callback response union'ları.
- `unknown` + schema parse; `any` değil.
- Zod/Valibot gibi schema veya elle type guard.

### 14.2 Test kapsamı dengesiz

Üç server test dosyası var; client component, E2E, accessibility ve görsel test yok. Test script'i `npx tsx` kullanıyor fakat `tsx` package doğrudan devDependency olarak tanımlı değil; denetimde registry erişimi kapalıyken test çalışmadı. CI'nın internetten anlık package indirmesine güvenilmemeli.

**Minimum test piramidi:**

- Unit: sözlük, normalize, skor, timer, room code, rate limiter.
- Protocol: bütün socket event request/response şemaları.
- Integration: iki istemci oda kurar, katılır, başlar, tahmin yapar, sonuç alır.
- Reconnect: ağ kopar, aynı oyuncu geri gelir.
- E2E: Chromium + WebKit + mobil viewport.
- Accessibility: axe + klavye senaryoları.
- Visual: lobby, modal, board, scoreboard için 8 viewport screenshot.
- Load: bağlantı, oda kurma ve broadcast p95.

### 14.3 CI/CD gate

Her PR için:

1. install `npm ci`
2. typecheck
3. lint (gerçek ESLint; yalnız `tsc` değil)
4. unit/integration
5. client build + server build
6. E2E smoke
7. bundle size budget
8. dependency audit/SBOM
9. preview deployment
10. main'e merge sonrası sentetik canary

Frontend ve backend protokol değişiklikleri atomik/geriye uyumlu yayımlanmalı. Service worker eski client'ı bir süre tutabileceği için server en az bir önceki protokol sürümünü desteklemeli veya zorunlu güncelleme mesajı vermeli.

---

## 15. İstatistik ve günlük oyun sorunları

### 15.1 Günlük hedef frontend bundle'da hesaplanıyor

TR/EN hedef listeleri ve deterministik tarih hash'i client'ta. Teknik kullanıcı günün cevabını kolayca çıkarabilir. Bu tek oyunculu oyunda ağır bir güvenlik açığı değil; fakat global leaderboard veya ödül eklenecekse sonuçlara güvenilemez.

**Çözüm:** Ödüllü/rekabetçi günlük için server-authoritative doğrulama ve imzalı sonuç.

### 15.2 “Tahtayı sıfırla (pratik)” günlük kıtlığı bozuyor

Kullanıcı aynı gün yeniden oynayabiliyor. Bu pratik olarak sunulabilir fakat:

- günlük skor/seri ilk resmi denemeye kilitlenmeli,
- pratik sonuçlar günlük istatistiğe yazılmamalı,
- paylaşımda “practice” açıkça belirtilmeli.

### 15.3 İstatistik çift/yanlış sayılabilir

İstatistik game-over effect'inde güncelleniyor. Tamamlanmış oyuna tekrar girme/remount ve pratik reset davranışı oynanan oyun sayısını şişirebilir. Günlük puzzle ID bazlı “bu sonuç daha önce işlendi mi?” idempotency anahtarı kullanılmalı.

---

## 16. Gizlilik, şartlar ve güven

Canlı ana sayfada görünür Privacy, Terms, Community Guidelines, iletişim veya veri silme yolu yok.

Kayıt olmasa bile servis IP, teknik log, takma ad, oda/mesaj verisi ve olası analytics bilgileri işleyebilir. Avrupa Komisyonu, kişisel veri toplanırken kim tarafından, hangi amaçla, hukuki dayanakla, ne kadar süreyle ve kimlerle paylaşılacağı gibi bilgilerin açıkça verilmesini özetler: [GDPR şeffaflık bilgileri](https://commission.europa.eu/law/law-topic/data-protection/rules-business-and-organisations/principles-gdpr/what-information-must-be-given-individuals-whose-data-collected_en).

**Minimum sayfalar:**

- Gizlilik politikası
- Kullanım şartları
- Topluluk kuralları
- Çerez/analytics açıklaması
- İletişim ve abuse bildirimi
- Veri saklama süreleri
- Yaş/çocuk güvenliği yaklaşımı
- Üçüncü taraflar: Vercel, Render, hata/analytics sağlayıcıları

Bu rapor hukuki danışmanlık değildir; küresel açılımdan önce hedef pazar hukukuna göre uzman incelemesi gerekir.

### Google Fonts notu

Fontlar Google sunucusundan çağrılıyor. Performans ve gizlilik açısından variable fontları kendi domain'inden sunmak daha temizdir.

---

## 17. Küreselleşme stratejisi

### 17.1 “Dil eklemek” ile “küresel ürün” aynı şey değil

Küresel ürün için birlikte gerekenler:

- özgün marka ve domain,
- hızlı global CDN,
- düşük gecikmeli/reconnect dayanıklı oyun,
- locale bazlı sözlük kalitesi,
- kültürel olarak doğru metin ve tarih/saat,
- moderasyon,
- ödeme/monetizasyon uyumu,
- yerel topluluk dağıtımı,
- privacy/terms,
- destek ve incident yönetimi.

### 17.2 Dil sıralaması

Önerilen sıra:

1. İngilizce + Türkçe kaliteyi tamamla.
2. İspanyolca ve Brezilya Portekizcesi.
3. Almanca ve Fransızca.
4. Kullanım verisine göre İtalyanca/Hollandaca/İskandinav dilleri.

Her dil için:

- hedef kelime editoryal kürasyonu,
- kabul edilen tahmin havuzu,
- aksan/Unicode normalizasyonu,
- küfür ve nefret sözlüğü,
- yerel klavye,
- native speaker QA,
- kelime sıklığı ve bölgesel varyant kararı,
- günlük reset saatinin açık anlatımı

gerekir.

Sırf pazar büyük diye 10 dili aynı anda eklemek kaliteyi ve eşleşme likiditesini böler.

### 17.3 Bölgesel eşleşme

- Önce dil, sonra latency/region, sonra skill band.
- Küçük havuzda skill filtresini gevşet; bekleme süresini oyuncuya karşı kullanma.
- Oda başladıktan sonra bütün oyuncuları aynı home region'a sabitle.
- Eşleşme kalitesi ve bekleme süresi arasında açık SLO belirle.

### 17.4 Pazar giriş taktiği

**Aşama 1 — Türkiye kapalı beta:** 100–500 gerçek oyuncu, mobil/reconnect ve kurallar.  
**Aşama 2 — İngilizce topluluk lansmanı:** Word game Discord'ları, Reddit toplulukları, küçük creator'lar.  
**Aşama 3 — Zamanlı etkinlik:** Her gün belirli saatte “Global Duel Hour”; eşzamanlı oyuncuyu yoğunlaştır.  
**Aşama 4 — Creator rooms:** İçerik üreticisine markalı olmayan ama paylaşılabilir turnuva odası.  
**Aşama 5 — Yeni dil pilotu:** Tek pazar, native community partner ve sözlük geri bildirim akışı.

---

## 18. Büyüme sistemi

### 18.1 Ana büyüme döngüsü

```text
Oyuncu maçı bitirir
→ markalı sonuç kartı paylaşır
→ arkadaş sonuçtaki davet linkine tıklar
→ kayıt olmadan oyuna girer
→ beraber oynarlar
→ iki oyuncu da yeni sonuç paylaşır
```

Bugünkü paylaşım yalnız metin/emoji matrisi. Şunlar eklenmeli:

- dinamik OG sonuç görseli,
- “Beni yenebilir misin?” davet linki,
- attribution parametresi,
- link açıldığında aynı dil/mod preselect,
- davet sahibi bekliyorsa direkt oda,
- oda dolduysa tek dokunuş rematch/benzer queue.

### 18.2 Retention döngüsü

- Günlük seri (adil ve idempotent),
- haftalık mini lig,
- arkadaşla günlük co-op,
- “dünkü rakibin bugün oynadı” — yalnız izinli/pseudonymous model varsa,
- sonuç paylaşımı,
- sezonluk kozmetik ödül,
- PWA bildirimleri yalnız açık izin ve gerçek değerle.

### 18.3 Virallik için spam yapma

Otomatik rehber yükleme, agresif bildirim, fake countdown ve zorunlu paylaşım güveni yok eder. Paylaşım kullanıcı başarısının doğal devamı olmalı.

---

## 19. Analytics ve KPI planı

### 19.1 Ana funnel

```text
Landing view
→ socket ready
→ ana CTA tıklama
→ nickname tamamlandı
→ queue/oda girişi
→ oyun başladı
→ 1. tahmin
→ maç tamamlandı
→ rematch veya paylaşım
→ D1 geri dönüş
```

### 19.2 Event sözlüğü

| Event | Kritik alanlar |
|---|---|
| `landing_view` | locale, device, referrer, campaign |
| `socket_connect_started` | region, app_version |
| `socket_connected` | duration_ms, transport |
| `socket_connect_failed` | reason, duration_ms |
| `nickname_saved` | length_bucket, locale; ham nickname gönderme |
| `quick_match_started` | language, mode |
| `match_found` | wait_ms, region, player_count |
| `room_create_result` | type, success, error_code |
| `room_join_result` | source, success, error_code |
| `game_started` | mode, language, players, reconnect_count |
| `guess_submitted` | guess_index, latency_ms; kelimeyi analytics'e gönderme |
| `round_completed` | solved, attempts, duration_ms |
| `match_completed` | duration, finish_reason |
| `result_shared` | share_target_if_available, mode |
| `invite_opened` | inviter_campaign_id; kişisel token değil |
| `rematch_clicked` | outcome |

### 19.3 Ana KPI'lar ve ilk hedefler

| KPI | Tanım | İlk hedef |
|---|---|---:|
| Activation | Yeni oturumun 60 sn içinde oyuna başlaması | ≥%55 |
| Game start success | Queue/oda girişinin maça dönüşmesi | ≥%85 |
| Match completion | Başlayan maçın normal tamamlanması | ≥%80 |
| Reconnect recovery | Kısa kopmanın maça geri dönmesi | ≥%95 |
| Quick match p50 | Tıklamadan eşleşmeye | ≤8 sn |
| D1 retention | Ertesi gün geri gelen yeni oyuncu | ≥%20 ilk hedef |
| Share rate | Tamamlanan maçlardan paylaşım | ≥%12 |
| Invite conversion | Davet açılışından oyuna başlama | ≥%35 |
| Crash-free sessions | Hatasız oturum | ≥%99.5 |

Bu hedefler başlangıç hipotezidir; trafik ve pazar verisiyle güncellenmelidir.

---

## 20. Monetizasyon seçenekleri

Önce retention ve eşleşme likiditesi; sonra gelir.

### Uygun modeller

- Kozmetik tema/tahta/konfeti paketleri.
- Destekçi üyeliği: reklamsız, gelişmiş istatistik, özel oda görseli.
- Topluluk/creator turnuva araçları.
- Marka sponsorlu haftalık etkinlik — oyunu bozmadan.
- Maç sonu sayfasında sınırlı, non-intrusive reklam.

### Kaçınılması gerekenler

- Oyun sırasında pop-up reklam.
- Tahmin hakkı satmak.
- Rakibe avantaj veren boost.
- Zorunlu video ile rematch.
- Sahte scarcity ve karanlık desenler.

---

## 21. Önerilen ideal ana sayfa yapısı

### Mobil öncelikli sıra

1. Kompakt logo + yardım/ayar.
2. Tek cümle değer önerisi: “Aynı kelimeyi aynı anda çöz. Arkadaşına ya da dünyaya karşı yarış.”
3. Büyük birincil CTA: **Hemen Rakip Bul**.
4. İkincil CTA: **Arkadaşını Davet Et**.
5. Küçük günlük kart: seri + bugün oynanıp oynanmadığı.
6. Oda kodu alanı — collapse içinde veya linkten otomatik.
7. “3 adımda nasıl oynanır”.
8. Gerçek aktif oyuncu/ortalama bekleme süresi.
9. Privacy, Terms, Community, status, contact footer.

### Oda kurma akışı

```text
Arkadaşınla Oyna
→ takma ad
→ önerilen ayarlarla oda anında oluşur
→ davet linki otomatik kopyalanır
→ gelişmiş ayarlar isteğe bağlı
→ arkadaş geldiğinde net “Başlat”
```

---

## 22. 0–90 günlük uygulanabilir yol haritası

### Gün 0–7 — Stabilizasyon ve güven

| İş | Öncelik | Tahmini efor | Çıktı |
|---|---|---:|---|
| 390–600 px responsive düzeltme | P0 | 1 gün | Ana akış bütün telefonlarda çalışır |
| Viewport zoom kısıtını kaldır | P0 | 0.25 gün | Temel erişilebilirlik |
| Socket overlay'i non-blocking duruma getir | P0 | 1–2 gün | Transient hatada ürün tamamen kapanmaz |
| Reconnect grace + state recovery tasarımı | P0 | 2–4 gün | Mobil ağ kopmalarına dayanıklılık |
| Oda kodunu uzun/crypto güvenli yap | P0 | 0.5–1 gün | Oda tarama riski düşer |
| CORS allowlist + event üyelik kontrolü | P0 | 1–2 gün | WebSocket yetkilendirme tabanı |
| Chat'i kaldır veya ürün kararını kesinleştir | P0 | 0.5–2 gün | Anayasa/uygulama çelişkisi çözülür |
| PWA ikonlarını gerçek asset'lerle değiştir | P0 | 0.5 gün | Install deneyimi düzelir |
| Privacy/Terms/Community taslakları | P0 | 1–3 gün + hukuk | Güven tabanı |

### Gün 8–21 — Aktivasyon ve kalite

| İş | Öncelik | Efor | Çıktı |
|---|---|---:|---|
| Quick Match | P1 | 4–7 gün | İlk değere tek dokunuş |
| Davet deep link'i | P1 | 2–4 gün | Viral oda akışı |
| Modları lansman setine daralt | P1 | 1–2 gün | Likidite ve mesaj netliği |
| Analytics event şeması | P1 | 2–3 gün | Funnel ölçümü |
| Error monitoring + release version | P1 | 1–2 gün | Hata görünürlüğü |
| E2E mobil smoke test | P1 | 2–4 gün | Ana akış regresyon güveni |
| ARIA/modal/focus temeli | P1 | 3–5 gün | WCAG tabanı |
| Kontrast token düzeltmesi | P1 | 1–2 gün | Tema erişilebilirliği |

### Gün 22–45 — Marka, SEO ve performans

| İş | Öncelik | Efor | Çıktı |
|---|---|---:|---|
| Yeni marka + custom domain | P1 | karar/hukuk | Ayırt edilebilir küresel kimlik |
| SSR/SSG landing + locale URL'ler | P1 | 4–8 gün | İndekslenebilir ürün |
| robots/sitemap/canonical/OG/hreflang | P1 | 1–3 gün | Teknik SEO tabanı |
| Sözlük lazy-load/server-only | P1 | 2–4 gün | Daha küçük başlangıç JS |
| Component code splitting | P1 | 1–3 gün | Parse/execute yükü azalır |
| Immutable asset caching | P1 | 0.5–1 gün | Tekrar ziyaret hızlanır |
| Gerçek sonuç paylaşım görseli | P1 | 2–4 gün | Share conversion artar |

### Gün 46–90 — Beta büyüme ve ölçek

| İş | Öncelik | Efor | Çıktı |
|---|---|---:|---|
| Always-on production backend | P1 | 1 gün | Soğuk başlangıç kalkar |
| Redis/uygun adapter + iki instance | P2 | 4–8 gün | Yatay ölçek tabanı |
| Oda snapshot/state store | P2 | 4–10 gün | Restart dayanıklılığı |
| Load ve chaos testleri | P2 | 3–6 gün | Kapasite sınırı bilinir |
| Türkiye beta + İngilizce community pilot | P2 | sürekli | Gerçek retention verisi |
| İlk yeni dil pilotu | P2 | 2–6 hafta | Kontrollü localization |
| Creator/turnuva deneyi | P2 | 1–3 hafta | Dağıtım kanalı testi |

---

## 23. “Global lansmana hazır” kabul listesi

### Ürün

- [ ] Yeni kullanıcı 60 saniye içinde oyun başlatabiliyor.
- [ ] Quick Match bekleme süreleri hedefte.
- [ ] Boş kuyruk için dürüst fallback var.
- [ ] Mod kuralları oyun içinde açık.
- [ ] Davet linki tek dokunuşla çalışıyor.

### Mobil

- [ ] 320–430 px aralığında yatay taşma yok.
- [ ] iOS Safari ve Android Chrome gerçek cihaz testi geçti.
- [ ] Klavye açıldığında input/CTA görünür.
- [ ] Safe area ve yatay yön çalışıyor.
- [ ] Zoom açık.

### Erişilebilirlik

- [ ] Klavye ile bütün temel akış tamamlanıyor.
- [ ] Modal focus trap ve focus return var.
- [ ] İkon kontrollerin accessible name'i var.
- [ ] Kontrast otomatik testleri geçiyor.
- [ ] Reduced motion çalışıyor.
- [ ] Ekran okuyucu oyun sonucunu anlayabiliyor.

### Güvenilirlik

- [ ] 30–90 sn kopmada oyuncu maça geri dönüyor.
- [ ] Deploy aktif odaları plansız bitirmiyor.
- [ ] Health + synthetic match probe var.
- [ ] Crash-free session ≥%99.5.
- [ ] Incident/status akışı var.

### Güvenlik

- [ ] CORS allowlist.
- [ ] Her socket event'inde üyelik/yetki kontrolü.
- [ ] Uzun, tahmin edilemez oda/davet token'ı.
- [ ] Per-IP/per-session rate limit.
- [ ] Security headers ve dependency policy.
- [ ] Chat varsa rapor/block/moderasyon.

### SEO/marka

- [ ] Hukuken incelenmiş özgün marka.
- [ ] Custom domain.
- [ ] SSR/SSG landing.
- [ ] robots, sitemap, canonical, OG, hreflang.
- [ ] Search Console ve Bing doğrulaması.
- [ ] Privacy, Terms, Community, Contact.

### Ölçüm

- [ ] Funnel event'leri canlı.
- [ ] PII/ham chat/ham tahmin analytics'e gitmiyor.
- [ ] Activation, completion, reconnect, D1 ve share dashboard'u.
- [ ] Her release'te canary ve rollback.

---

## 24. En önemli 10 iş — kısa liste

Eğer yalnız on iş yapılacaksa sıra şu olmalı:

1. 390–600 px mobil kırılmayı düzelt.
2. Socket kopmasında bütün UI'ı kilitleme; reconnect recovery ekle.
3. “Hemen Rakip Bul” quick match akışını ana CTA yap.
4. Mod sayısını lansmanda üç çekirdek akışa indir.
5. Uzun, güvenli davet linki ve oda kodu kullan.
6. CORS/event authorization/rate limit güvenliğini sıkılaştır.
7. Serbest chat'i kaldır veya gerçek moderasyon ürünü kur.
8. Özgün marka + özel domain kararı ver.
9. SEO landing, social meta, robots/sitemap ve legal sayfaları yayınla.
10. Analytics + error monitoring + E2E/CI gate kur.

---

## 25. Son söz

CoWordle'ın sorunu “yeterince çok özelliği olmaması” değil. Hatta bugün en büyük risk, çekirdek ürün kanıtlanmadan mod ve seçenek sayısının artmasıdır. Ürünü çok iyi yapacak şey:

- daha az karar,
- daha hızlı ilk maç,
- kusursuz mobil,
- kopmaya dayanıklılık,
- özgün marka,
- paylaşım ve davet döngüsü,
- ölçülen retention,
- güvenli ve ölçeklenebilir gerçek zamanlı altyapı.

Bu sıra izlendiğinde ürün “Wordle klonu” algısından çıkıp “arkadaşların ve yabancıların aynı kelime üzerinde canlı yarıştığı sosyal oyun platformu” konumuna geçebilir. Küresele açılmanın gerçek yolu daha fazla özellik eklemek değil; aynı çekirdek deneyimi farklı ülkelerde hızlı, güvenilir, güvenli ve paylaşılabilir biçimde tekrar etmektir.

