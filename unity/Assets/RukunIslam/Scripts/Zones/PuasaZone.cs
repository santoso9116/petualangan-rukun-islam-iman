using System.Collections.Generic;
using UnityEngine;

namespace RukunIslam
{
    /// <summary>
    /// Rukun 4: bertahan dari Imsak hingga Maghrib — kumpulkan amal baik,
    /// hindari hal yang membatalkan atau mengurangi pahala puasa.
    /// </summary>
    public class PuasaZone : Zone
    {
        const float Duration = 60f;
        const int Need = 6;
        const float Arena = 13f;

        static readonly string[] GoodNames = { "Tadarus", "Sedekah", "Dzikir", "Menolong", "Senyum", "Berdoa", "Berbakti" };
        static readonly string[] BadNames = { "Marah", "Ghibah", "Bohong", "Makan siang" };

        class Item { public GameObject go; public string name; public float life; }

        readonly List<Item> goods = new List<Item>();
        readonly List<Item> bads = new List<Item>();
        float t, spawnT, giT, hitCd;
        int hearts, amal;

        public override string IntroBody
        {
            get
            {
                return "Rukun Islam keempat adalah <b>berpuasa di bulan Ramadhan</b>.\n\n" +
                       "Puasa berarti menahan diri dari makan, minum, dan segala yang membatalkannya, <b>sejak terbit fajar hingga terbenam matahari</b>, disertai niat karena Allah.\n\n" +
                       "Orang yang berpuasa juga menjaga lisan dan perbuatannya: tidak marah, tidak berbohong, dan tidak menggunjing (ghibah), agar pahala puasanya sempurna.";
            }
        }

        public override string Dalil
        {
            get { return "\"Wahai orang-orang yang beriman, diwajibkan atas kamu berpuasa sebagaimana diwajibkan atas orang-orang sebelum kamu, agar kamu bertakwa.\" (QS. Al-Baqarah: 183)"; }
        }

        public override string Mission
        {
            get
            {
                return "Bertahanlah dari waktu Imsak hingga adzan Maghrib (" + (int)Duration + " detik). " +
                       "Kumpulkan minimal <b>" + Need + " cahaya amal baik</b> (hijau) dan <b>hindari godaan</b> (merah) yang mengejarmu. " +
                       "Kamu punya 3 nyawa.";
            }
        }

        public override string Objective
        {
            get
            {
                float f = Mathf.Clamp01(t / Duration);
                int bars = Mathf.RoundToInt(f * 20f);
                string bar = "<color=#FFD54A>" + new string('|', bars) + "</color><color=#556B66>" + new string('|', 20 - bars) + "</color>";
                string hs = "<color=#FF7070>" + new string('♥', Mathf.Max(0, hearts)) + "</color><color=#556B66>" + new string('♥', Mathf.Max(0, 3 - hearts)) + "</color>";
                return "Imsak " + bar + " Maghrib   (" + Mathf.CeilToInt(Duration - t) + " dtk)\n" +
                       "Amal baik: <b>" + amal + "</b> / " + Need + "      Nyawa: " + hs;
            }
        }

        public override string CompletionBody
        {
            get
            {
                return "Allahu Akbar... adzan Maghrib berkumandang! Saatnya berbuka puasa dengan yang manis, sambil berdoa.\n\n" +
                       "Kamu berhasil mengumpulkan <b>" + amal + " amal baik</b> sambil menjaga diri dari godaan.\n\n" +
                       "Puasa melatih kesabaran, kejujuran, dan rasa empati kepada mereka yang kelaparan. Jangan lupa <b>sahur</b>, karena di dalamnya ada keberkahan.";
            }
        }

        public override void BuildStatic()
        {
            var t0 = transform;
            WorldBuilder.Disc(center + Vector3.up * 0.06f, Arena + 0.6f, new Color(0.78f, 0.72f, 0.88f), t0);
            // Lentera di sekeliling arena
            for (int i = 0; i < 10; i++)
            {
                Vector3 p = Polar(i * 36f, Arena + 2.5f);
                WorldBuilder.Prim(PrimitiveType.Cylinder, p + Vector3.up * 1.4f, new Vector3(0.18f, 1.4f, 0.18f), new Color(0.3f, 0.25f, 0.2f), t0);
                WorldBuilder.Prim(PrimitiveType.Cube, p + Vector3.up * 3f, new Vector3(0.6f, 0.8f, 0.6f), new Color(1f, 0.75f, 0.35f), t0, false, true,
                                  Quaternion.Euler(0f, 45f, 0f));
            }
            // Bedug
            Vector3 bp = Local(0f, Arena + 3.5f);
            WorldBuilder.Prim(PrimitiveType.Cube, bp + Vector3.up * 0.5f, new Vector3(3f, 1f, 1.6f), new Color(0.4f, 0.25f, 0.15f), t0, true, false, Facing);
            var bedug = WorldBuilder.Prim(PrimitiveType.Cylinder, bp + Vector3.up * 1.9f, new Vector3(1.8f, 1.2f, 1.8f), new Color(0.6f, 0.35f, 0.2f), t0, false, false,
                                          Facing * Quaternion.Euler(0f, 0f, 90f));
            WorldLabel.Add(bedug, "Bedug", Color.white, 1.8f, 45f, 20);
        }

