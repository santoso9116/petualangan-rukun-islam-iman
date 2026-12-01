using System.Collections.Generic;
using UnityEngine;

namespace RukunIslam
{
    public enum GState { Title, Explore, Intro, InZone, Quiz, Message, Finish }

    /// <summary>
    /// Mengatur alur game (judul → jelajah → misi → kuis → sertifikat) dan seluruh UI (IMGUI,
    /// tanpa dependensi paket sehingga aman untuk WebGL di Unity versi mana pun).
    /// </summary>
    public class GameManager : MonoBehaviour
    {
        public static GameManager I { get; private set; }

        public PlayerController player;
        public CameraRig cam;
        public Camera viewCam;
        public Light sun;
        public readonly List<Zone> zones = new List<Zone>();
        public readonly List<Renderer> pillars = new List<Renderer>();
        public readonly bool[] done = new bool[5];
        public GState state = GState.Title;

        public bool Playing { get { return state == GState.Explore || state == GState.InZone; } }
        public float SunBase { get { return sunInt0; } }

        public static readonly Color Good = new Color(0.6f, 1f, 0.62f);
        public static readonly Color Warn = new Color(1f, 0.85f, 0.45f);
        public static readonly Color Bad = new Color(1f, 0.55f, 0.55f);

        Zone activeZone, pendingZone, nearZone;
        List<QuizBank.Q> quiz; int qIndex; int picked = -1; bool firstTry = true; int score, scoreMax;
        string msgTitle, msgBody, msgBtn; System.Action msgNext;
        string toastText; float toastUntil; Color toastColor = Color.white;
        Quaternion sunRot0; float sunInt0 = 1f; float amb0 = 1f;
        string playerName = "";
        bool showPad;
        float ui = 1f, VW = 1280f, VH = 720f;
        Vector2 scroll;

        // ---------------------------------------------------------------- lifecycle
        void Awake()
        {
            I = this;
            showPad = Application.isMobilePlatform;
            for (int i = 0; i < 5; i++) done[i] = PlayerPrefs.GetInt("ri_done_" + i, 0) == 1;
            playerName = PlayerPrefs.GetString("ri_name", "");
        }

        public void Init()
        {
            if (sun != null) { sunRot0 = sun.transform.rotation; sunInt0 = sun.intensity; }
            amb0 = RenderSettings.ambientIntensity;
            RefreshVisuals();
        }

        void Update()
        {
            if (player == null) return;
            if (state == GState.Explore)
            {
                nearZone = null;
                foreach (var z in zones)
                    if (Zone.FlatDist(player.transform.position, z.gatePos) < 4.5f) { nearZone = z; break; }
                if (nearZone != null && RIInput.InteractDown()) TryEnter(nearZone);
            }
            else if (state == GState.InZone && activeZone != null)
            {
                if (RIInput.CancelDown()) AbortZone("Misi dibatalkan. Kamu bisa mencobanya lagi kapan saja.");
                else if (Zone.FlatDist(player.transform.position, activeZone.center) > activeZone.radius + 14f)
                    AbortZone("Kamu keluar dari area misi. Masuk lagi lewat gerbangnya ya.");
            }
        }

        // ---------------------------------------------------------------- flow
        bool Unlocked(int i) { return i == 0 || done[i - 1] || done[i]; }

        void TryEnter(Zone z)
        {
            if (!Unlocked(z.index))
            {
                Toast("Gerbang ini masih terkunci. Selesaikan Rukun ke-" + z.index + " (" + zones[z.index - 1].title + ") terlebih dahulu.", Warn);
                return;
            }
            pendingZone = z;
            scroll = Vector2.zero;
            state = GState.Intro;
        }

        void StartZone()
        {
            activeZone = pendingZone;
            pendingZone = null;
            state = GState.InZone;
            activeZone.Begin();
            Toast("Bismillah, misi dimulai! (Esc / tombol \"Keluar Misi\" untuk membatalkan)", Good);
        }

        public void OnZoneObjectiveDone(Zone z)
        {
            ShowMessage("MasyaAllah, misi selesai!", z.CompletionBody, "Lanjut ke Kuis", () =>
            {
                ResetSun();
                StartQuiz(z);
            });
        }

