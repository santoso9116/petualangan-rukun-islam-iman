using UnityEngine;

namespace RukunIslam
{
    /// <summary>
    /// Rukun 5: simulasi manasik haji — tawaf 7 putaran berlawanan arah jarum jam,
    /// lalu sa'i 7 kali antara Bukit Shafa dan Marwah.
    /// </summary>
    public class HajiZone : Zone
    {
        int phase, lastLaps, trips;
        float accum, prevAng, hintCd;
        Vector3 cornerDir;
        GameObject marker;

        Vector3 Shafa { get { return Local(-13f, 17f); } }
        Vector3 Marwah { get { return Local(13f, 17f); } }
        Vector3 StartPoint { get { return center + cornerDir * 7.5f; } }

        public override string IntroBody
        {
            get
            {
                return "Rukun Islam kelima adalah <b>menunaikan ibadah haji</b> ke Baitullah (Ka'bah) di Makkah, " +
                       "wajib <b>sekali seumur hidup</b> bagi muslim yang <b>mampu</b> (istitha'ah): sehat, berbekal cukup, dan perjalanannya aman.\n\n" +
                       "Rangkaian haji antara lain: berihram, wukuf di Arafah (9 Dzulhijjah), mabit, melontar jumrah, <b>tawaf</b> mengelilingi Ka'bah 7 kali, dan <b>sa'i</b> antara Bukit Shafa dan Marwah 7 kali.";
            }
        }

        public override string Dalil
        {
            get { return "\"...Dan (di antara) kewajiban manusia terhadap Allah adalah melaksanakan ibadah haji ke Baitullah, yaitu bagi orang yang mampu mengadakan perjalanan ke sana.\" (QS. Ali 'Imran: 97)"; }
        }

        public override string Mission
        {
            get
            {
                return "Ini adalah latihan manasik haji. Kenakan kain ihram, lalu:\n" +
                       "1) <b>Tawaf</b>: mulai dari garis sejajar sudut Hajar Aswad, kelilingi Ka'bah <b>7 putaran berlawanan arah jarum jam</b> (Ka'bah selalu di sebelah kirimu).\n" +
                       "2) <b>Sa'i</b>: berjalan dari Bukit Shafa ke Marwah dan sebaliknya, total <b>7 kali</b>, berakhir di Marwah.";
            }
        }

        public override string Objective
        {
            get
            {
                switch (phase)
                {
                    case 0: return "Kamu sudah berihram. Pergilah ke <b>garis awal tawaf</b> (lingkaran emas, sejajar sudut Hajar Aswad).";
                    case 1:
                        int laps = Mathf.Clamp(Mathf.FloorToInt(accum / 360f), 0, 7);
                        int pct = Mathf.Clamp(Mathf.RoundToInt(Mathf.Repeat(Mathf.Max(0f, accum), 360f) / 3.6f), 0, 100);
                        return "<b>Tawaf</b>: putaran <b>" + laps + "</b> / 7   (putaran berjalan " + pct + "%)\n" +
                               "<size=16>Berjalan berlawanan arah jarum jam — Ka'bah di sebelah kirimu.</size>";
                    case 2: return "<b>Sa'i</b>: pergilah ke <b>Bukit Shafa</b> untuk memulai.";
                    default:
                        return "<b>Sa'i</b>: perjalanan ke-<b>" + (trips + 1) + "</b> / 7 menuju <b>" + (trips % 2 == 0 ? "Bukit Marwah" : "Bukit Shafa") + "</b>";
                }
            }
        }

        public override string CompletionBody
        {
            get
            {
                return "Labbaik Allahumma labbaik! Kamu telah menyelesaikan latihan <b>tawaf 7 putaran</b> dan <b>sa'i 7 kali</b>.\n\n" +
                       "Sa'i mengenang perjuangan Siti Hajar yang berlari antara Shafa dan Marwah mencari air untuk putranya, Ismail, hingga Allah memancarkan air Zamzam.\n\n" +
                       "Ibadah haji mengajarkan persamaan derajat manusia: semua memakai pakaian ihram yang sama di hadapan Allah.";
            }
        }

        public override void BuildStatic()
        {
            var t = transform;
            cornerDir = (right - outward).normalized;

            // Pelataran tawaf (mataf)
            WorldBuilder.Disc(center + Vector3.up * 0.06f, 13.5f, Color.white, t);
            // Ka'bah
            var kaabah = WorldBuilder.Prim(PrimitiveType.Cube, Local(0f, 0f, 3.5f), new Vector3(6f, 7f, 6f), new Color(0.06f, 0.06f, 0.07f), t, true, false, Facing);
            WorldBuilder.Prim(PrimitiveType.Cube, Local(0f, 0f, 5.3f), new Vector3(6.06f, 0.7f, 6.06f), WorldBuilder.Gold, t, false, false, Facing);
            WorldBuilder.Prim(PrimitiveType.Cube, Local(1.1f, -3.02f, 2.6f), new Vector3(1.3f, 2.4f, 0.08f), WorldBuilder.Gold, t, false, false, Facing);
            WorldLabel.Add(kaabah, "Ka'bah (Baitullah)", WorldBuilder.Gold, 5f, 70f, 22);
            // Hajar Aswad & garis awal
            var ha = WorldBuilder.Prim(PrimitiveType.Sphere, center + cornerDir * 4.25f + Vector3.up * 1.5f, Vector3.one * 0.55f, new Color(0.75f, 0.75f, 0.78f), t, false);
            WorldLabel.Add(ha, "<size=15>Sudut Hajar Aswad</size>", Color.white, 0.8f, 25f, 15);
            WorldBuilder.Prim(PrimitiveType.Cube, center + cornerDir * 8.9f + Vector3.up * 0.09f, new Vector3(0.35f, 0.03f, 9.2f), new Color(0.5f, 0.32f, 0.2f), t, false, false,
                              Quaternion.LookRotation(cornerDir));

            // Mas'a & bukit Shafa-Marwah
            WorldBuilder.Prim(PrimitiveType.Cube, Local(0f, 17f, 0.05f), new Vector3(30f, 0.03f, 6f), WorldBuilder.Marble, t, false, false, Facing);
            var shafa = WorldBuilder.Prim(PrimitiveType.Sphere, Local(-16.5f, 17f, -1f), Vector3.one * 5f, new Color(0.55f, 0.5f, 0.42f), t);
            var marwah = WorldBuilder.Prim(PrimitiveType.Sphere, Local(16.5f, 17f, -1f), Vector3.one * 5f, new Color(0.55f, 0.5f, 0.42f), t);
            WorldLabel.Add(shafa, "Bukit Shafa", Color.white, 4.5f, 60f, 21);
            WorldLabel.Add(marwah, "Bukit Marwah", Color.white, 4.5f, 60f, 21);
        }

