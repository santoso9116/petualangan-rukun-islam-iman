using System.Collections.Generic;
using UnityEngine;

namespace RukunIslam
{
    /// <summary>Bank soal kuis per rukun. Setiap kuis mengambil 3 soal acak dari 4.</summary>
    public static class QuizBank
    {
        public class Q
        {
            public string q; public string[] o; public int a; public string e;
            public Q(string q, int a, string e, params string[] o) { this.q = q; this.a = a; this.e = e; this.o = o; }
        }

        public const int PerQuiz = 3;

        static readonly Q[][] Bank =
        {
            // 0 — Syahadat
            new[]
            {
                new Q("Apakah rukun Islam yang pertama?", 1,
                      "Syahadat adalah rukun Islam pertama dan pintu masuk ke dalam Islam.",
                      "Mendirikan shalat", "Mengucapkan dua kalimat syahadat", "Berpuasa Ramadhan", "Menunaikan zakat"),
                new Q("Apa arti \"Laa ilaaha illallah\"?", 1,
                      "Kalimat tauhid ini menegaskan bahwa hanya Allah yang berhak disembah.",
                      "Allah Maha Besar", "Tiada Tuhan yang berhak disembah selain Allah", "Segala puji bagi Allah", "Maha Suci Allah"),
                new Q("\"Wa asyhadu anna Muhammadan rasuulullah\" artinya...", 0,
                      "Kalimat kedua syahadat adalah kesaksian bahwa Nabi Muhammad saw. adalah utusan Allah.",
                      "Dan aku bersaksi bahwa Muhammad adalah utusan Allah", "Muhammad adalah nabi pertama", "Aku mencintai Nabi Muhammad", "Muhammad lahir di Makkah"),
                new Q("Selain diucapkan dengan lisan, syahadat juga harus...", 1,
                      "Iman mencakup ucapan lisan, keyakinan hati, dan amal perbuatan.",
                      "Ditulis di dinding rumah", "Diyakini dalam hati dan dibuktikan dengan amal", "Diucapkan setahun sekali", "Dirahasiakan dari orang lain"),
            },
            // 1 — Shalat
            new[]
            {
                new Q("Berapa kali shalat wajib dalam sehari semalam?", 1,
                      "Shalat wajib ada lima waktu: Subuh, Dzuhur, Ashar, Maghrib, dan Isya.",
                      "3 kali", "5 kali", "7 kali", "2 kali"),
                new Q("Berapa rakaat shalat Maghrib?", 1,
                      "Maghrib adalah satu-satunya shalat wajib yang berjumlah 3 rakaat.",
                      "2 rakaat", "3 rakaat", "4 rakaat", "5 rakaat"),
                new Q("Berapa total rakaat shalat wajib dalam sehari semalam?", 1,
                      "2 (Subuh) + 4 (Dzuhur) + 4 (Ashar) + 3 (Maghrib) + 4 (Isya) = 17 rakaat.",
                      "15 rakaat", "17 rakaat", "20 rakaat", "11 rakaat"),
                new Q("Sebelum shalat, kita bersuci terlebih dahulu dengan...", 0,
                      "Wudhu adalah cara bersuci dari hadas kecil sebelum shalat.",
                      "Berwudhu", "Makan sahur", "Bertawaf", "Membayar zakat"),
            },
            // 2 — Zakat
            new[]
            {
                new Q("Ada berapa golongan yang berhak menerima zakat (asnaf)?", 1,
                      "QS. At-Taubah: 60 — fakir, miskin, amil, mualaf, riqab, gharim, fisabilillah, dan ibnu sabil.",
                      "5 golongan", "8 golongan", "10 golongan", "3 golongan"),
                new Q("Zakat fitrah ditunaikan paling lambat...", 0,
                      "Zakat fitrah dibayarkan di bulan Ramadhan, paling lambat sebelum shalat Idul Fitri.",
                      "Sebelum shalat Idul Fitri", "Setelah Idul Adha", "Pada bulan Rajab", "Kapan saja dalam setahun"),
                new Q("Besar zakat fitrah per orang (beras) di Indonesia sekitar...", 1,
                      "Zakat fitrah adalah 1 sha' makanan pokok, setara sekitar 2,5 kg atau 3,5 liter beras.",
                      "1 kg", "2,5 kg (± 3,5 liter)", "10 kg", "Seikhlasnya saja"),
                new Q("Kadar zakat mal untuk tabungan/emas yang sudah mencapai nisab dan haul adalah...", 0,
                      "Zakat mal (emas, perak, uang, perdagangan) sebesar 2,5%.",
                      "2,5%", "10%", "25%", "50%"),
            },
            // 3 — Puasa
            new[]
            {
                new Q("Puasa wajib dilaksanakan pada bulan...", 1,
                      "Puasa wajib adalah puasa di bulan Ramadhan (QS. Al-Baqarah: 185).",
                      "Syawal", "Ramadhan", "Muharram", "Dzulhijjah"),
                new Q("Puasa dimulai sejak ... hingga ...", 1,
                      "Puasa dimulai saat terbit fajar (waktu Subuh) hingga terbenam matahari (waktu Maghrib).",
                      "Terbit matahari hingga tengah hari", "Terbit fajar hingga terbenam matahari", "Tengah malam hingga Subuh", "Ashar hingga Isya"),
                new Q("Makan sebelum terbit fajar untuk persiapan puasa disebut...", 1,
                      "Sahur sangat dianjurkan, karena di dalamnya terdapat keberkahan (HR. Bukhari dan Muslim).",
                      "Berbuka", "Sahur", "Takjil", "Tarawih"),
                new Q("Menurut QS. Al-Baqarah: 183, tujuan puasa adalah agar kita...", 1,
                      "Puasa diwajibkan agar kita menjadi orang yang bertakwa.",
                      "Menjadi kurus", "Bertakwa", "Menjadi kaya", "Terkenal"),
            },
            // 4 — Haji
            new[]
            {
                new Q("Ibadah haji wajib bagi muslim yang...", 1,
                      "Haji wajib sekali seumur hidup bagi yang mampu (QS. Ali 'Imran: 97).",
                      "Tinggal di negeri Arab", "Mampu (istitha'ah)", "Berumur 60 tahun", "Hafal Al-Qur'an"),
                new Q("Tawaf adalah mengelilingi Ka'bah sebanyak...", 2,
                      "Tawaf dilakukan 7 putaran berlawanan arah jarum jam, dimulai dari sudut Hajar Aswad.",
                      "3 kali", "5 kali", "7 kali", "9 kali"),
                new Q("Sa'i dilakukan dengan berjalan di antara bukit...", 0,
                      "Sa'i dilakukan 7 kali antara Bukit Shafa dan Marwah, mengenang perjuangan Siti Hajar.",
                      "Shafa dan Marwah", "Uhud dan Tsur", "Arafah dan Mina", "Nur dan Rahmah"),
                new Q("Wukuf di Padang Arafah, puncak ibadah haji, dilaksanakan pada tanggal...", 1,
                      "Wukuf dilaksanakan pada 9 Dzulhijjah. Nabi saw. bersabda, \"Haji itu adalah Arafah.\"",
                      "1 Syawal", "9 Dzulhijjah", "10 Muharram", "27 Rajab"),
            },
        };

        public static List<Q> For(int zone)
        {
            var src = new List<Q>(Bank[Mathf.Clamp(zone, 0, Bank.Length - 1)]);
            for (int i = src.Count - 1; i > 0; i--)
            {
                int j = Random.Range(0, i + 1);
                var t = src[i]; src[i] = src[j]; src[j] = t;
            }
            if (src.Count > PerQuiz) src.RemoveRange(PerQuiz, src.Count - PerQuiz);
            return src;
        }
    }
}
