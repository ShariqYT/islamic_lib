import type { Dictionary } from "@/lib/i18n/dictionaries";
import { firstPassDictionary } from "@/lib/i18n/dictionaries/first-pass";

const values = [
  String.raw`IslamicLib — Manevi kayıtları keşfedin
İncelenmiş İslami manevi kayıtları, sözleri, sanatçıları, yayınları ve çalma listelerini keşfedin. Her kaydın ardındaki insanları ve anlamı tanıyın.`,
  String.raw`Giriş yap
Oynat
Duraklat
{title} parçasını oynat
Paylaş
Kapat
Geri
Sonraki
Önceki
Tümünü gör
Tümünü görüntüle
Yükleniyor…
Tekrar dene
Giriş yap
Hesap oluştur
Kütüphaneye katıl
{name} tarafından
{count} kayıt
1 kayıt
Çok yakında
Ana sayfaya dön`,
  String.raw`Dil
Dil seçin
Dil değiştirildi`,
  String.raw`Ana gezinme
Mobil gezinme
Gezinme menüsünü aç
Gezinme menüsünü kapat
Dinle
Keşfet
Göz at
Popüler
Yeni yayınlar
Kur'an
Ara
İstasyonlar
Üreticiler
Çalma listeleri
Hatırlatıcılar
Ramazan
Bayram kayıtları
Daha fazla
Daha fazla herkese açık sayfa
Öne çıkanlar
Tüm kayıtlar
Şu an popüler
Yeni eklendi
Oku ve dinle
Her şeyi bul
Sakinlik, uyku, odaklanma
Doğrulanmış sesler
Topluluk seçimleri
Namaz ve zikir
Hicri tarihler ve iftar
Dinlemek, favorilerinizi kaydetmek ve sıranızı tüm cihazlarda korumak için giriş yapın.
Kütüphanem
Yönetim çalışma alanı
Uygulamayı yükle
Ana ekrana ekle`,
  String.raw`IslamicLib ana sayfası
Kütüphanede ara
Koyu temaya geç
Açık temaya geç
Yönetici
{name} için hesap menüsü
{count} okunmamış bildirim
Dinleme
Sizin için
Dinleme geçmişi
Bildirimler
Hatırlatıcılar ve namaz vakitleri
Oluştur
Neşid gönder
Gönderilerim
Üretici stüdyosu
Hesap ayarları
Çıkış yap
Çıkış yapılıyor…
Dinleyici
Üretici
Moderatör
Yönetici
Süper yönetici`,
  String.raw`Geri bildirim ve düzeltmeler
Daha az gürültü. Daha çok anlam.
Bir sonraki huzur anınız
burada başlıyor.
Kendinize uygun sesi bulun
Gerçek sesler. Anlamlı sözler. Yavaşlayıp önemli olana kulak vermek için bir alan.
Sırada ne dinleyeceğinizi bulun
Keşfet
Topluluk
Önemli bilgiler
Tüm kayıtlar
Popüler
Yeni yayınlar
Ruh hâli istasyonları
Herkese açık çalma listeleri
Kur'an
Üreticiler
Amacımız
Neşid gönder
Hatırlatıcılar
Ramazan ve Bayram
Uygulamayı edin
Kütüphaneniz
Giriş yap
Telif hakkı
Hak ihlali bildirin
Gizlilik
Koşullar
Anlamlı dinleme için hazırlandı.`,
  String.raw`Sizin alanınız. Sizin ritminiz.
Sizinle kalacak bir şey keşfedin.
Gürültüden uzaklaşın. Kendinizi dinleyin.
Bu an için
bir ses bulun.
Günlük yenilenmeniz burada başlıyor. Anlamlı İslami manevi kayıtları keşfedin, sevdiğiniz sesleri bulun ve önemli şeylere biraz yer açın.
Kendinize uygun sesi bulun
Neden buradayız
Gerçek sesler. Anlamlı sözler.
Tamamen farklı bir dinleme biçimi.
Bilinçli dinleme için bir alan
Daha az gürültü. Daha çok anlam.
Ruhunuza iyi gelir.
Öne çıkan kayıt
Kaydı ve sözleri aç
Günlük yenilenmeniz
Biraz daha yakın.
Biraz daha sakin.
IslamicLib'in amacı
Gerçek sesler ve anlamlı sözler. Her kayıt özenle incelenir, her söz kendi yazısıyla sunulur; Kur'an ve günlük hatırlatmalarınız için sakin bir köşe vardır. Tamamen farklı bir dinleme biçimi.
Kütüphaneye göz at
Sıradaki bölümünüzü seçin
Merakınızın peşinden gidin.
Tüm kayıtlar
Şu an popüler
Yeni yayınlar
Çalma listeleri
Tekrar tekrar dinleniyor, bir nedeni var
Yeni favoriniz
Tüm kayıtları gör
İyi şeyler biraz özen ister
Dinlemeye kısa bir ara.
Yeni bir koleksiyon hazırlanıyor.
Kayıtlar geçici olarak kullanılamıyor. Lütfen biraz sonra tekrar deneyin.
Kütüphaneyi bağlıyoruz. Katalog hazır olduğunda incelenmiş kayıtlar burada görünür.
İncelenmiş ilk kayıtlarımız yakında geliyor. Yeni bir dinleme keşfetmek için tekrar uğrayın.
Kütüphaneyi tanıyın
İncelemeden yeni çıktı
Yeni eklenen kayıtlar
Kayıtların ardındaki sesler
Sanatçılarla tanışın
1 öne çıkan kayıt
{count} öne çıkan kayıt
Kataloğun tamamına göz at
Öne çıkan kayıt
Dinleme vitrini
Öne çıkanı oynat
Ruh hâli istasyonları
Bir duyguya dokunun
Tüm istasyonlar
Keşfedilecek daha çok şey
Yüce Kur'an
Okuyun, dinleyin ve düşünün.
On dilde çeviriler, kelime kelime anlamlar, tefsir ve ayet ayet tilavet ile 114 surenin tamamı.
Kur'an'ı aç
Hatırlatmalar ve ayetler
Günlük ayet, namaz vakitleri ve nazik hatırlatmalar.
Zikir, okuma veya bilinçli bir dinleme molası için hatırlatma kurun — her yerde sizinle olur.
Hatırlatıcı kur
Daha çok bağ. Daha az kaydırma.
Bir çalma listesinden fazlası.
Kendinize ayırdığınız bir an.
Her kaydın ardındaki sesleri, hikâyeleri ve sözleri keşfedin.
Seslerle tanışın
Bir şey mi arıyorsunuz? Kayıtları, sanatçıları ve sözleri arayın`,
  String.raw`Ramazan mübarek olsun
{day}. gün · sahur ve iftar vakitleri, Ramazan neşidleri ve hatminiz
Yılın en hayırlı on günü
Bugün Arefe günü
Zilhicce'nin {day}. günü
Bayramınız mübarek olsun!
Kurban Bayramınız mübarek olsun
Bayram çalma listesiyle kutlayın`,
  String.raw`ISLAMICLIB KOLEKSİYONU
Sizi etkileyen bir sesi
keşfedin.
İncelenmiş kayıtlar, özenli künyeler ve her dinlemenin ardındaki sözler. Bugün içinizde ne doğru geliyorsa oradan başlayın.
Başlık, sanatçı veya söz ara
Özenle dinleyin.
Herkese açık her kayıt koleksiyona katılmadan önce incelenir.
İnceleme sürecimiz
Koleksiyonları keşfet
Tüm kayıtlar
Kayıt türüne göre filtrele
Tüm türler
Neşidler
Naatlar
HERKESE AÇIK KATALOG
HAZIR OLDUĞUNUZDA
Başlamak için güzel bir yer
{language} kayıtları
Büyüyen bir koleksiyon
Naatlar yakında.
Herkese açık koleksiyonda henüz incelenmiş naat kaydı yok.
Bu filtrelerle eşleşen kayıt yok.
Başka bir kayıt türü, dil veya ses filtresi deneyin.
Naat ilkeleri
Naatlarda enstrümana izin verilmez.
Kaydın bu ilkeye uyduğundan emin olun; gönderiler yayımlanmadan önce incelenir.
İnceleme sırasında bunu kontrol edin.
Kayıtlar yayımlanmadan önce incelenir.
Dile göre filtrele
Tüm diller
Sese göre filtrele
Ses
Herhangi bir ses
Yayımlanan kayıtlar`,
  String.raw`Arapça harekeler ve yaygın harf biçimleri normalleştirilir. Tam sonuç bulunmazsa en son 300 herkese açık kayıtta yakın yazımlar aranır.
Onaylı sözlerde ara
Sözlerdeki kelime veya ifade
Herhangi bir sanatçı
Herhangi bir albüm
Tüm diller
Herhangi bir ses
Kayıt türü
Tüm türler
Neşid
Naat
Herhangi bir ruh hâli
{count} etkin
{name} filtresini kaldır
“{query}” için çalma listelerinde ara
Arama sonuçları
Koleksiyon geçici olarak kullanılamıyor.
Biraz sonra tekrar arayın.
Bazı arama filtreleri geçersiz.
Güncelleyip yeniden deneyin.
Sırada ne dinleyeceğinizi bulun
KEŞFET
HERKESE AÇIK KAYITLAR
Aradığınızı bulun
Koleksiyonda
arama yapın.
İncelenmiş kayıtları başlığa, sanatçıya, albüme, onaylı sözlere, dile veya yayın tarihine göre arayın.
Başlık, sanatçı, albüm veya çevriyazı ara
Başlık, sanatçı, albüm veya çevriyazı ara
Ara
Filtreler ve sıralama
Sözler, sanatçı, albüm, tür, dil, ses, ruh hâli, yayın tarihleri
Sözler
Sanatçı
Albüm
Dil
Ses
Ruh hâli veya etkinlik
Yayın başlangıcı
Yayın bitişi
Sıralama
En yeni önce
Başlık A–Z
Filtreleri sıfırla
Filtreleri uygula
{count} kayıt
1 kayıt
Onaylı herkese açık katalogda “{query}” için sonuçlar
Onaylı herkese açık katalog
Bu filtrelerle eşleşen yayımlanmış kayıt yok.
Daha kısa bir ifade deneyin, yazımı kontrol edin veya bir filtreyi kaldırın.`,
  String.raw`{title} istasyonu
{count} kayıt karıştırıldı · otomatik oynatma devam ediyor
Bu istasyon hâlâ sakin
Henüz kayıt eklenmedi.
Bu istasyon yüklenemedi.
Bu sayfa son kaydı geçti.
Dinlemeye devam etmek için ilk sayfaya dönün.
İlk sayfa
Bu istasyon kısa bir mola veriyor.
İstasyonlar ayarlanıyor
Ekibimizin etiketlediği incelenmiş kayıtlar
KEŞFET
RUH HÂLİ İSTASYONLARI
Bir duyguya dokunun
Her an için
istasyonlar.
Bir ruh hâli seçin; incelenmiş kayıtlar özenle karıştırılarak çalmaya devam etsin. İstasyon bittiğinde benzer neşidler dinlemeyi sürdürür.
İstasyon
Koleksiyon
Oynat
İstasyonu oynat
Tümünü oynat
Mevsimler ve kutlamalar
Ramazan ve Bayram koleksiyonları, incelemecilerin etiketlediği kayıtlardan derlendi.
Ramazan modu
Tüm istasyonlar
Ruh hâli istasyonu
Mevsimlik koleksiyon
Karıştırmadan sonra benzer neşidlerle otomatik oynatma sürer
Bu istasyonda
Bu koleksiyonda
{count} incelenmiş kayıt
Bu istasyon hâlâ sakin.
İncelemeciler etiketledikçe kayıtlar burada görünür. Bu arada koleksiyonun tamamını keşfedin.
Neşidleri keşfet
Sakinlik
Daha huzurlu bir kalp için yumuşak sesler.
Uyku
Günü bitirirken dinlenecek yavaş, hafif neşidler.
Odaklanma
Çalışma, iş ve tefekkür için dengeli kayıtlar.
Çocuklar
Genç dinleyiciler için neşeli, sade neşidler.
Ramazan
Mübarek aya özel neşidler — sahur, iftar ve son on gece.
Bayram
Ramazan Bayramı ve Kurban Bayramı için neşeli neşidler.`,
  String.raw`Bu indirme şu anda kullanılamıyor. Lütfen biraz sonra tekrar deneyin.
İndirme hazırlanıyor…
İndir
Ses dosyasını indir
İndirme başlıyor
Yükleyen kişi, kişisel dinleme için indirmeye izin veriyor.
Sanatçı
Şuradan
Çeviri
Sırada ne dinleyeceğinizi bulun
KAYIT
DİNLEMEK İÇİN ONAYLANDI
{language} neşidi
{language} naatı
Süre
Yayınlandı
Dil
Sözler
Senkronize
Dahil
Künye
Bu kayıtla ilgili hak endişesini bildirin
Sözler
Kayıt çalarken satırlar eşlik eder. Bir satıra dokunarak o noktaya atlayın.
Bu kaydın sözleri ve varsa çevirisi.
{name} kişisini destekle
Bu satırı paylaş`,
  String.raw`Ses oynatıcı
Şimdi çalanı aç: {artist} — {title}
Sırada {count} kayıt var
Oynatıcıyı kapat ve sırayı temizle
Oynatıcı panelleri
Şimdi çalıyor görünümleri
Sözler, sıra ve ayrıntılar
Oynatıcı paneli
Paneli kapat
Sıradaki
{count} kayıt · {time} kaldı
Bu kayıttan sonra sırada hiçbir şey yok
Karıştırma açık — sıradaki kayıt bu listeden rastgele seçilir.
Herhangi bir parça menüsünden Sonraki veya Sıraya ekle seçerek kayıt ekleyin.
Daha önce çalındı
Karıştır
Temizle
Bağlanıyor…
Arabelleğe alınıyor…
Çalıyor
Şimdi çalıyor
Duraklatıldı
Şimdi çalanı aç
Şimdi çalanı kapat
Sözler
Sıradaki
Hakkında
Sonraki parça
Önceki parça
Oynatıcıyı kapat
Otomatik oynatma
Sıra bitince benzer neşidler çalmaya devam eder.
Sıra bitince oynatma durur.
Bir istasyon başlat
Eklenecek bir şey bulun
Yayınla
Yayın yapılıyor`,
  String.raw`Senkronize sözlerle tam kayıtlar
Sıranız ve konumunuz cihazlar arasında sizi takip eder
Beğeniler, çalma listeleri ve dinleme geçmişi
Dinlemek için giriş yapın
{title} kaydını dinlemek için ücretsiz bir IslamicLib hesabı gerekir.
Dinlemek için ücretsiz bir IslamicLib hesabı gerekir.`,
  String.raw`{pages} sayfadan {page}. sayfa
Önceki
Sonraki
Önceki sayfa
Sonraki sayfa
{page}. sayfa`,
  String.raw`Dinleme ana sayfanız
Üretici stüdyosu
Önemli şeyler için küçük bir alan
ALANINIZ
KENDİNİZE GÖRE DÜZENLEYİN
STÜDYONUZ
Genel bakış
Beğenilen neşidler
Çalma listeleriniz
Kaydedilmiş albümler
Takip edilenler
Sizin için
Dinleme geçmişi
Bildirimler
Hatırlatıcılar
Neşid gönder
Gönderilerim
Hesap ayarları
Yayınlarınız
Dinleme analizleri
Üretici profili
Yeni gönderi
İnceleme durumu
Keşfe dön`,
  String.raw`Oku · Dinle · Düşün
Yüce
Kur'an.
Özgün Arapça metin, çevriyazı, {count} dilde çeviri, kelime kelime anlam, tefsir, ayet ayet tilavet ve ezber modu ile tüm sureler.
Fatiha ile başlayın
Günlük hatırlatmalar
Sureler
Ayetler
Çeviriler
Tilavet
Tüm sureler
Sure {number}
Mekki
Medeni
{count} ayet
Sureyi dinle
Tilaveti duraklat
Tilavete devam et
Çeviri
Çevriyazı
Kelime kelime
Tilaveti takip et
Ezberle
Ayete git
Git
Tefsir
Önceki sure
Sonraki sure
Tilavet · Mishary Alafasy
Bağlam içinde oku`,
  String.raw`Hatim planlayıcı
Tüm Kur'an'ı kendi hızınızda tamamlayın.
Kaç günde bitireceğinizi seçin. Her gün mushafın eşit bir bölümünü, sayfa başından başlayarak okuyun.
gün
Gün · günde bir cüz
günde yaklaşık {pages} sayfa
Planımı başlat
Hatim · {days} günlük plan
Hatim tamamlandı.
{days} günün {day}. günü
Yolunda
{count} gün geride
{count} gün ileride
Bugünün bölümü
Arayı kapat
İleriden oku
{from}–{to}. sayfalar
Şimdi oku
Okundu olarak işaretle
Tüm bölümler
Planı sıfırla
Tüm Kur'an'ı okudunuz.
Elhamdülillah. Hazır olduğunuzda yeni bir plan başlatın.
Yeni plan`,
  String.raw`Ezberle
Her ayeti birkaç kez, sonra tüm bölümü dinleyin. Kendinizi sınamak için metni gizleyin.
Ayetler
ile
Her ayeti tekrarla
Bölümü tekrarla
Dokunana kadar Arapçayı gizle
Ezbere başla
Oturumu durdur`,
  String.raw`Şehir seçin
Hesaplama ve uyarılar
Bugünün namaz vakitlerini görün
Vakitler konumunuza göre bu cihazda hesaplanır — tarayıcınızdan ayrılmaz.
Kıbleyi bulun
Kâbe'nin yönünü görmek için konumunuzu seçin. Telefonda pusula sizinle birlikte döner.
Telefon pusulasını kullan
Pusulayı durdur
Kıbleye dönüksünüz.
Gerçek kuzeyden saat yönünde Kâbe'nin yönü.
Mekke'ye {km} km
Hatırlatmalar · Ayetler · Namaz
Küçük hatırlatmalar,
kalıcı bir ışık.
Her gün Kur'an'dan bir ayet ve dua, bulunduğunuz yerin namaz vakitleri, sessiz bir zikir sayacı ve önemli olana dönmenizi sağlayan nazik hatırlatmalar.
Bugün
Nerede olursanız olun her gece yarısı değişir.
Hatırlatmalarınız
IslamicLib açıkken, arka planı etkinleştirdiğinizde ve takviminize ekledikten sonra her yerde çalar.
Namaz vakitleri
Cihazınızda hesaplanır.
Kıble
Pusulalı telefonlarda canlı.
Zikir sayacı
Saymak için daireye dokunun. Sayım bu cihazda kalır.
Kur'an'ı oku
Ramazan ve Bayram
Arka plan hatırlatmaları
Konumumu kullan
veya bir şehir seçin
Değiştir
Sonraki namaz`,
  String.raw`Sahur ve iftar vakitleri
Sahurun bitişini ve iftarın başlangıcını canlı geri sayımla görmek için konumunuzu seçin. Bilgiler bu cihazda kalır.
İlgili
Namaz vakitleri ve hatırlatmalar
Hatim planlayıcı
Bugün
Ramazan modu
Hicri takvim
Rahmet ayı
Ramazan
ve Bayram.
Bugünün Hicri tarihi, canlı geri sayımla sahur ve iftar, yılın önemli tarihleri ve mevsimlik neşidler — hepsi cihazınızda hesaplanır.
Önümüzdeki yıl
Bugünkü oruç
Bugünün oruç vakitleri
Sahur bitişi
İftar
İftara
Sahurun bitmesine
Ramazan neşidleri
Bayram çalma listesi`,
  String.raw`Alanınız
Yalnızca size özel`,
  String.raw`Dinleme ana sayfanız
Yeniden hoş geldiniz.
Yeniden hoş geldiniz.
Kütüphanenize ve takip ettiğiniz sanatçılara dönmek için giriş yapın.
Yönetici misiniz?
Yönetime giriş yapın
Giriş yap
YENİDEN HOŞ GELDİNİZ
E-posta adresi
Parola
Parolanızı mı unuttunuz?
Kütüphanede yeni misiniz?
Hesap oluşturun`,
  String.raw`KÜÇÜK BİR SAPMA / 404
Biraz yoldan mı çıktınız?
Geri dönüş yolunu bulun.
Bu sayfa taşınmış olabilir veya kayıt artık mevcut değildir. Keşfedilecek hâlâ çok şey var.
Neşidleri keşfet
Kütüphanede ara
Bir nefes alalım
Kısa bir mola.
Hikâye burada bitmiyor.
Kütüphanenin bu bölümü yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin. Bu ekran hesabınızı ve kaydedilenlerinizi değiştirmedi.
Keşfe dön`,
  String.raw`Doğrulanmış
Sıra {rank}
Daha fazla ses
Göz at
Kütüphanenin bir köşesine geçin
Şu an popüler
Kütüphaneye yeni eklendi
İnsanların dinledikleri
En yeni incelenmiş kayıtlar
Tüm liste
Tümünü gör
Popüler kayıtlar
Yeni kayıtlar
Kategoriler
Dile göre göz at
Üreticiler
Eserlerin ardındaki sesler
Tüm üreticiler
Popüler liste
Dinleyicilerin tekrar döndüğü kayıtlar
Yeni yayınlar
Yeni incelenmiş albümler
Çalma listeleri
Dinleyici koleksiyonları
Kur'an
Sureye göre okuyun ve dinleyin
Her şey
Tüm herkese açık katalog`,
  String.raw`Yalnızca vokal
Def ile vokal
Enstrümanlı
Yalnızca vokalli neşidler
Defli neşidler
Enstrümanlı neşidler
Ses ve ruh hâli`,
  String.raw`Bir hatayı bildirin
{ref} ayetindeki hatayı bildirin
Düzeltme önerin
Düzeltmemize yardımcı olun
Neyin yanlış olduğunu anlatın. Ekibimiz her bildirimi inceler ve doğrulanan hataları düzeltir.
Hakkında
Neye dikkat edilmeli?
Sorun nedir?
Hatayı açıklayın — örneğin yanlış bir kelime, eksik bir satır veya anlamı değiştiren bir çeviri.
Önerilen düzeltme
Doğru metni biliyorsanız yazın. Kaynak belirtmek (mushaf, tefsir veya kitap) doğrulamamıza yardımcı olur.
İsteğe bağlı
Yanıt için e-posta
Yalnızca sizinle iletişim kurmamızı istiyorsanız. Giriş yapan dinleyicilere otomatik bildirim gönderilir.
Giriş yaptıysanız inceleme tamamlandığında bildirim alırsınız.
Bildirimi gönder
Gönderiliyor…
Teşekkürler — bildiriminiz gönderildi
JazakAllahu khayran. Bir incelemeci kısa süre içinde kontrol edecek.
Bildiriminiz gönderilemedi
Lütfen sorunu en az 10 karakterle açıklayın.
İptal
Başka bir bildirim gönder
Bildiriminiz incelemecilerimize ulaştı
Geri bildirim ve düzeltmeler
Doğruluğu korumaya yardımcı olun
Bir ayette, çeviride, tefsir notunda veya neşid sözlerinde hata mı buldunuz? Bize bildirin — Allah'ın kelamındaki ve Elçisi ﷺ'ne övgüdeki sözlerin doğruluğu bizim için çok önemlidir.
İnceleme nasıl işler
Her bildirim editörlerimizin incelediği sıraya eklenir.
Kur'an metni ve çeviriler değiştirilmeden önce güvenilir bir mushaf ve yayımlanmış çevirilerle karşılaştırılır.
Giriş yaptıysanız bildiriminiz çözüldüğünde size haber verilir.
İpucu: Kur'an okuyucusunda ayetin yanındaki bayrak düğmesinden tek bir ayeti veya herhangi bir neşid sayfasından sözleri bildirebilirsiniz.
Genel geri bildirim
Kur'an metni (Arapça)
Çeviri
Tefsir
Sözler veya çevirileri
Başlık, sanatçı veya künyeler
Ses kalitesi veya yanlış dosya
Namaz vakitleri veya hatırlatmalar
Web sitesi sorunu
Başka bir şey`,
].join("\n").split("\n");

values.push('Namaz rehberi', 'Dua ve günlük tefekkür');

export const tr: Dictionary = firstPassDictionary(values);