        void StartQuiz(Zone z)
        {
            activeZone = z;
            quiz = QuizBank.For(z.index);
            qIndex = 0; picked = -1; firstTry = true;
            state = GState.Quiz;
        }

        void Answer(int i)
        {
            var q = quiz[qIndex];
            if (picked == q.a) return; // sudah benar
            picked = i;
            if (i == q.a) { scoreMax++; if (firstTry) score++; }
            else firstTry = false;
        }

        void NextQuestion()
        {
            qIndex++; picked = -1; firstTry = true;
            if (qIndex >= quiz.Count) CompleteZone(activeZone);
        }

        void CompleteZone(Zone z)
        {
            done[z.index] = true;
            PlayerPrefs.SetInt("ri_done_" + z.index, 1);
            PlayerPrefs.Save();
            RefreshVisuals();
            activeZone = null;

            bool all = true;
            for (int i = 0; i < 5; i++) all &= done[i];
            if (all) { state = GState.Finish; return; }

            int next = -1;
            for (int i = 0; i < 5; i++) if (!done[i]) { next = i; break; }
            string body = "Alhamdulillah! Tiang ke-" + (z.index + 1) + " di Paviliun Rukun Islam kini bercahaya keemasan.";
            if (next >= 0) body += "\n\nLanjutkan perjalananmu ke <b>Gerbang Rukun ke-" + (next + 1) + ": " + zones[next].title + "</b>.";
            ShowMessage("Rukun ke-" + (z.index + 1) + " (" + z.title + ") selesai!", body, "Lanjut Menjelajah", null);
        }

        void AbortZone(string msg)
        {
            if (activeZone != null) activeZone.Abort();
            activeZone = null;
            ResetSun();
            player.SetIhram(false);
            state = GState.Explore;
            Toast(msg, Warn);
        }

        public void ShowMessage(string title, string body, string button, System.Action next)
        {
            msgTitle = title; msgBody = body; msgBtn = button; msgNext = next;
            scroll = Vector2.zero;
            state = GState.Message;
        }

        void ResetProgress()
        {
            for (int i = 0; i < 5; i++) { done[i] = false; PlayerPrefs.DeleteKey("ri_done_" + i); }
            PlayerPrefs.Save();
            score = scoreMax = 0;
            RefreshVisuals();
            player.Teleport(player.spawnPoint);
        }

        void RefreshVisuals()
        {
            for (int i = 0; i < pillars.Count; i++)
                if (pillars[i] != null)
                    pillars[i].sharedMaterial = done[i] ? RIMat.Get(WorldBuilder.Gold, true) : RIMat.Get(WorldBuilder.Marble);
            foreach (var z in zones)
            {
                if (z.beacon == null) continue;
                z.beacon.sharedMaterial = done[z.index] ? RIMat.Get(WorldBuilder.Gold, true)
                    : Unlocked(z.index) ? RIMat.Get(z.color, true) : RIMat.Get(WorldBuilder.Locked);
            }
        }

        public void Toast(string text, Color c)
        {
            toastText = text; toastColor = c;
            toastUntil = Time.time + 2.5f + text.Length * 0.035f;
        }

        // ---------------------------------------------------------------- matahari
        /// <summary>deg: 0 = terbit (timur), 90 = tengah langit, 180 = terbenam (barat), &gt;180 = malam.</summary>
        public void SetSunAngle(float deg, float intensity, bool updateGI)
        {
            if (sun == null) return;
            float r = deg * Mathf.Deg2Rad;
            Vector3 sp = new Vector3(Mathf.Cos(r), Mathf.Sin(r), 0.35f).normalized;
            sun.transform.rotation = Quaternion.LookRotation(-sp);
            sun.intensity = intensity;
            RenderSettings.ambientIntensity = Mathf.Lerp(0.3f, amb0, Mathf.Clamp01(intensity / Mathf.Max(0.01f, sunInt0)));
            if (updateGI) DynamicGI.UpdateEnvironment();
        }

        public void ResetSun()
        {
            if (sun == null) return;
            sun.transform.rotation = sunRot0;
            sun.intensity = sunInt0;
            RenderSettings.ambientIntensity = amb0;
            DynamicGI.UpdateEnvironment();
        }

