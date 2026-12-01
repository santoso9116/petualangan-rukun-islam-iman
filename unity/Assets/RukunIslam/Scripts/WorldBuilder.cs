using UnityEngine;

namespace RukunIslam
{
    /// <summary>Membangun dunia 3D secara prosedural dari primitif Unity.</summary>
    public static class WorldBuilder
    {
        public static readonly Color Gold = new Color(1f, 0.8f, 0.28f);
        public static readonly Color Marble = new Color(0.94f, 0.93f, 0.9f);
        public static readonly Color Sand = new Color(0.86f, 0.78f, 0.62f);
        public static readonly Color Grass = new Color(0.42f, 0.66f, 0.34f);
        public static readonly Color Locked = new Color(0.45f, 0.45f, 0.48f);

        public static readonly string[] ZoneTitles = { "Syahadat", "Shalat", "Zakat", "Puasa", "Haji" };
        public static readonly Color[] ZoneColors =
        {
            new Color(0.15f, 0.7f, 0.42f),  // Syahadat - hijau
            new Color(0.25f, 0.6f, 0.95f),  // Shalat - biru
            new Color(0.95f, 0.7f, 0.2f),   // Zakat - emas
            new Color(0.62f, 0.4f, 0.9f),   // Puasa - ungu
            new Color(0.92f, 0.9f, 0.82f),  // Haji - putih pasir
        };

        public static GameObject Prim(PrimitiveType t, Vector3 pos, Vector3 scale, Color c, Transform parent,
                                      bool collider = true, bool glow = false, Quaternion? rot = null)
        {
            var go = GameObject.CreatePrimitive(t);
            go.transform.position = pos;
            go.transform.rotation = rot ?? Quaternion.identity;
            go.transform.localScale = scale;
            if (parent != null) go.transform.SetParent(parent, true);
            go.GetComponent<Renderer>().sharedMaterial = RIMat.Get(c, glow);
            if (!collider) Object.Destroy(go.GetComponent<Collider>());
            return go;
        }

        /// <summary>Piringan datar tanpa collider (alas, lantai, penanda).</summary>
        public static GameObject Disc(Vector3 pos, float radius, Color c, Transform parent, bool glow = false, float thick = 0.02f)
        {
            return Prim(PrimitiveType.Cylinder, pos, new Vector3(radius * 2f, thick, radius * 2f), c, parent, false, glow);
        }

        public static void Build(GameManager gm, Light sun, Camera cam)
        {
            var world = new GameObject("World").transform;

            // Tanah & plaza
            Prim(PrimitiveType.Plane, Vector3.zero, new Vector3(26f, 1f, 26f), Grass, world);
            Disc(new Vector3(0f, 0.02f, 0f), 18f, Sand, world);
            Disc(new Vector3(0f, 0.04f, 0f), 10f, Marble, world);

            BuildPavilion(gm, world);

            // Zona-zona
            var zonesRoot = new GameObject("Zones").transform;
            for (int i = 0; i < 5; i++)
            {
                float ang = i * 72f * Mathf.Deg2Rad;
                Vector3 dir = new Vector3(Mathf.Sin(ang), 0f, Mathf.Cos(ang));
                float r = i == 4 ? 24f : 18f;
                float dist = 60f + (r - 18f);
                Vector3 center = dir * dist;

                var zgo = new GameObject("Zona_" + (i + 1) + "_" + ZoneTitles[i]);
                zgo.transform.SetParent(zonesRoot, false);
                zgo.transform.position = center;
                Zone z;
                switch (i)
                {
                    case 0: z = zgo.AddComponent<SyahadatZone>(); break;
                    case 1: z = zgo.AddComponent<ShalatZone>(); break;
                    case 2: z = zgo.AddComponent<ZakatZone>(); break;
                    case 3: z = zgo.AddComponent<PuasaZone>(); break;
                    default: z = zgo.AddComponent<HajiZone>(); break;
                }
                z.index = i;
                z.title = ZoneTitles[i];
                z.color = ZoneColors[i];
                z.center = center;
                z.radius = r;
                z.outward = dir;
                z.right = Vector3.Cross(Vector3.up, dir);
                z.gatePos = center - dir * r;

                // Alas zona
                Disc(center + Vector3.up * 0.03f, r, Color.Lerp(ZoneColors[i], Sand, 0.65f), zgo.transform);

                // Jalan setapak dari plaza ke gerbang
                Vector3 a = dir * 17.5f, b = z.gatePos;
                Vector3 mid = (a + b) * 0.5f + Vector3.up * 0.025f;
                Prim(PrimitiveType.Cube, mid, new Vector3(4f, 0.03f, Vector3.Distance(a, b)), Sand, world, false, false,
                     Quaternion.LookRotation(dir));

                BuildGate(z, zgo.transform);
                z.BuildStatic();
                gm.zones.Add(z);
            }

            BuildTrees(gm, world);

            // Pemain
            var player = BuildPlayer();
            var rig = cam.gameObject.GetComponent<CameraRig>();
            if (rig == null) rig = cam.gameObject.AddComponent<CameraRig>();
            rig.target = player.transform;
            player.camT = cam.transform;
            cam.transform.position = new Vector3(0f, 12f, -40f);

            gm.player = player;
            gm.cam = rig;
            gm.viewCam = cam;
            gm.sun = sun;
            gm.Init();
        }