        void SetMarker(Vector3 pos, float r)
        {
            if (marker != null) Destroy(marker);
            marker = new GameObject("PenandaTujuan");
            marker.transform.SetParent(dyn, false);
            marker.transform.position = pos;
            Marker(pos, r, WorldBuilder.Gold).transform.SetParent(marker.transform, true);
            var orb = WorldBuilder.Prim(PrimitiveType.Sphere, pos + Vector3.up * 2.8f, Vector3.one * 0.7f, WorldBuilder.Gold, marker.transform, false, true);
            orb.AddComponent<Bobber>();
        }

        protected override void OnBegin()
        {
            phase = 0; lastLaps = 0; trips = 0; accum = 0f; hintCd = 0f;
            gm.player.SetIhram(true);
            SetMarker(StartPoint, 1.8f);
            gm.Toast("Kamu kini mengenakan kain ihram putih. Labbaik Allahumma labbaik!", GameManager.Good);
        }

        protected override void Tick(float dt)
        {
            hintCd -= dt;
            Vector3 pp = PlayerPos;
            Vector3 d = pp - center; d.y = 0f;
            float dist = d.magnitude;
            float ang = Mathf.Atan2(d.z, d.x) * Mathf.Rad2Deg; // naik = berlawanan jarum jam (dilihat dari atas)

            switch (phase)
            {
                case 0:
                    if (FlatDist(pp, StartPoint) < 2.2f)
                    {
                        phase = 1; accum = 0f; prevAng = ang; lastLaps = 0;
                        if (marker != null) Destroy(marker);
                        gm.Toast("Bismillahi Allahu Akbar! Mulailah tawaf — Ka'bah di sebelah kirimu.", GameManager.Good);
                    }
                    break;

                case 1:
                    if (dist > 3.8f && dist < 14.5f)
                    {
                        accum += Mathf.DeltaAngle(prevAng, ang);
                        if (accum < -40f && hintCd <= 0f)
                        {
                            hintCd = 4f;
                            gm.Toast("Arah tawaf berlawanan jarum jam: putar balik, Ka'bah harus di sebelah kirimu.", GameManager.Warn);
                        }
                        accum = Mathf.Max(accum, -90f);
                    }
                    else if (dist >= 14.5f && hintCd <= 0f)
                    {
                        hintCd = 4f;
                        gm.Toast("Tetaplah di pelataran putih (mataf) saat bertawaf.", GameManager.Warn);
                    }
                    prevAng = ang;

                    int laps = Mathf.FloorToInt(accum / 360f);
                    if (laps > lastLaps)
                    {
                        lastLaps = laps;
                        if (laps < 7) gm.Toast("Putaran ke-" + laps + " selesai. Allahu Akbar!", GameManager.Good);
                    }
                    if (laps >= 7)
                    {
                        phase = 2;
                        SetMarker(Shafa, 2.2f);
                        gm.Toast("Tawaf 7 putaran selesai! Sekarang lakukan sa'i, dimulai dari Bukit Shafa.", GameManager.Good);
                    }
                    break;

                case 2:
                    if (FlatDist(pp, Shafa) < 3.2f)
                    {
                        phase = 3; trips = 0;
                        SetMarker(Marwah, 2.2f);
                        gm.Toast("Kamu di Bukit Shafa. Berjalanlah menuju Marwah (perjalanan 1 dari 7).", GameManager.Good);
                    }
                    break;

                default:
                    Vector3 target = trips % 2 == 0 ? Marwah : Shafa;
                    if (FlatDist(pp, target) < 3.2f)
                    {
                        trips++;
                        if (trips >= 7) { Finish(); return; }
                        bool toMarwah = trips % 2 == 0;
                        SetMarker(toMarwah ? Marwah : Shafa, 2.2f);
                        gm.Toast("Perjalanan ke-" + trips + " selesai. Lanjut ke " + (toMarwah ? "Marwah" : "Shafa") + " (" + (trips + 1) + " dari 7).", GameManager.Good);
                    }
                    break;
            }
        }

        protected override void OnCleanup()
        {
            marker = null;
            if (gm != null && gm.player != null) gm.player.SetIhram(false);
        }
    }
}