        // ================================================================ UI
        GUIStyle sPanel, sTitle, sSub, sH2, sBody, sBodyC, sSmall, sBtn, sBtnAlt, sOpt, sOptRight, sOptWrong,
                 sWorld, sShadow, sChipDone, sChipTodo, sPad, sToast, sField, sToggle;
        Texture2D tDim;
        bool stylesReady;

        static Texture2D Tex(Color c)
        {
            var t = new Texture2D(1, 1);
            t.SetPixel(0, 0, c);
            t.Apply();
            t.hideFlags = HideFlags.HideAndDontSave;
            return t;
        }

        static GUIStyle Btn(Color n, Color h, int size, Color text)
        {
            var s = new GUIStyle();
            s.normal.background = Tex(n); s.hover.background = Tex(h); s.active.background = Tex(h * 0.85f);
            s.normal.textColor = s.hover.textColor = s.active.textColor = text;
            s.fontSize = size; s.fontStyle = FontStyle.Bold; s.alignment = TextAnchor.MiddleCenter;
            s.padding = new RectOffset(14, 14, 8, 8); s.margin = new RectOffset(6, 6, 6, 6);
            s.wordWrap = true; s.richText = true;
            return s;
        }

        static GUIStyle Txt(int size, Color c, TextAnchor a, FontStyle f = FontStyle.Normal)
        {
            var s = new GUIStyle();
            s.fontSize = size; s.normal.textColor = c; s.alignment = a; s.fontStyle = f;
            s.wordWrap = true; s.richText = true; s.margin = new RectOffset(0, 0, 4, 4);
            return s;
        }