        static void BuildPavilion(GameManager gm, Transform world)
        {
            var root = new GameObject("Paviliun_Rukun_Islam").transform;
            root.SetParent(world, false);
            for (int i = 0; i < 5; i++)
            {
                float ang = i * 72f * Mathf.Deg2Rad;
                Vector3 p = new Vector3(Mathf.Sin(ang), 0f, Mathf.Cos(ang)) * 7f;
                Prim(PrimitiveType.Cube, p + Vector3.up * 0.25f, new Vector3(1.8f, 0.5f, 1.8f), Sand, root);
                var pillar = Prim(PrimitiveType.Cylinder, p + Vector3.up * 3.3f, new Vector3(1.1f, 2.8f, 1.1f), Marble, root);
                gm.pillars.Add(pillar.GetComponent<Renderer>());
                WorldLabel.Add(pillar, (i + 1) + ". " + ZoneTitles[i], Color.white, 3.6f, 35f, 18);
            }
            Disc(Vector3.up * 6.2f, 9f, Marble, root, false, 0.25f);
            Prim(PrimitiveType.Sphere, Vector3.up * 6.4f, new Vector3(10f, 6f, 10f), new Color(0.2f, 0.62f, 0.45f), root, false);
            Prim(PrimitiveType.Sphere, Vector3.up * 9.7f, Vector3.one * 0.8f, Gold, root, false, true);
            var plinth = Prim(PrimitiveType.Cube, Vector3.up * 0.6f, new Vector3(2.4f, 1.2f, 2.4f), Gold, root);
            WorldLabel.Add(plinth, "PAVILIUN RUKUN ISLAM\n<size=15>Nyalakan kelima tiangnya!</size>", WorldBuilder.Gold, 2.2f, 40f, 22);
        }

        static void BuildGate(Zone z, Transform parent)
        {
            Vector3 g = z.gatePos;
            Quaternion rot = Quaternion.LookRotation(z.outward);
            Color stone = Color.Lerp(z.color, Marble, 0.5f);
            Prim(PrimitiveType.Cube, g + z.right * 2.8f + Vector3.up * 2.5f, new Vector3(0.9f, 5f, 0.9f), stone, parent, true, false, rot);
            Prim(PrimitiveType.Cube, g - z.right * 2.8f + Vector3.up * 2.5f, new Vector3(0.9f, 5f, 0.9f), stone, parent, true, false, rot);
            Prim(PrimitiveType.Cube, g + Vector3.up * 5.3f, new Vector3(6.8f, 0.7f, 1.1f), stone, parent, true, false, rot);
            var beacon = Prim(PrimitiveType.Sphere, g + Vector3.up * 6.4f, Vector3.one * 1.3f, z.color, parent, false, true);
            z.beacon = beacon.GetComponent<Renderer>();
            WorldLabel.Add(beacon, "Rukun ke-" + (z.index + 1) + "\n<b>" + z.title + "</b>", Color.white, 1.6f, 90f, 22);
        }

