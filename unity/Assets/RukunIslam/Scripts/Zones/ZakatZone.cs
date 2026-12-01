using System.Collections.Generic;
using UnityEngine;

namespace RukunIslam
{
    /// <summary>Rukun 3: antar karung beras zakat fitrah dari lumbung ke rumah para mustahik.</summary>
    public class ZakatZone : Zone
    {
        static readonly string[] HouseNames = { "Keluarga Fakir", "Keluarga Miskin", "Gharim\n<size=15>(terlilit utang)</size>" };
        static readonly string[] HouseShort = { "keluarga fakir", "keluarga miskin", "seorang gharim" };

        Vector3[] housePos, doorPos;
        bool[] served;
        GameObject[] beacons;
        readonly List<GameObject> sacks = new List<GameObject>();
        GameObject carried;
        int delivered;

        public override string IntroBody
        {
            get
            {
                return "Rukun Islam ketiga adalah <b>menunaikan zakat</b>, yaitu mengeluarkan sebagian harta untuk diberikan kepada yang berhak.\n\n" +
                       "<b>Zakat fitrah</b> wajib bagi setiap muslim di bulan Ramadhan, ditunaikan paling lambat sebelum shalat Idul Fitri. Besarnya 1 sha' makanan pokok, di Indonesia sekitar <b>2,5 kg beras (± 3,5 liter)</b> per orang.\n\n" +
                       "Ada <b>8 golongan</b> yang berhak menerima zakat (asnaf): fakir, miskin, amil, mualaf, riqab, gharim, fisabilillah, dan ibnu sabil (QS. At-Taubah: 60).";
            }
        }

        public override string Dalil
        {
            get { return "\"Ambillah zakat dari sebagian harta mereka, dengan zakat itu kamu membersihkan dan menyucikan mereka.\" (QS. At-Taubah: 103)"; }
        }

        public override string Mission
        {
            get { return "Ambil karung beras zakat di <b>Lumbung Zakat</b>, lalu antarkan satu per satu ke tiga rumah yang ditandai cahaya emas."; }
        }

        public override string Objective
        {
            get
            {
                string s = carried == null
                    ? "Ambil karung beras di <b>Lumbung Zakat</b>."
                    : "Antarkan karung ke rumah yang <b>bercahaya emas</b>.";
                return s + "\nZakat tersalurkan: <b>" + delivered + "</b> / 3";
            }
        }

        public override string CompletionBody
        {
            get
            {
                return "Alhamdulillah, zakat telah sampai kepada yang berhak!\n\n" +
                       "Zakat <b>membersihkan harta</b> dan <b>menyucikan jiwa</b> dari sifat kikir, sekaligus menumbuhkan kasih sayang antara yang mampu dan yang membutuhkan.\n\n" +
                       "Selain zakat fitrah, ada <b>zakat mal</b> (harta) sebesar <b>2,5%</b> untuk harta yang telah mencapai nisab dan tersimpan selama satu tahun (haul).";
            }
        }

        public override void BuildStatic()
        {
            var t = transform;
            // Lumbung zakat
            Vector3 g = Local(0f, 9f);
            WorldBuilder.Prim(PrimitiveType.Cube, g + Vector3.up * 1.8f, new Vector3(5.5f, 3.6f, 5.5f), new Color(0.7f, 0.5f, 0.3f), t, true, false, Facing);
            WorldBuilder.Prim(PrimitiveType.Cube, g + Vector3.up * 3.6f, new Vector3(4.1f, 4.1f, 5.9f), new Color(0.55f, 0.25f, 0.15f), t, false, false,
                              Facing * Quaternion.Euler(0f, 0f, 45f));
            var lbl = new GameObject("LabelLumbung");
            lbl.transform.SetParent(t, false);
            lbl.transform.position = g;
            WorldLabel.Add(lbl, "Lumbung Zakat", WorldBuilder.Gold, 7f, 60f, 22);

            housePos = new[] { Local(-12f, 2f), Local(12f, 2f), Local(9f, -9f) };
            doorPos = new Vector3[3];
            Color[] wall = { new Color(0.85f, 0.75f, 0.6f), new Color(0.75f, 0.82f, 0.7f), new Color(0.8f, 0.7f, 0.75f) };
            for (int i = 0; i < 3; i++)
            {
                Vector3 toC = center - housePos[i]; toC.y = 0f; toC.Normalize();
                Quaternion rot = Quaternion.LookRotation(toC);
                doorPos[i] = housePos[i] + toC * 3.4f;
                WorldBuilder.Prim(PrimitiveType.Cube, housePos[i] + Vector3.up * 1.5f, new Vector3(4f, 3f, 4f), wall[i], t, true, false, rot);
                WorldBuilder.Prim(PrimitiveType.Cube, housePos[i] + Vector3.up * 3f, new Vector3(2.95f, 2.95f, 4.3f), new Color(0.6f, 0.3f, 0.2f), t, false, false,
                                  rot * Quaternion.Euler(0f, 0f, 45f));
                WorldBuilder.Prim(PrimitiveType.Cube, housePos[i] + toC * 2.02f + Vector3.up * 1.1f, new Vector3(1.1f, 2.2f, 0.06f), new Color(0.35f, 0.22f, 0.12f), t, false, false, rot);
                var hl = new GameObject("LabelRumah" + i);
                hl.transform.SetParent(t, false);
                hl.transform.position = housePos[i];
                WorldLabel.Add(hl, HouseNames[i], Color.white, 6f, 45f, 20);
            }
        }

