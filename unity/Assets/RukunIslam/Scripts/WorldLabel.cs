using System.Collections.Generic;
using UnityEngine;

namespace RukunIslam
{
    /// <summary>Teks melayang di atas objek 3D (digambar oleh GameManager).</summary>
    public class WorldLabel : MonoBehaviour
    {
        public static readonly List<WorldLabel> All = new List<WorldLabel>();

        public string text;
        public Color color = Color.white;
        public float yOffset = 2f;
        public float maxDist = 45f;
        public int size = 20;

        void OnEnable() { All.Add(this); }
        void OnDisable() { All.Remove(this); }

        public static WorldLabel Add(GameObject go, string text, Color color, float yOffset, float maxDist = 45f, int size = 20)
        {
            var l = go.AddComponent<WorldLabel>();
            l.text = text; l.color = color; l.yOffset = yOffset; l.maxDist = maxDist; l.size = size;
            return l;
        }
    }

    /// <summary>Animasi melayang + berputar untuk orb/item.</summary>
    public class Bobber : MonoBehaviour
    {
        public float amp = 0.25f, speed = 2f, spin = 60f;
        Vector3 p0; float ph;

        void Start() { p0 = transform.localPosition; ph = Random.value * 6.28f; }

        void Update()
        {
            transform.localPosition = p0 + Vector3.up * Mathf.Sin(Time.time * speed + ph) * amp;
            transform.Rotate(0f, spin * Time.deltaTime, 0f, Space.World);
        }
    }
}