        static void BuildTrees(GameManager gm, Transform world)
        {
            var root = new GameObject("Pepohonan").transform;
            root.SetParent(world, false);
            var oldState = Random.state;
            Random.InitState(1447);
            int placed = 0, tries = 0;
            while (placed < 80 && tries < 2000)
            {
                tries++;
                Vector2 c = Random.insideUnitCircle * 108f;
                Vector3 p = new Vector3(c.x, 0f, c.y);
                if (p.magnitude < 24f) continue;
                bool bad = false;
                foreach (var z in gm.zones)
                {
                    if (Vector3.Distance(p, z.center) < z.radius + 5f) { bad = true; break; }
                    if (DistToSegment(p, z.outward * 17f, z.gatePos) < 5f) { bad = true; break; }
                }
                if (bad) continue;
                float h = Random.Range(0.9f, 1.4f);
                Prim(PrimitiveType.Cylinder, p + Vector3.up * 1.2f * h, new Vector3(0.45f, 1.2f * h, 0.45f), new Color(0.45f, 0.3f, 0.18f), root);
                float s = Random.Range(2.4f, 3.6f);
                Color leaf = Color.Lerp(new Color(0.2f, 0.5f, 0.22f), new Color(0.35f, 0.62f, 0.28f), Random.value);
                Prim(PrimitiveType.Sphere, p + Vector3.up * (2.4f * h + s * 0.35f), Vector3.one * s, leaf, root, false);
                placed++;
            }
            Random.state = oldState;
        }

        static float DistToSegment(Vector3 p, Vector3 a, Vector3 b)
        {
            Vector3 ab = b - a;
            float t = Mathf.Clamp01(Vector3.Dot(p - a, ab) / Mathf.Max(0.0001f, ab.sqrMagnitude));
            return Vector3.Distance(p, a + ab * t);
        }

        static PlayerController BuildPlayer()
        {
            var go = new GameObject("Pemain");
            go.transform.position = new Vector3(0f, 0.2f, -14f);
            var cc = go.AddComponent<CharacterController>();
            cc.height = 1.8f; cc.radius = 0.4f; cc.center = new Vector3(0f, 0.9f, 0f);
            var pc = go.AddComponent<PlayerController>();
            Transform t = go.transform;
            Vector3 b = t.position;

            var body = Prim(PrimitiveType.Capsule, b + Vector3.up * 0.8f, new Vector3(0.8f, 0.8f, 0.8f), pc.robeColor, t, false);
            pc.robe = body.GetComponent<Renderer>();
            Prim(PrimitiveType.Cylinder, b + Vector3.up * 0.95f, new Vector3(0.83f, 0.05f, 0.83f), Gold, t, false);
            Prim(PrimitiveType.Sphere, b + Vector3.up * 1.72f, Vector3.one * 0.52f, new Color(0.92f, 0.76f, 0.6f), t, false);
            Prim(PrimitiveType.Cylinder, b + Vector3.up * 1.95f, new Vector3(0.44f, 0.08f, 0.44f), new Color(0.08f, 0.08f, 0.1f), t, false);
            Prim(PrimitiveType.Sphere, b + new Vector3(0.1f, 1.76f, 0.23f), Vector3.one * 0.07f, Color.black, t, false);
            Prim(PrimitiveType.Sphere, b + new Vector3(-0.1f, 1.76f, 0.23f), Vector3.one * 0.07f, Color.black, t, false);
            return pc;
        }
    }
}
