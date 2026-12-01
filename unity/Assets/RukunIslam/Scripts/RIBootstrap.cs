using UnityEngine;

namespace RukunIslam
{
    /// <summary>
    /// Satu-satunya komponen yang perlu ada di scene. Saat Play, seluruh dunia,
    /// pemain, kamera, zona misi, dan UI dibangun dari kode.
    /// </summary>
    public class RIBootstrap : MonoBehaviour
    {
        public Material baseMaterial;
        public Material glowMaterial;
        public Light sun;
        public Camera mainCamera;

        void Awake()
        {
            RIMat.Init(baseMaterial, glowMaterial);

            if (sun == null) sun = FindSun();
            if (sun == null)
            {
                var lg = new GameObject("Directional Light");
                sun = lg.AddComponent<Light>();
                sun.type = LightType.Directional;
                sun.transform.rotation = Quaternion.Euler(50f, -30f, 0f);
            }
            sun.shadows = LightShadows.Soft;

            if (mainCamera == null) mainCamera = Camera.main;
            if (mainCamera == null)
            {
                var cg = new GameObject("Main Camera");
                cg.tag = "MainCamera";
                mainCamera = cg.AddComponent<Camera>();
                cg.AddComponent<AudioListener>();
            }

            var gm = new GameObject("GameManager").AddComponent<GameManager>();
            WorldBuilder.Build(gm, sun, mainCamera);
        }

        static Light FindSun()
        {
#if UNITY_2023_1_OR_NEWER
            var lights = Object.FindObjectsByType<Light>(FindObjectsSortMode.None);
#else
            var lights = Object.FindObjectsOfType<Light>();
#endif
            foreach (var l in lights) if (l.type == LightType.Directional) return l;
            return null;
        }
    }
}
