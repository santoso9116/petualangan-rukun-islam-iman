using System.Collections.Generic;
using UnityEngine;

namespace RukunIslam
{
    /// <summary>Rukun 1: rangkai potongan dua kalimat syahadat sesuai urutan.</summary>
    public class SyahadatZone : Zone
    {
        static readonly string[] Parts = { "Asyhadu", "an laa ilaaha", "illallah", "wa asyhadu", "anna Muhammadan", "rasuulullah" };

        readonly List<GameObject> orbs = new List<GameObject>();
        readonly List<int> orbPart = new List<int>();
        int next;
        float wrongCd;

        public override string IntroBody
        {
            get
            {
                return "Rukun Islam yang pertama adalah mengucapkan <b>dua kalimat syahadat</b>:\n\n" +
                       "<b>Asyhadu an laa ilaaha illallah, wa asyhadu anna Muhammadan rasuulullah.</b>\n\n" +
                       "Artinya: \"Aku bersaksi bahwa tiada Tuhan yang berhak disembah selain Allah, dan aku bersaksi bahwa Muhammad adalah utusan Allah.\"\n\n" +
                       "Syahadat adalah pintu masuk Islam. Ia diucapkan dengan lisan, diyakini dalam hati, dan dibuktikan dengan amal perbuatan.";
            }
        }

        public override string Dalil
        {
            get { return "\"Maka ketahuilah bahwa tidak ada Tuhan (yang patut disembah) selain Allah.\" (QS. Muhammad: 19)"; }
        }

        public override string Mission
        {
            get { return "Enam cahaya emas berisi potongan kalimat syahadat tersebar di taman ini. Sentuh cahaya-cahaya itu <b>sesuai urutan kalimat</b> untuk merangkainya kembali."; }
        }

        public override string Objective
        {
            get
            {
                var s = "Rangkai kalimat syahadat sesuai urutan:\n";
                for (int i = 0; i < Parts.Length; i++)
                {
                    string col = i < next ? "#FFD54A" : i == next ? "#FFFFFF" : "#7F9A92";
                    s += "<color=" + col + ">" + (i == next ? "<b>[" + Parts[i] + "]</b>" : Parts[i]) + "</color> ";
                }
                return s + "\n<size=16>(" + next + "/" + Parts.Length + " terkumpul)</size>";
            }
        }

        public override string CompletionBody
        {
            get
            {
                return "Kamu berhasil merangkai:\n<b>Asyhadu an laa ilaaha illallah, wa asyhadu anna Muhammadan rasuulullah.</b>\n\n" +
                       "Kalimat pertama adalah kesaksian <b>tauhid</b>: hanya Allah yang berhak disembah.\n" +
                       "Kalimat kedua adalah kesaksian <b>kerasulan</b>: Nabi Muhammad saw. adalah utusan Allah yang wajib kita ikuti.\n\n" +
                       "Sekarang, uji pemahamanmu lewat kuis singkat!";
            }
        }

        public override void BuildStatic()
        {
            var t = transform;
            WorldBuilder.Prim(PrimitiveType.Cube, Local(0f, 7f, 0.4f), new Vector3(8f, 0.8f, 2.6f), WorldBuilder.Marble, t, true, false, Facing);
            var tab = WorldBuilder.Prim(PrimitiveType.Cube, Local(0f, 7f, 2.6f), new Vector3(6.4f, 3.6f, 0.6f), Color.white, t, true, false, Facing);
            WorldBuilder.Prim(PrimitiveType.Cube, Local(0f, 7f, 4.55f), new Vector3(6.8f, 0.3f, 0.8f), color, t, true, false, Facing);
            WorldLabel.Add(tab, "Dua Kalimat Syahadat", WorldBuilder.Gold, 2.6f, 50f, 22);
            // pohon kurma kecil
            for (int i = 0; i < 6; i++)
            {
                Vector3 p = Polar(i * 60f + 30f, radius - 2.5f);
                WorldBuilder.Prim(PrimitiveType.Cylinder, p + Vector3.up * 2f, new Vector3(0.35f, 2f, 0.35f), new Color(0.55f, 0.4f, 0.25f), t);
                WorldBuilder.Prim(PrimitiveType.Sphere, p + Vector3.up * 4.3f, new Vector3(2.6f, 1f, 2.6f), new Color(0.25f, 0.55f, 0.25f), t, false);
            }
        }

        protected override void OnBegin()
        {
            next = 0; wrongCd = 0f;
            orbs.Clear(); orbPart.Clear();
            int[] order = { 0, 1, 2, 3, 4, 5 };
            Shuffle(order);
            for (int k = 0; k < Parts.Length; k++)
            {
                Vector3 p = Polar(30f + k * 60f + Random.Range(-10f, 10f), Random.Range(8.5f, 13f));
                orbs.Add(Orb(p, WorldBuilder.Gold, Parts[order[k]]));
                orbPart.Add(order[k]);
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
                if (orbPart[k] == next)
                {
                    gm.Toast("Benar: \"" + Parts[next] + "\"", GameManager.Good);
                    Destroy(o);
                    orbs[k] = null;
                    next++;
                    if (next >= Parts.Length) { Finish(); return; }
                }
                else if (wrongCd <= 0f)
                {
                    wrongCd = 2f;
                    gm.Toast("Belum urutannya. Carilah potongan \"" + Parts[next] + "\" terlebih dahulu.", GameManager.Warn);
                }
            }
        }
    }
}
