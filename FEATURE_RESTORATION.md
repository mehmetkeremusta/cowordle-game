# Özellik geri getirme kaydı — 2026-08-28

Kapsam: Kullanıcının eklediği özellikleri ana üründe korumak. Kaynak: sadeleştirme öncesi Git geçmişi (`7446889`) ve değişmeden korunan `cowordle-legacy` çalışma ağacı. Ana dal, önceki puan/görünürlük düzeltmelerinin üzerine ilerler; komple eski sürüme dönülmez.

| Özellik | Ana sürümdeki davranış | Kontrol |
| --- | --- | --- |
| Klasik | 5 tur; performansa dayalı puanlar ve kısmi ipucu puanı | Oyun kuralı ve çok oyunculu testleri |
| Hard | Yeşil konumları ve gerekli tekrar sayıları dahil sarı/yeşil harfleri kullanma zorunluluğu | Sunucu kuralı, tarayıcıda geçersiz ikinci tahmin |
| Hardcore | Gerçek konumlar gizli; renk sayıları ve elle renk notları | Ack/snapshot/reconnect gizliliği, notların puanı değiştirmemesi, mobil tahta |
| Word Rush | 180 saniye, ardışık kelimeler, başarısız kelimeden geçiş, canlı kelime sayısı | Gerçek iki kelime çözümü, tahta sıfırlama, süre sonu |
| Survival | Süreli hayatta kalma; yeşil +3 sn, sarı +1 sn; başarısız kelimede -15 sn | Bonus, eleme ve gerçek son hayatta kalan |
| Bayrak Yarışı | Dört takım, ortak tahta, 15 sn hamle, takım puanları turlar boyunca birikir | Dört takım puanı, sıra ve timeout, takım reconnect'i |
| Düello | 2 oyuncu, 6 ortak tahmin, 20 sn hamle, tur galibiyeti puanı, gerekirse uzatma | Üçüncü oyuncu reddi, sıra/timeout, puanın tek kez eklenmesi, 6. tur |
| Tuzak / Gizli Kelime | Gizli kelime seçimi, tur sırası seçimi, kendi turunda izleyici görünümü | Gizlilik, sıra yetkisi, otomatik son slot, özgün +100/-50 metrikleri |
| Klasik takım oyunu | Kırmızı/mavi/yeşil/sarı; takım puanı üyelerin ortalaması | Takım yetkilendirmesi ve ortalama puan |
| Özel ve açık oda ayarları | Mod, zorluk, 4–8 hak, süre, süresiz oyun, sohbet; hazır paketler korunur | Oluşturma ve sunucuda seçeneklerin korunması |
| Açık oda filtreleri | Dil, mod, süre ve zorluk; bitmiş odalar yeniden listelenir | Liste/sunucu ve arayüz akışları |
| Günlük ortak oda | Süresiz, puansız; bitiren oyuncudan sonra da arkadaş katılabilir | Katılma ve sıfır puan kontrolü |
| Sohbet ve tepkiler | Oda üyelerine özel, hız/uzunluk sınırlı, klavyeyi tetiklemez | Socket yetkilendirmesi, gerçek tarayıcı mesajlaşması |
| Davet, oda kodu, renk/avatar, tema, ses, istatistik, paylaşım | Mevcut özellikler korunur; açık oda ekranında 6 karakterli kod kesilmez | Davet/kod tarayıcı testi; diğerlerinde kod karşılaştırması |

## Korunan düzeltmeler

Redis saklama, dağıtık oda kilidi, session-token ile reconnect, sunucu doğrulaması, yüksek entropili oda kodu, erişilebilir ekranlar, mobil düzen, PWA/SEO ve sözlüklerin dinamik yüklenmesi korunur. Sonuç satırları animasyonu bekleyerek gizlenmez; liderlik tablosu sunucunun toplam puanını gösterir. Sarı kutuların harfleri beyaz kalır.

Ek regresyonlar: Tuzak tur seçimi sırasında ayrılan oyuncu atanmış tur numaralarını düşüremez; son rakip ayrıldığında kalan oyuncuya haksız -50 ceza verilmez. Word Rush/Survival sonuç ekranı kullanılmamış 100 kelimelik havuzu değil yalnızca ulaşılan kelimeleri listeler. Düello uzatması 6/5 şeklinde yanlış etiketlenmez. Eski ve yeni emoji tepkileri birlikte korunur.

## Tekrar çalıştırma

- `npm run test`: TypeScript derlemesi; sözlük, güvenlik, storage, puan, mod ve gerçek Socket.IO testleri.
- `npm run test:e2e --workspace=client`: ayrı yerel fixture sunucusu (3101) ve Vite (5175); masaüstü ve Pixel 5.
- `npm run build`: production derlemesi.

Tarayıcı fixture'ı production sunucusuna eklenmiş bir endpoint değildir. `server/src/tests/e2e_server.ts` yalnızca loopback'te ayrı süreçtir; production ortamında başlamayı reddeder.

Windows'ta Playwright'ın alt süreçleri kapatması sandbox dışında test çalıştırma izni gerektirebilir. Sunucu birim testleri `tsx` yerine derlenmiş JavaScript ile çalışır; canlı `REDIS_URL` test sürecine verilmez. 87 puanlık eski smoke senaryosu yalnızca sonuç bileşeninin gösterim fixture'ıdır; gerçek puanlar ayrıca gerçek tahminler ve beş turluk maç/yeniden oynama testiyle doğrulanır.

Tam kombinasyonların (mod × dil × süre × tahmin hakkı × zorluk × oyuncu sayısı) tümü denenmiş sayılmaz. Özellikle production Redis/çok-instance failover, uzun süreli yük ve gerçek cihaz/gerçek ağ testleri bu yerel paketten ayrı tutulmalıdır.

## Yayın durumu

Çalışma yereldir; bu istek kapsamında GitHub push / Vercel veya Render production dağıtımı yapılmadı. Legacy değiştirilmedi. Yeni arayüz yeni Socket.IO olaylarını kullandığı için yayın sırasında önce backend, sonra frontend doğrulanmalıdır.

## Son doğrulama — 2026-08-28

| Kontrol | Sonuç |
| --- | --- |
| `npm run lint` ve doğrudan istemci TypeScript kontrolü | Başarılı |
| `npm run test` / derlenmiş test çalıştırıcısı | Bütün paketler başarılı; 183 geri getirilen mod kontrolü, 56/56 çok oyunculu simülasyon |
| `npm run test:e2e --workspace=client` | 38/38 başarılı; masaüstü Chrome ve Pixel 5 emülasyonu |
| Gerçek beş tur ve yeniden oynama | Süresiz Klasik: her ilk tahmin 70, beş tur 350, yeni maç 0; iki ekran boyutunda başarılı |
| `npm run build` | Sunucu, istemci ve PWA üretim derlemesi başarılı |
| Görsel kontrol | Masaüstü/mobil beşinci tur sonuç görüntüleri incelendi; puanlar ve oynanan kelimeler görünür |
| `git diff --check` | Temiz |
| Legacy çalışma ağacı | Temiz; değişiklik yapılmadı |

Üretilen tarayıcı ekran görüntüleri `client/test-results/` altında tutulur; tekrar test çalıştırıldığında yenilenir ve Git'e alınmaz. Canlı Redis veya üretim sitelerine bu testler sırasında bağlanılmadı.
