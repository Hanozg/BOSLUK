# Günlük Pop-Up Açılışının Gerçekçi Görsellerle Yenilenmesi

Mevcut kodla çizilmiş katmanlı pop-up sahnesi kaldırılarak yerine yapay zeka ile üretilecek **3 özel, stüdyo fotoğrafı gerçekliğinde masalsı kütüphane ve bahçe pop-up defter görseli** eklenecek. Bu görseller temiz bir çerçeve, yumuşak ışık süzülmesi ve fare/dokunma hareketine duyarlı hafif 3 boyutlu derinlik eğimiyle hatasız ve akıcı biçimde sunulacak.

## Kullanıcı Onayı & Netleşen Kararlar

> [!IMPORTANT]
> Önceki soruların yanıtlarına göre aşağıdaki üç temel karar kilitlendi:

- **Hareket Tarzı**: Üretilen gerçekçi pop-up görselinde **hafif 3 boyutlu derinlik eğimi** (imleç hareketiyle yumuşak perspektif tepkisi) uygulanacak; karmaşık ve bozulabilen çok parçalı SVG katmanları tamamen kaldırılacak.
- **Masalsı Dünya**: Açılan defterin içinde **sıcak ışıklı, masalsı eski bir kütüphane ve kemerli bahçe** sahnesi yer alacak.
- **Görsel Çeşitliliği**: Temalara uyum sağlayan **3 özel sahne** üretilecek (Klasik, Yılbaşı ve Gece/Sakura atmosferi).

---

## 1. Genel Bakış & Temel Konsept

- **Ne Sağlar**: Kullanıcı kapalı günlük defterinin kapağına dokunduğunda, yumuşak sayfa/defter açılma sesi eşliğinde gerçekçi bir fotoğraf gibi görünen açık pop-up defter sahnesi yumuşakça ortaya çıkar ve hafif 3 boyutlu derinlik eğimiyle incelenebilir.
- **Neden Daha İyi**: Kodla çizilen geometrik kule ve silüetler yapay ve bozuk duruyordu; stüdyo ışığında kesilmiş kağıt maket fotoğrafı kalitesindeki üretilmiş görseller hem masalsı hem de gerçekçi bir sanat kitabı hissi verir ve farklı ekranlarda hiçbir katman kayması/çizim hatası yaşanmaz.
- **Temel Değer**: Defteri açmak küçük bir ritüel gibi hissettirir; kullanıcı istediği an **Sayfaya Geç ve Yaz** diyerek mevcut dolma kalemli ve sesli sayfa çevirmeli günlüğüne geçebilir.

---

## 2. Kullanıcı Deneyimi & Görsel Tasarım

### Temel Kullanıcı Akışı
1. **Kapalı Defter Görünümü**: Kullanıcının aktif temasına özel deri/kadife kapak, süslü **G** monogramı, sağ üst tarih damgası ve **Defteri Aç** düğmesi merkezde net ve hatasız görünür.
2. **Yumuşak Açılış & Derinlik Sahnesi**: Kapağa dokunulduğunda defter açılış sesi çalar; kapak tek ve pürüzsüz bir geçişle açılarak yerini seçilen temaya ait gerçekçi pop-up kütüphane ve bahçe görseline bırakır. Görsel hafifçe yakınlaşarak (ölçek + saydamlık geçişi) belirir ve sıcak bir ışık yansıması yüzeyden süzülür.
3. **Hafif 3 Boyutlu Eğim**: Kullanıcı imlecini görselin üzerinde gezdirdiğinde sahne ±6–8 derece arasında yumuşak ve ağırlıklı biçimde eğilir; kenarlardaki hafif parlama açıyı takip ederek gerçek kağıt maket derinliğini hissettirir.
4. **Günlüğe Geçiş ve Tekrar İzleme**: Görselin hemen altında üç sade eylem yer alır: **Sayfaya Geç ve Yaz** (mevcut 2 sayfalı dolma kalemli günlük), **Tekrar Aç** (açılış geçişini baştan oynatır) ve **Kapat** (deri kapağa geri döner).

### 3 Özel Pop-Up Sahnesi ve Tema Eşleşmesi
| Sahne | Kullanıldığı Temalar | Görsel Atmosfer |
| :--- | :--- | :--- |
| **Klasik Sıcak Kütüphane & Bahçe** | Orijinal Krem, Cozy Lo-Fi, Savaş & Çelik, Aşk & Romantik | Deri ciltli krem sayfalardan yükselen sıcak mum ışıklı eski ahşap kitaplık galerisi, gül kemerli bahçe terası, minik taş çeşme ve sıcak fenerler |
| **Yılbaşı Kütüphanesi & Kış Bahçesi** | Yılbaşı | Zümrüt kadife ciltli sayfalardan yükselen kar serpilmiş cam kış bahçeli kütüphane, sıcak altın ışık dizileri, minik çam ağaçları ve şömine parıltısı |
| **Gece & Büyülü Bahçe Kütüphanesi** | Gece Moru, Anime Sakura, Cyberpunk, Siber Mavi | Koyu lacivert/mürdüm ciltli sayfalardan yükselen ay ışıklı masalsı okuma köşkü, kemerli ışıklı pencereler, salkım çiçekli bahçe geçitleri ve zarif fenerler |