        void EnsureStyles()
        {
            if (stylesReady) return;
            stylesReady = true;
            tDim = Tex(new Color(0f, 0f, 0f, 0.45f));

            sPanel = new GUIStyle();
            sPanel.normal.background = Tex(new Color(0.03f, 0.15f, 0.12f, 0.93f));
            sPanel.padding = new RectOffset(28, 28, 20, 20);

            sTitle = Txt(40, WorldBuilder.Gold, TextAnchor.MiddleCenter, FontStyle.Bold);
            sSub = Txt(18, new Color(0.75f, 0.92f, 0.85f), TextAnchor.MiddleCenter);
            sH2 = Txt(26, Color.white, TextAnchor.MiddleLeft, FontStyle.Bold);
            sBody = Txt(20, Color.white, TextAnchor.UpperLeft);
            sBodyC = Txt(20, Color.white, TextAnchor.MiddleCenter);
            sSmall = Txt(15, new Color(0.85f, 0.9f, 0.88f), TextAnchor.UpperLeft);

            sBtn = Btn(new Color(0.12f, 0.55f, 0.38f), new Color(0.18f, 0.68f, 0.48f), 22, Color.white);
            sBtnAlt = Btn(new Color(0.25f, 0.3f, 0.3f), new Color(0.35f, 0.4f, 0.4f), 18, Color.white);
            sOpt = Btn(new Color(0.1f, 0.28f, 0.24f), new Color(0.16f, 0.4f, 0.34f), 20, Color.white);
            sOpt.alignment = TextAnchor.MiddleLeft;
            sOptRight = Btn(new Color(0.15f, 0.6f, 0.3f), new Color(0.15f, 0.6f, 0.3f), 20, Color.white);
            sOptRight.alignment = TextAnchor.MiddleLeft;
            sOptWrong = Btn(new Color(0.6f, 0.2f, 0.2f), new Color(0.6f, 0.2f, 0.2f), 20, Color.white);
            sOptWrong.alignment = TextAnchor.MiddleLeft;

            sChipDone = Btn(WorldBuilder.Gold, WorldBuilder.Gold, 20, new Color(0.2f, 0.12f, 0f));
            sChipTodo = Btn(new Color(0.2f, 0.3f, 0.28f), new Color(0.2f, 0.3f, 0.28f), 20, new Color(0.7f, 0.8f, 0.78f));
            sChipDone.margin = sChipTodo.margin = new RectOffset(3, 3, 2, 2);

            sWorld = Txt(20, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            sShadow = Txt(20, new Color(0f, 0f, 0f, 0.75f), TextAnchor.MiddleCenter, FontStyle.Bold);

            sPad = Btn(new Color(1f, 1f, 1f, 0.18f), new Color(1f, 1f, 1f, 0.35f), 30, Color.white);
            sToast = Txt(20, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            sToast.normal.background = Tex(new Color(0f, 0f, 0f, 0.72f));
            sToast.padding = new RectOffset(18, 18, 12, 12);

            sField = new GUIStyle(GUI.skin.textField);
            sField.fontSize = 22; sField.padding = new RectOffset(10, 10, 8, 8);
            sToggle = new GUIStyle(GUI.skin.toggle);
            sToggle.fontSize = 18; sToggle.normal.textColor = sToggle.onNormal.textColor = Color.white;
        }

        void OnGUI()
        {
            EnsureStyles();
            ui = Mathf.Min(Screen.width / 1280f, Screen.height / 720f);
            if (ui <= 0.01f) ui = 1f;
            VW = Screen.width / ui; VH = Screen.height / ui;
            GUI.matrix = Matrix4x4.TRS(Vector3.zero, Quaternion.identity, new Vector3(ui, ui, 1f));

            if (state != GState.Title) { DrawWorldLabels(); DrawHUD(); }

            switch (state)
            {
                case GState.Title: DrawTitle(); break;
                case GState.Intro: DrawIntro(); break;
                case GState.Quiz: DrawQuiz(); break;
                case GState.Message: DrawMessage(); break;
                case GState.Finish: DrawFinish(); break;
            }

            DrawToast();

            if (showPad && Playing) DrawPad();
            else if (Event.current.type == EventType.Repaint) { RIInput.virtualMove = Vector2.zero; RIInput.virtualLook = 0f; }
        }

        Rect Center(float w, float h)
        {
            w = Mathf.Min(w, VW - 20f); h = Mathf.Min(h, VH - 20f);
            return new Rect((VW - w) * 0.5f, (VH - h) * 0.5f, w, h);
        }

        void Dim() { GUI.DrawTexture(new Rect(0, 0, VW, VH), tDim); }

        void DrawWorldLabels()
        {
            if (viewCam == null) return;
            for (int i = 0; i < WorldLabel.All.Count; i++)
            {
                var l = WorldLabel.All[i];
                if (l == null) continue;
                Vector3 sp = viewCam.WorldToScreenPoint(l.transform.position + Vector3.up * l.yOffset);
                if (sp.z <= 0.5f || sp.z > l.maxDist) continue;
                float x = sp.x / ui, y = (Screen.height - sp.y) / ui;
                var r = new Rect(x - 170f, y - 30f, 340f, 60f);
                float a = Mathf.Clamp01((l.maxDist - sp.z) / 8f);
                sWorld.fontSize = sShadow.fontSize = l.size;
                Color c = l.color; c.a = a;
                sWorld.normal.textColor = c;
                sShadow.normal.textColor = new Color(0f, 0f, 0f, 0.75f * a);
                GUI.Label(new Rect(r.x + 2f, r.y + 2f, r.width, r.height), l.text, sShadow);
                GUI.Label(r, l.text, sWorld);
            }
        }

        void DrawHUD()
        {
            // Progres 5 rukun
            GUILayout.BeginArea(new Rect(14, 14, 320, 92), sPanel);
            GUILayout.Label("<b>Rukun Islam</b>", sSmall);
            GUILayout.BeginHorizontal();
            for (int i = 0; i < 5; i++)
                GUILayout.Label((i + 1).ToString(), done[i] ? sChipDone : sChipTodo, GUILayout.Width(48), GUILayout.Height(34));
            GUILayout.EndHorizontal();
            GUILayout.EndArea();

            if (state == GState.InZone && activeZone != null)
            {
                GUILayout.BeginArea(new Rect(VW * 0.5f - 330f, 14f, 660f, 160f), sPanel);
                GUILayout.BeginHorizontal();
                GUILayout.Label("<b>Misi Rukun ke-" + (activeZone.index + 1) + ": " + activeZone.title + "</b>", sSmall);
                GUILayout.FlexibleSpace();
                if (GUILayout.Button("Keluar Misi", sBtnAlt, GUILayout.Width(140), GUILayout.Height(34)))
                    AbortZone("Misi dibatalkan. Kamu bisa mencobanya lagi kapan saja.");
                GUILayout.EndHorizontal();
                GUILayout.Label(activeZone.Objective, sBody);
                GUILayout.EndArea();
            }
            else if (state == GState.Explore)
            {
                int next = -1;
                for (int i = 0; i < 5; i++) if (!done[i]) { next = i; break; }
                if (next >= 0 && player != null && viewCam != null)
                {
                    var z = zones[next];
                    Vector3 to = z.gatePos - player.transform.position; to.y = 0f;
                    Vector3 f = Vector3.ProjectOnPlane(viewCam.transform.forward, Vector3.up);
                    float a = Vector3.SignedAngle(f, to, Vector3.up);
                    string arah = Mathf.Abs(a) < 30f ? "di depanmu" : Mathf.Abs(a) > 150f ? "di belakangmu" : a > 0 ? "di sebelah kanan" : "di sebelah kiri";
                    GUILayout.BeginArea(new Rect(VW * 0.5f - 300f, 14f, 600f, 70f), sPanel);
                    GUILayout.Label("Tujuan: <b>Gerbang Rukun ke-" + (next + 1) + " — " + z.title + "</b>  (" +
                                    Mathf.RoundToInt(to.magnitude) + " m, " + arah + ")", sBodyC);
                    GUILayout.EndArea();
                }

                if (nearZone != null)
                {
                    int i = nearZone.index;
                    bool can = Unlocked(i);
                    string t = !can
                        ? "Gerbang Rukun ke-" + (i + 1) + ": <b>" + nearZone.title + "</b> masih terkunci.\nSelesaikan Rukun ke-" + i + " (" + zones[i - 1].title + ") dulu."
                        : done[i] ? "Rukun ke-" + (i + 1) + ": <b>" + nearZone.title + "</b> sudah selesai. Mau mengulang?"
                        : "Gerbang Rukun ke-" + (i + 1) + ": <b>" + nearZone.title + "</b>";
                    GUILayout.BeginArea(new Rect(VW * 0.5f - 310f, VH - 170f, 620f, 150f), sPanel);
                    GUILayout.Label(t, sBodyC);
                    if (can && GUILayout.Button(done[i] ? "Ulangi Misi  [E]" : "Masuk Gerbang  [E]", sBtn, GUILayout.Height(50)))
                        TryEnter(nearZone);
                    GUILayout.EndArea();
                }
            }

            if (Playing)
            {
                var hr = new Rect(VW - 360f, VH - 120f, 346f, 106f);
                if (showPad) hr.y = 14f;
                GUILayout.BeginArea(hr, sPanel);
                GUILayout.Label("WASD/Panah: jalan • Shift: lari\nSeret mouse: putar kamera • Scroll: zoom\nE: masuk gerbang • Esc: keluar misi", sSmall);
                GUILayout.EndArea();
                if (GUI.Button(new Rect(hr.x, showPad ? hr.yMax + 6f : hr.y - 44f, 200f, 38f), showPad ? "Sembunyikan pad" : "Kontrol sentuh", sBtnAlt))
                    showPad = !showPad;
            }
        }

        void DrawTitle()
        {
            Dim();
            Rect r = Center(940f, 650f);
            GUILayout.BeginArea(r, sPanel);
            GUILayout.Label("Petualangan Rukun Islam", sTitle);
            GUILayout.Label("Game 3D edukasi • 5 gerbang • 5 misi • 5 kuis", sSub);
            GUILayout.Space(10);
            GUILayout.Label("<i>\"Islam dibangun di atas lima perkara: bersaksi bahwa tiada Tuhan selain Allah dan Muhammad adalah utusan Allah, mendirikan shalat, menunaikan zakat, berhaji, dan berpuasa Ramadhan.\"</i>\n<size=15>(HR. Bukhari no. 8 dan Muslim no. 16, dari Ibnu Umar r.a.)</size>", sBodyC);
            GUILayout.Space(14);
            GUILayout.Label("Jelajahi lima gerbang secara berurutan. Di setiap gerbang ada misi seru dan kuis singkat. Setiap rukun yang selesai akan menyalakan satu tiang di Paviliun Rukun Islam.", sBodyC);
            GUILayout.Space(14);

            GUILayout.BeginHorizontal();
            GUILayout.FlexibleSpace();
            GUILayout.Label("Nama kamu:", sBody, GUILayout.Width(130));
            playerName = GUILayout.TextField(playerName ?? "", 24, sField, GUILayout.Width(380), GUILayout.Height(40));
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();

            GUILayout.BeginHorizontal();
            GUILayout.FlexibleSpace();
            showPad = GUILayout.Toggle(showPad, "  Tampilkan kontrol sentuh (HP / tablet)", sToggle);
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();
            GUILayout.FlexibleSpace();

            bool any = false;
            for (int i = 0; i < 5; i++) any |= done[i];
            GUILayout.BeginHorizontal();
            if (GUILayout.Button(any ? "Lanjutkan Petualangan" : "Mulai Petualangan", sBtn, GUILayout.Height(58))) BeginPlay();
            if (any && GUILayout.Button("Mulai dari Awal", sBtnAlt, GUILayout.Height(58), GUILayout.Width(260))) { ResetProgress(); BeginPlay(); }
            GUILayout.EndHorizontal();
            GUILayout.EndArea();
        }

        void BeginPlay()
        {
            PlayerPrefs.SetString("ri_name", playerName ?? "");
            PlayerPrefs.Save();
            state = GState.Explore;
            Toast("Assalamu'alaikum" + (string.IsNullOrEmpty(playerName) ? "" : ", " + playerName) + "! Ikuti petunjuk tujuan di atas layar.", Good);
        }

        void DrawIntro()
        {
            var z = pendingZone;
            if (z == null) { state = GState.Explore; return; }
            Dim();
            Rect r = Center(920f, 620f);
            GUILayout.BeginArea(r, sPanel);
            GUILayout.Label("Rukun Islam ke-" + (z.index + 1), sSub);
            GUILayout.Label(z.title, sTitle);
            scroll = GUILayout.BeginScrollView(scroll, GUILayout.ExpandHeight(true));
            GUILayout.Label(z.IntroBody, sBody);
            GUILayout.Space(8);
            GUILayout.Label("<color=#BFE8D6><i>" + z.Dalil + "</i></color>", sBody);
            GUILayout.Space(8);
            GUILayout.Label("<color=#FFD54A><b>Misi:</b></color> " + z.Mission, sBody);
            GUILayout.EndScrollView();
            GUILayout.BeginHorizontal();
            if (GUILayout.Button("Mulai Misi", sBtn, GUILayout.Height(56))) StartZone();
            if (GUILayout.Button("Nanti saja", sBtnAlt, GUILayout.Height(56), GUILayout.Width(220))) { pendingZone = null; state = GState.Explore; }
            GUILayout.EndHorizontal();
            GUILayout.EndArea();
        }

        void DrawQuiz()
        {
            if (quiz == null || qIndex >= quiz.Count || activeZone == null) { state = GState.Explore; return; }
            var q = quiz[qIndex];
            Dim();
            Rect r = Center(900f, 620f);
            GUILayout.BeginArea(r, sPanel);
            GUILayout.Label("Kuis " + activeZone.title + " — Soal " + (qIndex + 1) + " dari " + quiz.Count, sSub);
            GUILayout.Space(6);
            GUILayout.Label(q.q, sH2);
            GUILayout.Space(8);
            for (int i = 0; i < q.o.Length; i++)
            {
                GUIStyle st = sOpt;
                if (picked == i) st = i == q.a ? sOptRight : sOptWrong;
                string letter = ((char)('A' + i)).ToString();
                if (GUILayout.Button(letter + ".  " + q.o[i], st, GUILayout.Height(54))) Answer(i);
            }
            GUILayout.FlexibleSpace();
            if (picked >= 0)
            {
                if (picked == q.a)
                {
                    GUILayout.Label("<color=#9CFFA8><b>Benar!</b></color> " + q.e, sBody);
                    if (GUILayout.Button(qIndex + 1 < quiz.Count ? "Soal Berikutnya" : "Selesai", sBtn, GUILayout.Height(52))) NextQuestion();
                }
                else GUILayout.Label("<color=#FF9C9C><b>Belum tepat.</b></color> Tidak apa-apa, coba pilih jawaban lain!", sBody);
            }
            GUILayout.EndArea();
        }

        void DrawMessage()
        {
            Dim();
            Rect r = Center(860f, 540f);
            GUILayout.BeginArea(r, sPanel);
            GUILayout.Label(msgTitle, sTitle);
            GUILayout.Space(6);
            scroll = GUILayout.BeginScrollView(scroll, GUILayout.ExpandHeight(true));
            GUILayout.Label(msgBody, sBody);
            GUILayout.EndScrollView();
            if (GUILayout.Button(msgBtn, sBtn, GUILayout.Height(56)))
            {
                var n = msgNext;
                msgNext = null;
                state = GState.Explore;
                if (n != null) n();
            }
            GUILayout.EndArea();
        }

        void DrawFinish()
        {
            Dim();
            Rect r = Center(900f, 640f);
            GUILayout.BeginArea(r, sPanel);
            GUILayout.Label("SERTIFIKAT", sSub);
            GUILayout.Label("Petualangan Rukun Islam", sTitle);
            GUILayout.Space(10);
            GUILayout.Label("Diberikan kepada", sBodyC);
            GUILayout.Label("<size=34><b><color=#FFD54A>" + (string.IsNullOrEmpty(playerName) ? "Sahabat Muslim" : playerName) + "</color></b></size>", sBodyC);
            GUILayout.Space(8);
            GUILayout.Label("yang telah menyelesaikan misi kelima Rukun Islam:\n<b>Syahadat • Shalat • Zakat • Puasa • Haji</b>", sBodyC);
            GUILayout.Space(8);
            if (scoreMax > 0)
                GUILayout.Label("Kuis dijawab benar pada percobaan pertama: <b>" + score + " dari " + scoreMax + "</b> soal", sBodyC);
            GUILayout.Space(8);
            GUILayout.Label("<i>Ilmu menjadi berkah bila diamalkan. Semoga Allah memudahkan kita menjalankan kelima rukun Islam. Aamiin.</i>", sBodyC);
            GUILayout.FlexibleSpace();
            GUILayout.BeginHorizontal();
            if (GUILayout.Button("Jelajah Lagi", sBtn, GUILayout.Height(56))) state = GState.Explore;
            if (GUILayout.Button("Main dari Awal", sBtnAlt, GUILayout.Height(56), GUILayout.Width(260))) { ResetProgress(); state = GState.Title; }
            GUILayout.EndHorizontal();
            GUILayout.EndArea();
        }

        void DrawToast()
        {
            if (string.IsNullOrEmpty(toastText) || Time.time > toastUntil) return;
            float w = Mathf.Min(780f, VW - 40f);
            var content = new GUIContent(toastText);
            float h = sToast.CalcHeight(content, w);
            float y = state == GState.InZone ? 186f : 96f;
            sToast.normal.textColor = toastColor;
            GUI.Label(new Rect((VW - w) * 0.5f, y, w, h), content, sToast);
        }

        void DrawPad()
        {
            float b = 92f, x0 = 24f, y0 = VH - 3f * b - 24f;
            Vector2 m = Vector2.zero;
            float look = 0f;
            if (GUI.RepeatButton(new Rect(x0 + b, y0, b, b), "▲", sPad)) m.y += 1f;
            if (GUI.RepeatButton(new Rect(x0 + b, y0 + 2f * b, b, b), "▼", sPad)) m.y -= 1f;
            if (GUI.RepeatButton(new Rect(x0, y0 + b, b, b), "◄", sPad)) m.x -= 1f;
            if (GUI.RepeatButton(new Rect(x0 + 2f * b, y0 + b, b, b), "►", sPad)) m.x += 1f;
            if (GUI.RepeatButton(new Rect(VW - 2f * b - 24f, VH - b - 24f, b, b), "◄\n<size=14>kamera</size>", sPad)) look -= 1f;
            if (GUI.RepeatButton(new Rect(VW - b - 18f, VH - b - 24f, b, b), "►\n<size=14>kamera</size>", sPad)) look += 1f;
            if (Event.current.type == EventType.Repaint) { RIInput.virtualMove = m; RIInput.virtualLook = look; }
        }
    }
}