        GameObject MakeSack(Vector3 pos)
        {
            var root = new GameObject("KarungBeras");
            root.transform.SetParent(dyn, false);
            root.transform.position = pos;
            WorldBuilder.Prim(PrimitiveType.Sphere, pos + Vector3.up * 0.45f, new Vector3(0.8f, 0.9f, 0.8f), new Color(0.93f, 0.88f, 0.72f), root.transform, false);
            WorldBuilder.Prim(PrimitiveType.Sphere, pos + Vector3.up * 0.95f, Vector3.one * 0.25f, new Color(0.8f, 0.7f, 0.5f), root.transform, false);
            return root;
        }

        protected override void OnBegin()
        {
            served = new bool[3];
            beacons = new GameObject[3];
            delivered = 0;
            carried = null;
            sacks.Clear();
            for (int k = 0; k < 3; k++) sacks.Add(MakeSack(Local(-1.6f + k * 1.6f, 5.4f)));
            for (int k = 0; k < 3; k++)
            {
                var b = new GameObject("TandaRumah" + k);
                b.transform.SetParent(dyn, false);
                b.transform.position = doorPos[k];
                Marker(doorPos[k], 1.4f, WorldBuilder.Gold).transform.SetParent(b.transform, true);
                var orb = WorldBuilder.Prim(PrimitiveType.Sphere, doorPos[k] + Vector3.up * 2.6f, Vector3.one * 0.6f, WorldBuilder.Gold, b.transform, false, true);
                orb.AddComponent<Bobber>();
                beacons[k] = b;
            }
        }

        protected override void Tick(float dt)
        {
            if (carried == null)
            {
                for (int i = 0; i < sacks.Count; i++)
                {
                    var s = sacks[i];
                    if (s == null || FlatDist(s.transform.position, PlayerPos) > 2f) continue;
                    carried = s;
                    sacks.RemoveAt(i);
                    s.transform.SetParent(gm.player.transform, true);
                    s.transform.localPosition = new Vector3(0f, 1.9f, 0f);
                    s.transform.localRotation = Quaternion.identity;
                    gm.Toast("Kamu membawa 1 sha' (± 2,5 kg) beras zakat fitrah. Antarkan ke rumah yang bercahaya!", GameManager.Good);
                    break;
                }
            }
            else
            {
                for (int k = 0; k < 3; k++)
                {
                    if (served[k] || FlatDist(doorPos[k], PlayerPos) > 2.6f) continue;
                    served[k] = true;
                    delivered++;
                    carried.transform.SetParent(dyn, true);
                    carried.transform.position = doorPos[k] + (housePos[k] - doorPos[k]).normalized * 0.8f;
                    carried = null;
                    if (beacons[k] != null) Destroy(beacons[k]);
                    gm.Toast("Zakat tersampaikan kepada " + HouseShort[k] + ". Semoga berkah!", GameManager.Good);
                    if (delivered >= 3) Finish();
                    break;
                }
            }
        }

        protected override void OnCleanup()
        {
            if (carried != null) Destroy(carried);
            carried = null;
        }
    }
}
