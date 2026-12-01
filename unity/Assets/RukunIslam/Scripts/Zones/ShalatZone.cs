using System.Collections.Generic;
using UnityEngine;

namespace RukunIslam
{
    /// <summary>Rukun 2: kunjungi lima waktu shalat sesuai urutan; matahari ikut bergerak.</summary>
    public class ShalatZone : Zone
    {
        static readonly string[] Names = { "Subuh", "Dzuhur", "Ashar", "Maghrib", "Isya" };
        static readonly int[] Rakaat = { 2, 4, 4, 3, 4 };
        static readonly string[] Waktu =
        {
            "sejak terbit fajar hingga terbit matahari",
            "sejak matahari tergelincir dari tengah langit",
            "saat bayangan benda sama panjang dengan bendanya",
            "sejak matahari terbenam",
            "sejak hilangnya mega merah di langit",
        };
        static readonly float[] SunDeg = { 6f, 97f, 140f, 178f, 205f };
        static readonly float[] SunMul = { 0.55f, 1.1f, 0.9f, 0.45f, 0.08f };

        readonly List<GameObject> orbs = new List<GameObject>();
        readonly List<int> orbIdx = new List<int>();
        Vector3[] pedestal;
        int next, total;
        float wrongCd;

        public override string IntroBody
        {
            get
            {
                return "Rukun Islam kedua adalah <b>mendirikan shalat</b>. Shalat adalah tiang agama dan amal yang pertama kali dihisab pada hari kiamat.\n\n" +
                       "Allah mewajibkan <b>shalat lima waktu</b> sehari semalam: Subuh, Dzuhur, Ashar, Maghrib, dan Isya — totalnya <b>17 rakaat</b>.\n\n" +
                       "Sebelum shalat, kita bersuci dengan berwudhu.";
            }
        }

        public override string Dalil
        {
            get { return "\"Dan dirikanlah shalat, tunaikanlah zakat, dan rukuklah beserta orang-orang yang rukuk.\" (QS. Al-Baqarah: 43)"; }
        }

        public override string Mission
        {
            get { return "Lima cahaya biru di depan masjid mewakili lima waktu shalat. Kunjungi semuanya <b>sesuai urutan waktunya</b> dalam sehari. Perhatikan matahari ikut bergerak!"; }
        }

        public override string Objective
        {
            get
            {
                var s = "Kunjungi waktu shalat sesuai urutan:\n";
                for (int i = 0; i < 5; i++)
                {
                    string col = i < next ? "#FFD54A" : i == next ? "#FFFFFF" : "#7F9A92";
                    s += "<color=" + col + ">" + (i == next ? "<b>[" + Names[i] + "]</b>" : Names[i]) + "</color>  ";
                }
                return s + "\nTotal rakaat: <b>" + total + "</b> / 17";
            }
        }

        public override string CompletionBody
        {
            get
            {
                return "Lima waktu telah kamu lalui:\n" +
                       "• Subuh — 2 rakaat\n• Dzuhur — 4 rakaat\n• Ashar — 4 rakaat\n• Maghrib — 3 rakaat\n• Isya — 4 rakaat\n\n" +
                       "Jumlahnya <b>17 rakaat</b> sehari semalam. Jagalah shalat tepat waktu, karena shalat mencegah dari perbuatan keji dan mungkar (QS. Al-'Ankabut: 45).";
            }
        }

        public override void BuildStatic()
        {
            var t = transform;
            // Masjid
            WorldBuilder.Prim(PrimitiveType.Cube, Local(0f, 9f, 2.25f), new Vector3(9f, 4.5f, 9f), WorldBuilder.Marble, t, true, false, Facing);
            WorldBuilder.Prim(PrimitiveType.Sphere, Local(0f, 9f, 4.6f), Vector3.one * 6.5f, new Color(0.2f, 0.55f, 0.85f), t, false);
            WorldBuilder.Prim(PrimitiveType.Sphere, Local(0f, 9f, 8.1f), Vector3.one * 0.6f, WorldBuilder.Gold, t, false, true);
            WorldBuilder.Prim(PrimitiveType.Cube, Local(0f, 4.42f, 1.4f), new Vector3(2.2f, 2.8f, 0.1f), new Color(0.35f, 0.25f, 0.15f), t, false, false, Facing);
            var minaret = WorldBuilder.Prim(PrimitiveType.Cylinder, Local(6.2f, 13f, 5f), new Vector3(1.3f, 5f, 1.3f), WorldBuilder.Marble, t);
            WorldBuilder.Prim(PrimitiveType.Sphere, Local(6.2f, 13f, 10.4f), Vector3.one * 1.4f, new Color(0.2f, 0.55f, 0.85f), t, false);
            WorldLabel.Add(minaret, "Masjid", Color.white, 7f, 60f, 22);

            pedestal = new Vector3[5];
            for (int i = 0; i < 5; i++)
            {
                float x = -10f + i * 5f;
                pedestal[i] = Local(x, -3f - Mathf.Abs(x) * 0.25f);
                WorldBuilder.Prim(PrimitiveType.Cylinder, pedestal[i] + Vector3.up * 0.3f, new Vector3(1.4f, 0.3f, 1.4f), WorldBuilder.Marble, t, false);
            }
        }

        protected override void OnBegin()
        {
            next = 0; total = 0; wrongCd = 0f;
            orbs.Clear(); orbIdx.Clear();
            int[] order = { 0, 1, 2, 3, 4 };
            Shuffle(order);
            for (int k = 0; k < 5; k++)
            {
                orbs.Add(Orb(pedestal[k] + Vector3.up * 0.4f, color, Names[order[k]]));
                orbIdx.Add(order[k]);
            }
        }

        protected override void Tick(float dt)
        {
            wrongCd -= dt;
            for (int k = 0; k < orbs.Count; k++)
            {
                var o = orbs[k];
                if (o == null) continue;
                if (FlatDist(o.transform.position, PlayerPos) > 1.7f) continue;
                int w = orbIdx[k];
                if (w == next)
                {
                    total += Rakaat[w];
                    gm.SetSunAngle(SunDeg[w], gm.SunBase * SunMul[w], true);
                    gm.Toast(Names[w] + " — " + Rakaat[w] + " rakaat. Waktunya " + Waktu[w] + ".", GameManager.Good);
                    Destroy(o);
                    orbs[k] = null;
                    next++;
                    if (next >= 5) { Finish(); return; }
                }
                else if (wrongCd <= 0f)
                {
                    wrongCd = 2f;
                    gm.Toast("Belum waktunya shalat " + Names[w] + ". Sekarang giliran shalat " + Names[next] + ".", GameManager.Warn);
                }
            }
        }
    }
}