        protected override void OnBegin()
        {
            goods.Clear(); bads.Clear();
            t = 0f; spawnT = 0.5f; giT = 0f; hitCd = 1f;
            hearts = 3; amal = 0;
            for (int k = 0; k < BadNames.Length; k++)
            {
                var go = WorldBuilder.Prim(PrimitiveType.Sphere, Polar(45f + k * 90f, Arena) + Vector3.up, Vector3.one * 1.3f,
                                           new Color(0.95f, 0.25f, 0.25f), dyn, false, true);
                WorldLabel.Add(go, BadNames[k], GameManager.Bad, 1.2f, 35f, 19);
                bads.Add(new Item { go = go, name = BadNames[k] });
            }
            gm.SetSunAngle(4f, gm.SunBase * 0.5f, true);
        }

        protected override void Tick(float dt)
        {
            t += dt;
            float f = Mathf.Clamp01(t / Duration);

            // Matahari bergerak dari timur ke barat
            giT -= dt;
            gm.SetSunAngle(Mathf.Lerp(4f, 176f, f), gm.SunBase * Mathf.Lerp(0.5f, 1f, Mathf.Sin(f * Mathf.PI)), giT <= 0f);
            if (giT <= 0f) giT = 0.5f;

            Vector3 pp = PlayerPos;
            bool inArena = FlatDist(pp, center) < Arena + 3f;

            // Munculkan amal baik
            spawnT -= dt;
            if (spawnT <= 0f && goods.Count < 6)
            {
                spawnT = 1.4f;
                Vector2 rc = Random.insideUnitCircle * (Arena - 1.5f);
                Vector3 p = center + new Vector3(rc.x, 0f, rc.y);
                if (FlatDist(p, pp) > 3f)
                {
                    string n = GoodNames[Random.Range(0, GoodNames.Length)];
                    goods.Add(new Item { go = Orb(p, new Color(0.3f, 0.95f, 0.45f), n, 0.9f), name = n, life = 9f });
                }
            }

            for (int i = goods.Count - 1; i >= 0; i--)
            {
                var it = goods[i];
                it.life -= dt;
                if (it.go == null) { goods.RemoveAt(i); continue; }
                if (FlatDist(it.go.transform.position, pp) < 1.6f)
                {
                    amal++;
                    gm.Toast("+1 amal baik: " + it.name, GameManager.Good);
                    Destroy(it.go);
                    goods.RemoveAt(i);
                }
                else if (it.life <= 0f)
                {
                    Destroy(it.go);
                    goods.RemoveAt(i);
                }
            }

            // Godaan mengejar pemain
            hitCd -= dt;
            float speed = 2.4f + 1.4f * f;
            for (int i = 0; i < bads.Count; i++)
            {
                var b = bads[i];
                if (b.go == null) continue;
                Vector3 pos = b.go.transform.position;
                Vector3 target = inArena ? pp : center;
                Vector3 d = target - pos; d.y = 0f;
                Vector3 move = d.sqrMagnitude > 0.01f ? d.normalized * speed : Vector3.zero;
                // saling menjauh agar tidak menumpuk
                for (int j = 0; j < bads.Count; j++)
                {
                    if (j == i || bads[j].go == null) continue;
                    Vector3 o = pos - bads[j].go.transform.position; o.y = 0f;
                    if (o.sqrMagnitude < 4f && o.sqrMagnitude > 0.0001f) move += o.normalized * 1.5f;
                }
                pos += move * dt;
                pos.y = 1f + Mathf.Sin(Time.time * 3f + i) * 0.2f;
                b.go.transform.position = pos;

                if (inArena && hitCd <= 0f && FlatDist(pos, pp) < 1.3f)
                {
                    hearts--;
                    hitCd = 1.2f;
                    b.go.transform.position = Polar(Random.Range(0f, 360f), Arena) + Vector3.up;
                    gm.Toast("Hindari \"" + b.name + "\"! Hal itu membatalkan atau mengurangi pahala puasa.", GameManager.Bad);
                    if (hearts <= 0)
                    {
                        Fail("Nyawamu habis. Saat berpuasa, kita menahan diri dari makan dan minum, juga dari marah, ghibah, dan berbohong. Ayo coba lagi!");
                        return;
                    }
                }
            }

            if (t >= Duration)
            {
                if (amal >= Need) Finish();
                else Fail("Adzan Maghrib berkumandang, tetapi amal baik yang terkumpul baru " + amal + " dari " + Need + ". Ayo coba lagi!");
            }
        }

        void Fail(string msg)
        {
            gm.ShowMessage("Coba Lagi", msg, "Ulangi Misi Puasa", () =>
            {
                gm.state = GState.InZone;
                Restart();
            });
        }
    }
}