### Tipografi, Renk ve Hareket İlkeleri
- Mevcut günlük başlık serif ve el yazısı fontları ile temaya duyarlı renk değişkenleri aynen korunur.
- Görsel, yuvarlatılmış zarif bir çerçeve içinde tek odak noktası olarak konumlandırılır; etrafına gereksiz rozet veya kalabalık kutular eklenmez.
- Yalnızca ekran kartı hızlandırmalı dönüşüm (`transform`) ve saydamlık (`opacity`) özellikleri canlandırılır; titreme, kayma veya kesilme yaşanmaz ve hareketi azaltma tercihi desteklenir.
- Alt kısımdaki **Sayfaya Geç ve Yaz**, **Tekrar Aç** ve **Kapat** düğmeleri mobil ve masaüstünde tek satırda rahatça tıklanabilir boyutta tutulur.

---

## 3. Önemli Ürün Kararları & Ödünleşimler

- **Kodla Çizilmiş Çok Katmanlı SVG Yerine Üretilmiş Stüdyo Görselleri**
  - *Seçilen Yaklaşım*: 3 yüksek kaliteli, 16:9 oranlı, gerçekçi kağıt-kesim maket estetiğinde üretilmiş pop-up kitap görseli.
  - *Neden*: Gerçekçi ışık, gölge, kağıt dokusu ve mimari detayda rakipsiz kalite sağlar; tarayıcılar arası 3B düzlem bozulmalarını ve taşma hatalarını tamamen ortadan kaldırır.
  - *Elenen Alternatif*: CSS 3B eksenlerinde döndürülen düz SVG parçaları (önceki sürümde yapay ve bozuk göründüğü için reddedildi).
- **Tam 360° Çevirme Yerine Kontrollü Hafif Derinlik Eğimi**
  - *Seçilen Yaklaşım*: Görseli merkezde sağlam tutan yumuşak imleç takipli ±6–8° perspektif eğimi ve ince ışık parıltısı.
  - *Neden*: Tek parçalı gerçekçi fotoğrafı bozmadan ya da kenarlardan kopmadan canlı bir derinlik hissi verir.

---

## 4. Teknik Mimari & Veri Stratejisi *(Teknik Referans)*

```text
┌──────────────────────────────────────────────────────────┐
│                     Günlük Görünümü                      │
│  (Durum: Kapalı ──► Açılıyor ──► Pop-Up ──► Açık Günlük) │
└────────────────────────────┬─────────────────────────────┘
                             │
              ┌──────────────┴──────────────┐
              ▼                             ▼
┌───────────────────────────┐  ┌───────────────────────────┐
│   Pop-Up Açılış Sahnesi   │  │  Açık 2 Sayfalı Günlük    │
│ • Temaya göre kapak & G   │  │ • Takvim, tarih damgası   │
│ • 3 özel stüdyo görseli   │  │ • Dolma kalem + el yazısı │
│ • Hafif 3B eğim & parlama │  │ • Sayfa çevirme sesi/gölge│
│ • Geç / Tekrar Aç / Kapat │  │ • "3D Açılış" geri dönüşü │
└─────────────┬─────────────┘  └───────────────────────────┘
              │
              ▼
┌──────────────────────────────────────────────────────────┐
│              Yerel Varlıklar & Ses Servisi               │
│  • 3 üretilmiş pop-up görseli (16:9, yüksek çözünürlük)  │
│  • Mevcut kapak görselleri ve tema renk eşleşmeleri      │
│  • Mevcut açılış & sayfa çevirme ses efektleri           │
└──────────────────────────────────────────────────────────┘
```

- **Durum & Etkileşim Eşleşmesi**:
  - `Kapalı → Açılıyor → Pop-Up`: Kapak tıklanınca defter açılma sesi tetiklenir, kapak yumuşakça aralanır ve aktif temanın karşılık geldiği üretilmiş pop-up görseli nazikçe odaklanarak açılır.
  - `Pop-Up Eğim Kontrolü`: İmleç pozisyonu (`pointermove`) yumuşak `transform` açısına ve parlama konumuna çevrilir; imleç ayrılınca merkez açısına pürüzsüzce döner.
  - `Yükleme & Yedek Güvenlik`: Görsel yüklenemezse veya geçiş sırasında temanın kendi sıcak kağıt gradyanı ve monogramı gösterilerek asla boş çerçeve oluşmaz.
  - `Mevcut Özelliklerin Korunması`: Firestore günlük kaydı, misafir yerel depolama, takvimden tarih seçimi, el yazısı/düz yazı geçişi, dolma kalem animasyonu ve sayfa çevirme ses/gölge efektleri aynen korunur; veritabanı veya güvenlik kuralları değiştirilmez.
- **Üretim Sırası**: Onay sonrası 3 görsel aynı anda paralel olarak üretilecek, ardından sahne bileşeni sadeleştirilip temiz 3B eğim ve parlama efektleriyle bağlanacak ve derleme/tip kontrolüyle doğrulanacaktır.
