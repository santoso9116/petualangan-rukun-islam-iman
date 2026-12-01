using UnityEngine;

namespace RukunIslam
{
    /// <summary>
    /// Dasar untuk setiap zona misi. Koordinat lokal: x = kanan, z = menjauh dari plaza.
    /// </summary>
    public abstract class Zone : MonoBehaviour
    {
        public int index;
        public string title;
        public Color color;
        public Vector3 center;
        public float radius = 18f;
        public Vector3 outward = Vector3.forward;
        public Vector3 right = Vector3.right;
        public Vector3 gatePos;
        public Renderer beacon;

        public bool Active { get; private set; }
        protected Transform dyn;
        protected GameManager gm { get { return GameManager.I; } }
        protected Vector3 PlayerPos { get { return gm.player.transform.position; } }
        protected Quaternion Facing { get { return Quaternion.LookRotation(outward); } }

        public abstract string IntroBody { get; }
        public abstract string Dalil { get; }
        public abstract string Mission { get; }
        public abstract string Objective { get; }
        public abstract string CompletionBody { get; }

        public virtual void BuildStatic() { }
        protected abstract void OnBegin();
        protected abstract void Tick(float dt);
        protected virtual void OnCleanup() { }

        public void Begin()
        {
            Active = true;
            NewDyn();
            OnBegin();
        }

        public void Abort()
        {
            OnCleanup();
            Cleanup();
        }

        protected void Finish()
        {
            OnCleanup();
            Cleanup();
            gm.OnZoneObjectiveDone(this);
        }

        /// <summary>Ulangi misi dari awal (mis. setelah gagal).</summary>
        protected void Restart()
        {
            OnCleanup();
            if (dyn != null) Destroy(dyn.gameObject);
            NewDyn();
            OnBegin();
        }

        void NewDyn()
        {
            dyn = new GameObject(title + "_Misi").transform;
            dyn.SetParent(transform, false);
        }

        void Cleanup()
        {
            Active = false;
            if (dyn != null) Destroy(dyn.gameObject);
            dyn = null;
        }

        void Update()
        {
            if (Active && gm != null && gm.state == GState.InZone) Tick(Time.deltaTime);
        }

        // ------------------------------------------------------------- helpers
        public static float FlatDist(Vector3 a, Vector3 b)
        {
            a.y = 0f; b.y = 0f;
            return Vector3.Distance(a, b);
        }

        protected Vector3 Local(float x, float z, float y = 0f)
        {
            return center + right * x + outward * z + Vector3.up * y;
        }

        protected Vector3 Polar(float deg, float r)
        {
            return center + Quaternion.Euler(0f, deg, 0f) * outward * r;
        }

        /// <summary>Orb bercahaya yang melayang, dengan label opsional.</summary>
        protected GameObject Orb(Vector3 groundPos, Color c, string label, float size = 1.1f)
        {
            var go = WorldBuilder.Prim(PrimitiveType.Sphere, groundPos + Vector3.up * 1.3f, Vector3.one * size, c, dyn, false, true);
            go.AddComponent<Bobber>();
            if (!string.IsNullOrEmpty(label)) WorldLabel.Add(go, label, Color.white, 1.1f, 40f, 20);
            return go;
        }

        /// <summary>Lingkaran penanda tujuan di tanah.</summary>
        protected GameObject Marker(Vector3 groundPos, float r, Color c)
        {
            return WorldBuilder.Disc(new Vector3(groundPos.x, 0.09f, groundPos.z), r, c, dyn, true, 0.03f);
        }

        protected static void Shuffle<T>(T[] a)
        {
            for (int i = a.Length - 1; i > 0; i--)
            {
                int j = Random.Range(0, i + 1);
                T t = a[i]; a[i] = a[j]; a[j] = t;
            }
        }
    }
}
