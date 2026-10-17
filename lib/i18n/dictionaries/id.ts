import type { Dictionary } from "@/lib/i18n/dictionaries";
import { firstPassDictionary } from "@/lib/i18n/dictionaries/first-pass";

const values = [
  String.raw`IslamicLib — Temukan rekaman devosional
Temukan rekaman devosional Islami yang telah ditinjau, lirik, artis, rilisan, dan daftar putar. Kenali orang dan makna di balik setiap rekaman.`,
  String.raw`Masuk
Putar
Jeda
Putar {title}
Bagikan
Tutup
Kembali
Berikutnya
Sebelumnya
Lihat semua
Tampilkan semua
Memuat…
Coba lagi
Masuk
Buat akun
Gabung ke perpustakaan
oleh {name}
{count} rekaman
1 rekaman
Segera hadir
Kembali ke beranda`,
  String.raw`Bahasa
Pilih bahasa
Bahasa telah diubah`,
  String.raw`Navigasi utama
Navigasi seluler
Buka menu navigasi
Tutup menu navigasi
Dengarkan
Temukan
Jelajahi
Populer
Rilisan baru
Al-Qur'an
Cari
Stasiun
Kreator
Daftar putar
Pengingat
Ramadan
Rekaman Eid
Lainnya
Halaman publik lainnya
Sorotan
Semua rekaman
Populer saat ini
Baru ditambahkan
Baca & dengarkan
Temukan apa saja
Tenang, tidur, fokus
Suara terverifikasi
Pilihan komunitas
Salat & zikir
Tanggal Hijriah & berbuka
Masuk untuk mendengarkan, menyimpan favorit, dan membawa antrean Anda ke semua perangkat.
Perpustakaan saya
Ruang kerja admin
Pasang aplikasi
Tambahkan ke layar utama`,
  String.raw`Beranda IslamicLib
Cari perpustakaan
Aktifkan tema gelap
Aktifkan tema terang
Admin
Menu akun {name}
{count} notifikasi belum dibaca
Mendengarkan
Untuk Anda
Riwayat mendengarkan
Notifikasi
Pengingat & waktu salat
Buat
Kirim nasyid
Kiriman saya
Studio kreator
Pengaturan akun
Keluar
Sedang keluar…
Pendengar
Kreator
Moderator
Administrator
Super administrator`,
  String.raw`Masukan & koreksi
Lebih sedikit kebisingan. Lebih banyak makna.
Momen Anda berikutnya
untuk tenang dimulai di sini.
Temukan suara Anda
Suara nyata. Kata-kata bermakna. Ruang untuk melambat dan mendengarkan hal penting.
Temukan yang ingin Anda dengarkan berikutnya
Temukan
Komunitas
Informasi penting
Semua rekaman
Populer
Rilisan baru
Stasiun suasana
Daftar putar publik
Al-Qur'an
Kreator
Tujuan kami
Kirim nasyid
Pengingat
Ramadan & Eid
Dapatkan aplikasi
Perpustakaan Anda
Masuk
Hak cipta
Laporkan kekhawatiran hak
Privasi
Ketentuan
Dibuat untuk mendengarkan dengan makna.`,
  String.raw`Ruang Anda. Irama Anda.
Temukan sesuatu yang akan terus menemani Anda.
Jauhkan kebisingan. Dengarkan diri Anda.
Temukan suara
untuk momen ini.
Awal baru harian Anda dimulai di sini. Temukan rekaman devosional Islami yang bermakna, kenali suara favorit Anda, dan sediakan ruang bagi hal yang penting.
Temukan suara Anda
Mengapa kami hadir
Suara nyata. Kata-kata bermakna.
Cara mendengarkan yang benar-benar berbeda.
Ruang untuk mendengarkan dengan penuh niat
Lebih sedikit kebisingan. Lebih banyak makna.
Baik untuk jiwa Anda.
Rekaman pilihan
Buka rekaman & lirik
Awal baru harian Anda
Sedikit lebih dekat.
Sedikit lebih tenang.
Untuk apa IslamicLib hadir
Suara nyata dan kata-kata bermakna. Setiap rekaman ditinjau dengan saksama, setiap lirik dalam aksaranya sendiri, dan sudut tenang untuk Al-Qur'an serta pengingat harian Anda. Cara mendengarkan yang benar-benar berbeda.
Jelajahi perpustakaan
Pilih bab berikutnya
Ikuti rasa ingin tahu Anda.
Semua rekaman
Sedang populer
Rilisan terbaru
Daftar putar
Diputar berulang kali, tentu ada alasannya
Temuan favorit Anda berikutnya
Lihat semua rekaman
Hal baik perlu sedikit perhatian
Jeda singkat dalam mendengarkan.
Koleksi baru sedang disiapkan.
Rekaman sedang tidak tersedia. Coba lagi sebentar lagi.
Kami sedang menghubungkan perpustakaan. Rekaman yang ditinjau akan muncul di sini saat katalog siap.
Rekaman pertama kami yang telah ditinjau akan segera hadir. Kembali lagi untuk menemukan yang ingin Anda dengarkan.
Kenali perpustakaan
Baru selesai ditinjau
Rekaman yang baru ditambahkan
Suara di balik rekaman
Temui para artis
1 rekaman pilihan
{count} rekaman pilihan
Jelajahi katalog lengkap
Rekaman pilihan
Sorotan untuk didengarkan
Putar sorotan
Stasiun suasana
Putar sesuai suasana hati
Semua stasiun
Lebih banyak untuk dijelajahi
Al-Qur'an yang mulia
Baca, dengarkan, dan renungkan.
Semua 114 surah dengan terjemahan dalam sepuluh bahasa, makna kata demi kata, tafsir, dan tilawah ayat demi ayat.
Buka Al-Qur'an
Pengingat & ayat
Ayat harian, waktu salat, dan pengingat lembut.
Atur pengingat untuk zikir, membaca, atau jeda mendengarkan dengan penuh kesadaran — pengingat itu mengikuti Anda ke mana pun.
Atur pengingat
Lebih terhubung. Lebih sedikit menggulir.
Lebih dari sekadar daftar putar.
Momen untuk diri sendiri.
Temukan suara, kisah, dan kata-kata di balik setiap rekaman.
Temui para pengisi suara
Mencari sesuatu? Cari rekaman, artis, dan lirik`,
  String.raw`Ramadan Mubarak
Hari {day} · waktu sahur & berbuka, nasyid Ramadan, dan khatam Anda
Sepuluh hari terbaik dalam setahun
Hari ini adalah Hari Arafah
Hari ke-{day} Dzulhijah
Eid Mubarak!
Eid al-Adha Mubarak
Rayakan dengan daftar putar Eid`,
  String.raw`KOLEKSI ISLAMICLIB
Jelajahi suara
yang menyentuh hati.
Rekaman yang ditinjau, kredit yang cermat, dan kata-kata di balik setiap pengalaman mendengarkan. Mulailah dari yang terasa tepat hari ini.
Cari judul, artis, atau lirik
Dengarkan dengan penuh perhatian.
Setiap rekaman publik ditinjau sebelum masuk ke koleksi.
Cara kerja peninjauan kami
Jelajahi koleksi
Semua rekaman
Filter menurut jenis rekaman
Semua jenis
Nasyid
Naat
KATALOG PUBLIK
SIAP KAPAN SAJA
Tempat yang tepat untuk memulai
Rekaman berbahasa {language}
Koleksi yang terus bertambah
Naat segera hadir.
Belum ada rekaman naat yang ditinjau dalam koleksi publik.
Tidak ada rekaman yang cocok dengan filter ini.
Coba jenis rekaman, bahasa, atau filter suara lain.
Panduan naat
Instrumen tidak diperbolehkan dalam naat.
Pastikan rekaman mengikuti panduan ini; kiriman ditinjau sebelum diterbitkan.
Periksa hal ini saat peninjauan.
Rekaman ditinjau sebelum diterbitkan.
Filter menurut bahasa
Semua bahasa
Filter menurut suara
Suara
Suara apa saja
Rekaman terbit`,
  String.raw`Harakat Arab dan bentuk huruf yang umum dinormalisasi. Jika hasil persis tidak ditemukan, ejaan yang mirip dicari pada 300 rekaman publik terbaru.
Cari lirik yang disetujui
Kata atau frasa dalam lirik
Artis apa saja
Album apa saja
Semua bahasa
Suara apa saja
Jenis rekaman
Semua jenis
Nasyid
Naat
Suasana apa saja
{count} aktif
Hapus filter {name}
Cari daftar putar untuk “{query}”
Hasil pencarian
Koleksi sedang tidak tersedia.
Coba cari lagi sebentar lagi.
Beberapa filter pencarian tidak valid.
Perbarui filter lalu coba lagi.
Temukan yang ingin Anda dengarkan berikutnya
TEMUKAN
REKAMAN PUBLIK
Temukan yang Anda cari
Cari di
koleksi.
Cari rekaman yang ditinjau menurut judul, artis, album, lirik yang disetujui, bahasa, atau tanggal rilis.
Cari judul, artis, album, atau transliterasi
Cari judul, artis, album, atau transliterasi
Cari
Filter & urutan
Lirik, artis, album, jenis, bahasa, suara, suasana, tanggal rilis
Lirik
Artis
Album
Bahasa
Suara
Suasana atau peristiwa
Dirilis mulai
Dirilis hingga
Urutkan menurut
Terbaru dahulu
Judul A–Z
Atur ulang filter
Terapkan filter
{count} rekaman
1 rekaman
Hasil untuk “{query}” dalam katalog publik yang disetujui
Katalog publik yang disetujui
Tidak ada rekaman terbit yang cocok dengan filter tersebut.
Coba frasa yang lebih pendek, periksa ejaan, atau hapus filter.`,
  String.raw`Stasiun {title}
{count} rekaman diacak · putar otomatis akan berlanjut
Stasiun ini masih sepi
Belum ada rekaman yang ditambahkan.
Stasiun ini tidak dapat dimuat.
Halaman ini melewati rekaman terakhir.
Kembali ke halaman pertama untuk terus mendengarkan.
Halaman pertama
Stasiun ini sedang beristirahat sejenak.
Menyiapkan stasiun
Rekaman yang ditinjau dan ditandai oleh tim kami
TEMUKAN
STASIUN SUASANA
Putar sesuai suasana hati
Stasiun untuk
setiap momen.
Pilih suasana dan rekaman yang ditinjau akan terus diputar secara acak dengan cermat. Saat stasiun habis, rekaman dilanjutkan dengan nasyid serupa.
Stasiun
Koleksi
Putar
Putar stasiun
Putar semua
Musim & perayaan
Koleksi Ramadan dan Eid, dirangkum dari rekaman yang ditandai para peninjau.
Mode Ramadan
Semua stasiun
Stasiun suasana
Koleksi musiman
Setelah diacak, putar otomatis berlanjut dengan nasyid serupa
Di stasiun ini
Dalam koleksi ini
{count} rekaman yang ditinjau
Stasiun ini masih sepi.
Rekaman akan muncul saat peninjau menandainya. Sementara itu, jelajahi seluruh koleksi.
Jelajahi nasyid
Tenang
Suara lembut untuk hati yang lebih tenang.
Tidur
Nasyid lembut dan lambat untuk mengakhiri hari.
Fokus
Rekaman yang stabil untuk belajar, bekerja, dan merenung.
Anak-anak
Nasyid ceria dan sederhana untuk pendengar muda.
Ramadan
Nasyid untuk bulan yang penuh berkah — sahur, berbuka, dan sepuluh malam terakhir.
Eid
Nasyid penuh sukacita untuk Eid al-Fitr dan Eid al-Adha.`,
  String.raw`Unduhan ini sedang tidak tersedia. Coba lagi sebentar lagi.
Menyiapkan unduhan…
Unduh
Unduh berkas audio
Unduhan dimulai
Pengunggah mengizinkan unduhan untuk didengarkan secara pribadi.
oleh
Dari
Terjemahan
Temukan yang ingin Anda dengarkan berikutnya
REKAMAN
DISETUJUI UNTUK DIDENGARKAN
Nasyid berbahasa {language}
Naat berbahasa {language}
Durasi
Dirilis
Bahasa
Lirik
Tersinkron
Termasuk
Kredit
Laporkan kekhawatiran hak terkait rekaman ini
Kata-kata
Baris mengikuti rekaman saat diputar. Pilih baris untuk langsung menuju ke bagian itu.
Kata-kata rekaman ini, beserta terjemahan jika tersedia.
Dukung {name}
Bagikan baris ini`,
  String.raw`Pemutar audio
Buka yang sedang diputar: {title} oleh {artist}
Berikutnya, {count} dalam antrean
Tutup pemutar dan kosongkan antrean
Panel pemutar
Tampilan sedang diputar
Lirik, antrean, dan detail
Panel pemutar
Tutup panel
Berikutnya
{count} rekaman · tersisa {time}
Tidak ada yang mengantre setelah rekaman ini
Acak aktif — rekaman berikutnya dipilih secara acak dari daftar ini.
Tambahkan rekaman melalui Putar berikutnya atau Tambahkan ke antrean dari menu trek mana saja.
Telah diputar sebelumnya
Acak
Kosongkan
Menghubungkan…
Memuat buffer…
Memutar
Sedang diputar
Dijeda
Buka yang sedang diputar
Tutup yang sedang diputar
Lirik
Berikutnya
Tentang
Trek berikutnya
Trek sebelumnya
Tutup pemutar
Putar otomatis
Saat antrean selesai, nasyid serupa akan terus diputar.
Pemutaran berhenti saat antrean selesai.
Mulai stasiun
Cari sesuatu untuk ditambahkan
Cast
Sedang melakukan cast`,
  String.raw`Rekaman lengkap dengan lirik tersinkron
Antrean dan posisi Anda tersedia di semua perangkat
Suka, daftar putar, dan riwayat mendengarkan
Masuk untuk mendengarkan
Untuk mendengarkan {title}, Anda memerlukan akun IslamicLib gratis.
Untuk mendengarkan, Anda memerlukan akun IslamicLib gratis.`,
  String.raw`Halaman {page} dari {pages}
Sebelumnya
Berikutnya
Halaman sebelumnya
Halaman berikutnya
Halaman {page}`,
  String.raw`Beranda mendengarkan Anda
Studio kreator
Ruang kecil untuk hal yang penting
RUANG ANDA
JADIKAN MILIK ANDA
STUDIO ANDA
Ringkasan
Nasyid yang disukai
Daftar putar Anda
Album tersimpan
Mengikuti
Untuk Anda
Riwayat mendengarkan
Notifikasi
Pengingat
Kirim nasyid
Kiriman saya
Pengaturan akun
Rilisan Anda
Wawasan mendengarkan
Profil kreator
Kiriman baru
Status peninjauan
Kembali ke penemuan`,
  String.raw`Baca · Dengarkan · Renungkan
Al-Qur'an yang mulia
Al-Qur'an.
Setiap surah dalam bahasa Arab asli, dengan transliterasi, terjemahan dalam {count} bahasa, makna kata demi kata, tafsir, tilawah ayat demi ayat, dan mode hafalan.
Mulai dengan Al-Fatihah
Pengingat harian
Surah
Ayat
Terjemahan
Tilawah
Semua surah
Surah {number}
Makkiyah
Madaniyah
{count} ayat
Dengarkan surah
Jeda tilawah
Lanjutkan tilawah
Terjemahan
Transliterasi
Kata demi kata
Ikuti tilawah
Hafalkan
Buka ayat
Buka
Tafsir
Surah sebelumnya
Surah berikutnya
Tilawah · Mishary Alafasy
Baca dalam konteks`,
  String.raw`Perencana khatam
Selesaikan seluruh Al-Qur'an dengan kecepatan Anda.
Pilih jumlah hari. Setiap hari mendapat porsi mushaf yang sama, dimulai dari batas halaman.
hari
hari · satu juz per hari
Sekitar {pages} halaman per hari
Mulai rencana saya
Khatam · rencana {days} hari
Khatam selesai.
Hari {day} dari {days}
Sesuai rencana
Tertinggal {count} hari
Lebih cepat {count} hari
Porsi hari ini
Mengejar ketertinggalan
Baca lebih dahulu
Halaman {from}–{to}
Baca sekarang
Tandai sudah dibaca
Semua porsi
Atur ulang rencana
Anda telah membaca seluruh Al-Qur'an.
Alhamdulillah. Mulai rencana baru kapan pun Anda siap.
Rencana baru`,
  String.raw`Hafalkan
Dengarkan setiap ayat beberapa kali, lalu seluruh bagian. Sembunyikan teks untuk menguji diri.
Ayat
sampai
Ulangi setiap ayat
Ulangi bagian
Sembunyikan Arab sampai saya mengetuk
Mulai menghafal
Hentikan sesi`,
  String.raw`Pilih kota
Perhitungan & peringatan
Lihat waktu salat hari ini
Waktu dihitung di perangkat ini berdasarkan lokasi Anda — lokasi tidak pernah meninggalkan browser.
Temukan kiblat
Pilih lokasi untuk melihat arah Ka'bah. Di ponsel, kompas berputar bersama Anda.
Gunakan kompas ponsel
Hentikan kompas
Anda menghadap kiblat.
Arah Ka'bah, searah jarum jam dari utara sejati.
{km} km ke Makkah
Pengingat · Ayat · Salat
Pengingat kecil,
cahaya yang bertahan.
Satu ayat dan doa dari Al-Qur'an setiap hari, waktu salat sesuai lokasi, penghitung zikir yang tenang, dan pengingat lembut untuk kembali pada hal penting.
Hari ini
Berubah setiap tengah malam, di mana pun Anda berada.
Pengingat Anda
Berbunyi saat IslamicLib terbuka, di latar belakang setelah diaktifkan, dan di mana saja setelah ditambahkan ke kalender.
Waktu salat
Dihitung di perangkat Anda.
Kiblat
Langsung di ponsel dengan kompas.
Penghitung zikir
Ketuk lingkaran untuk menghitung. Hitungan tetap di perangkat ini.
Baca Al-Qur'an
Ramadan & Eid
Pengingat latar belakang
Gunakan lokasi saya
atau pilih kota
Ubah
Salat berikutnya`,
  String.raw`Waktu sahur dan berbuka
Pilih lokasi Anda untuk melihat waktu sahur berakhir dan berbuka dimulai dengan hitung mundur langsung. Data tetap di perangkat ini.
Terkait
Waktu salat & pengingat
Perencana khatam
Hari ini
Mode Ramadan
Kalender Hijriah
Bulan penuh rahmat
Ramadan
& Eid.
Tanggal Hijriah hari ini, sahur dan berbuka dengan hitung mundur langsung, tanggal penting tahun ini, dan nasyid musiman — semuanya dihitung di perangkat Anda.
Tahun mendatang
Puasa hari ini
Waktu puasa hari ini
Sahur berakhir
Berbuka
Menuju berbuka
Sahur berakhir dalam
Nasyid Ramadan
Daftar putar Eid`,
  String.raw`Ruang Anda
Pribadi untuk Anda`,
  String.raw`Beranda mendengarkan Anda
Senang Anda kembali.
Senang Anda kembali.
Masuk untuk kembali ke perpustakaan dan artis yang Anda ikuti.
Administrator?
Masuk ke administrasi
Masuk
SELAMAT DATANG KEMBALI
Alamat email
Kata sandi
Lupa kata sandi?
Baru di perpustakaan?
Buat akun`,
  String.raw`SEDIKIT MEMUTAR / 404
Sedikit tersesat?
Temukan jalan pulang.
Halaman ini mungkin telah dipindahkan, atau rekaman sudah tidak tersedia. Masih banyak yang bisa ditemukan.
Jelajahi nasyid
Cari perpustakaan
Mari tarik napas
Jeda sejenak.
Ini bukan akhir cerita.
Bagian perpustakaan ini gagal dimuat. Periksa koneksi Anda dan coba lagi. Akun dan item tersimpan tidak berubah karena layar ini.
Kembali ke penemuan`,
  String.raw`Terverifikasi
Peringkat {rank}
Suara lainnya
Jelajahi
Lompat ke sudut perpustakaan
Sedang populer
Baru di perpustakaan
Yang sedang didengarkan orang
Rekaman terbaru yang ditinjau
Tangga lagu lengkap
Lihat semua
Rekaman populer
Rekaman baru
Kategori
Jelajahi menurut bahasa
Kreator
Suara di balik karya
Semua kreator
Tangga populer
Rekaman yang sering didengarkan kembali
Rilisan baru
Album yang baru ditinjau
Daftar putar
Koleksi buatan pendengar
Al-Qur'an
Baca dan dengarkan berdasarkan surah
Semua
Seluruh katalog publik`,
  String.raw`Vokal saja
Vokal dengan daf
Dengan instrumen
Nasyid vokal saja
Nasyid dengan daf
Nasyid dengan instrumen
Suara dan suasana`,
  String.raw`Laporkan kesalahan
Laporkan kesalahan pada ayat {ref}
Sarankan koreksi
Bantu kami memperbaikinya
Beri tahu kami apa yang salah. Tim kami meninjau setiap laporan dan mengoreksi kesalahan yang telah diverifikasi.
Tentang
Apa yang perlu diperhatikan?
Apa yang salah?
Jelaskan kesalahannya — misalnya kata yang keliru, baris yang hilang, atau terjemahan yang mengubah makna.
Koreksi yang disarankan
Tuliskan teks yang benar jika Anda mengetahuinya. Menyebutkan sumber (mushaf, tafsir, atau buku) membantu kami memverifikasinya.
Opsional
Email untuk balasan
Hanya jika Anda ingin kami menindaklanjuti. Pendengar yang masuk akan diberi tahu secara otomatis.
Jika Anda masuk, Anda akan menerima notifikasi saat laporan ditangani.
Kirim laporan
Mengirim…
Terima kasih — laporan Anda telah dikirim
JazakAllahu khayran. Peninjau akan segera memeriksanya.
Laporan tidak dapat dikirim
Jelaskan masalah setidaknya dalam 10 karakter.
Batal
Kirim laporan lain
Laporan Anda telah diterima peninjau
Masukan & koreksi
Bantu menjaga keakuratan
Menemukan kesalahan dalam ayat, terjemahan, catatan tafsir, atau lirik nasyid? Beri tahu kami — ketepatan kata-kata Allah dan pujian kepada Rasul-Nya ﷺ adalah yang terpenting bagi kami.
Cara kerja peninjauan
Setiap laporan masuk ke antrean peninjauan yang diperiksa editor kami.
Teks Al-Qur'an dan terjemahan diperiksa terhadap mushaf dan terjemahan terbitan tepercaya sebelum perubahan dilakukan.
Jika masuk, Anda akan diberi tahu saat laporan ditangani.
Tip: Anda juga dapat melaporkan satu ayat melalui tombol bendera di pembaca Al-Qur'an, atau lirik dari halaman nasyid mana pun.
Masukan umum
Teks Al-Qur'an (Arab)
Terjemahan
Tafsir
Lirik atau terjemahannya
Judul, artis, atau kredit
Kualitas audio atau berkas yang salah
Waktu salat atau pengingat
Masalah situs web
Lainnya`,
].join("\n").split("\n");

values.push('Panduan salat', 'Doa & refleksi harian');

export const id: Dictionary = firstPassDictionary(values);
