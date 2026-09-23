# CoWordle yayın kontrolü — 23 Eylül 2026

Hedef: https://play-cowordle.vercel.app. Doğru çalışma ağacı `cowordle-legacy`;
klasör adı tarihsel, ürün ana CoWordle sitesidir. Bu çalışma yerel kaynakları
hazırlar; canlıya gönderim yapılmadı.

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
- Mevcut sunucu kopan oyuncuyu hemen sildiği için istemci eski socket kimliğiyle
  donmuş tahtada tutulmaz; açıklama gösterilip lobiye döner. Otomatik maç
  kurtarma bu değişiklik kapsamında eklenmedi.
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

1. Sunucu değişikliğini `server/` kökünden yayınla; `/health` ve iki oyuncuyla
   kişiselleştirilmiş oda güncellemelerini doğrula.
2. İstemciyi `client/` kökünden yayınla. Varsayılan backend için
   `VITE_SOCKET_URL` boş kalmalı; özel override varsa doğru HTTPS kök adresi
   olmalı. Vercel `/socket.io` ve `/api/health` rewrite'ları korunmalı.
3. Gerçek tarayıcıda WebSocket'e yükselme, davetle katılma, tahmin gönderme,
   mobil oyun ve kopma sonrası kullanıcı akışını kontrol et.

Kesintisiz geniş lansman için mevcut altyapının sınırları çözülmeli: odalar
sunucu belleğinde, restart/uyku odaları kaybettirir; otomatik oturum kurtarma
yoktur. Uykuya geçmeyen, hedef oyunculara yakın bölgede bir backend ve kalıcı
oda/oturum depolaması gerekir. Bu çalışma hosting planını veya bölgesini
değiştirmedi; gerçek çok-instance ve yüksek trafik yük testleri yapılmadı.
