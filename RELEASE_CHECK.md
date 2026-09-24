# CoWordle yayın kontrolü — 24 Eylül 2026

Hedef: https://play-cowordle.vercel.app. Doğru çalışma ağacı `cowordle-legacy`;
klasör adı tarihsel, ürün ana CoWordle sitesidir. Bu çalışma yerel kaynakları
hazırladı. Arayüz ve sunucu `0b8fadd` commit'iyle production'a gönderildi ve
https://play-cowordle.vercel.app üzerinde doğrulandı. Sunucu düzeltmesi
`f903938` commit'inde yer alıyor. Render'ın eski `legacy-modes` dalı `main`
olarak düzeltildi; `dep-dapsfbs9v7es739p67og` dağıtımı live durumunda.
Vercel production'daki eski `VITE_SOCKET_URL` override'ı kaldırıldı;
`dpl_Ckk8yhPnsR3aPPKdDPVPJRdMjjDA` dağıtımı canlı siteye bağlandı.

Canlı arayüz kontrolü: özel oda açma, oyun başlatma ve KALEM tahmini çalıştı;
390 px görünümde yatay taşma ve tarayıcı JavaScript hatası yok. Yayındaki
ana paket `/assets/index-DM5A_vLY.js`. Son tarayıcı kontrolünde gerçek
WebSocket frame'leri alındı ve ping 248 ms ölçüldü. Doğrudan backend alan adı
test tarayıcısında engellendiğinde canlı Vercel polling yedeğiyle bağlantı
kuruldu. İki gerçek Socket.IO istemcisiyle özel oda/katılma/başlatma/tahmin
kontrolü geçti: kendi harfleri görünür, rakibin harfleri ve hedef gizli.
Test odası kapatıldı. GitHub Actions 35860591495 başarılı; 14 tarayıcı testi
dahil bütün doğrulamalar geçti. Ölçümler tüm ağlar için gecikme garantisi değildir.

24 Eylül güncellemesi: Redis oda anlık görüntüleri ve oturum anahtarıyla otomatik
yeniden bağlanma `07428c9` ile canlıya alındı. `507133c` güvenli Express sürümünü
zorunlu kıldı; Render'da canlı, `/health` başarılı. Vercel'deki güncel istemci
`/assets/index-BopQGUFc.js`. Canlı iki oyunculu oda/katılma/başlatma/yeniden
bağlanma, Redis'e yazma ve oda silme kontrolleri geçti. `npm run check` başarılı;
`npm audit` sıfır bilinen açık gösteriyor. Kullanıcının seçtiği ücretsiz plan
korunuyor; soğuk başlangıç süresi devam ediyor.

## Ölçülen gecikme

Canlı sunucuda oda oluşturmadan, aynı makineden beşer ping:

| Bağlantı | Örnekler (ms) | Ortanca |
| --- | --- | --- |
| Canlı Vercel polling aktarımı | 392, 846, 525, 389, 399 | 399 ms |
| Doğru `/socket.io/` yoluyla doğrudan WebSocket | 214, 259, 242, 213, 299 | 242 ms |

Bu küçük örneklem yük testi veya p95 değildir. WebSocket ortancası yaklaşık
%39 daha düşük; kullanıcının ağı ve sunucu bölgesi sonucu değiştirebilir.
Eski doğrudan bağlantı denemesindeki eksik son `/` bağlantıyı bozuyordu.
Yeni istemci doğrudan bağlantıyı kullanır, engellenen ağlarda mevcut polling
aktarımıyla tekrar bağlanır. Yedek yolun daha yüksek gecikmesi devam edebilir.

## Yapılan düzeltmeler

- Gecikme ölçümünde 1500 ms zaman aşımı gerçek ping gibi gösterilmez;
  bekleyen onay callback'i temizlenir, arka plan sekmesinde ping gönderilmez.
- Tahmin, oda oluşturma/katılma ve liste yenileme işlemlerinin beklemeleri
  sınırlandı. Kopuk bağlantıda yeni tahmin/oda isteği kuyruğa eklenmez.
- Sunucu güncellemesi ile yerel saat aynı saniyeyi iki kez azaltmaz;
  Survival saati oyuncu nesnesini doğrudan değiştirmez.
- Kopan oyuncunun yeri kısa süre korunur; tarayıcı oturum anahtarıyla odaya,
  skoruna ve oyun durumuna döner. Oda durumu Redis'e kaydedilip restartta yüklenir.
- Hücre animasyonlarının zamanlayıcıları temizlenir. Sohbet alanına yazarken
  oyun tahtasına da harf girilmez. Mobil yakınlaştırma tekrar kullanılabilir.
- Günlük oyun ve sözlükleri gerektiğinde yüklenir. Ana JavaScript paketi
  577.97 KB / gzip 183.54 KB'den yaklaşık 364 KB / gzip 106 KB'ye iner.
- Canlı tahmin harfleri rakibe gönderilmez; oyuncuya özel oda güncellemeleri
  kullanılır. Relay oyuncusu kendi takımının ortak kelimelerini görmeye devam
  eder. Modlar, oda seçenekleri ve sohbet korunur.

## Doğrulama

- `npm run lint`: TypeScript kontrolü.
- `npm test`: sözlük, giriş doğrulama, hız sınırı, sekiz oyunculu eşzamanlı oyun,
  bütün modların açılması ve canlı tahmin harflerinin gizlenmesi.
- `npm run test:e2e`: masaüstü ve Pixel 5 boyutlarında 14 senaryo; gerçek
  production build için engellenmiş backend → proxy bağlantısı da dahil.
- `npm run build`: istemci ve sunucu production derlemesi.
- Bağımlılık kurulumu sırasındaki npm denetimi: 0 bilinen açık.

## Yayın sırası ve kalan sınırlar

1. Tamamlandı: sunucu `server/` kökünden yayınlandı; `/health` ve iki oyuncuyla
   kişiselleştirilmiş oda güncellemeleri doğrulandı.
2. Tamamlandı: istemci `client/` kökünden yayınlandı. Varsayılan backend için
   `VITE_SOCKET_URL` boş kalmalı; özel override varsa doğru HTTPS kök adresi
   olmalı. Vercel `/socket.io` ve `/api/health` rewrite'ları korunmalı.
3. Tamamlandı: canlı tarayıcıda WebSocket veri akışı ve mobil görünüm; iki
   istemciyle odaya katılma ve tahmin doğrulandı. Kopma ve zaman aşımı
   senaryoları 14 otomatik tarayıcı testinde doğrulandı.

Kalan sınır: Render Free 15 dakika hareketsizlikten sonra uyur; ilk bağlantı
yaklaşık bir dakika bekleyebilir. Redis'te odalar en fazla 24 saat tutulur,
oyuncu etkinliği bir saati aşan odalar geri yüklenmez. Sunucu kapalıyken tur
süresi dolarsa tur sonlandırılarak devam edilir. Gerçek çok-instance ve yüksek
trafik yük testleri yapılmadı.
