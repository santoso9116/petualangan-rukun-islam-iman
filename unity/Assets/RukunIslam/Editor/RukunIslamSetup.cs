using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace RukunIslam.EditorTools
{
    /// <summary>
    /// Menu: Rukun Islam ▸ 1. Setup Scene &amp; WebGL  — membuat material, scene, dan pengaturan WebGL.
    ///       Rukun Islam ▸ 2. Build WebGL             — mem-build ke folder Builds/WebGL.
    /// </summary>
    public static class RukunIslamSetup
    {
        const string Root = "Assets/RukunIslam";
        const string ScenePath = Root + "/Scenes/RukunIslam.unity";
        const string BuildDir = "Builds/WebGL";

        [MenuItem("Rukun Islam/1. Setup Scene & WebGL", false, 1)]
        public static void Setup()
        {
            EnsureFolder(Root, "Materials");
            EnsureFolder(Root, "Scenes");

            bool urp = GraphicsSettings.currentRenderPipeline != null;
            Shader lit = urp ? Shader.Find("Universal Render Pipeline/Lit") : Shader.Find("Standard");
            if (lit == null) lit = Shader.Find("Standard");

            var baseMat = MakeMat(Root + "/Materials/RI_Base.mat", lit, false);
            var glowMat = MakeMat(Root + "/Materials/RI_Glow.mat", lit, true);

            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);

#if UNITY_2023_1_OR_NEWER
            var light = Object.FindFirstObjectByType<Light>();
#else
            var light = Object.FindObjectOfType<Light>();
#endif
            if (light != null)
            {
                light.transform.rotation = Quaternion.Euler(50f, -30f, 0f);
                light.intensity = 1.1f;
                light.shadows = LightShadows.Soft;
                RenderSettings.sun = light;
            }

            // Kabut tipis (diatur di editor supaya varian shader kabut ikut ter-build)
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Exponential;
            RenderSettings.fogDensity = 0.004f;
            RenderSettings.fogColor = new Color(0.78f, 0.86f, 0.93f);

            var boot = new GameObject("RukunIslam_Bootstrap").AddComponent<RukunIslam.RIBootstrap>();
            boot.baseMaterial = baseMat;
            boot.glowMaterial = glowMat;
            boot.sun = light;
            boot.mainCamera = Camera.main;

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };

            // Pengaturan WebGL
            PlayerSettings.productName = "Petualangan Rukun Islam";
            PlayerSettings.companyName = "SentraOps";
            PlayerSettings.defaultWebScreenWidth = 1280;
            PlayerSettings.defaultWebScreenHeight = 720;
            PlayerSettings.runInBackground = true;
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
            PlayerSettings.WebGL.decompressionFallback = true; // bisa di-host di server mana pun tanpa header khusus
            PlayerSettings.WebGL.dataCaching = true;
            PlayerSettings.WebGL.nameFilesAsHashes = true; // aman di-cache lama oleh Nginx/CDN

            AssetDatabase.SaveAssets();
            EditorUtility.DisplayDialog("Rukun Islam",
                "Scene siap di:\n" + ScenePath + "\n\nTekan Play untuk mencoba, lalu gunakan menu\nRukun Islam ▸ 2. Build WebGL.", "OK");
        }

        [MenuItem("Rukun Islam/2. Build WebGL", false, 2)]
        public static void BuildWebGL()
        {
            if (!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL, BuildTarget.WebGL))
            {
                EditorUtility.DisplayDialog("Rukun Islam",
                    "Modul \"WebGL Build Support\" belum terpasang.\nBuka Unity Hub ▸ Installs ▸ (versi Unity ini) ▸ Add modules ▸ WebGL Build Support.", "OK");
                return;
            }
            if (!File.Exists(ScenePath)) Setup();

            var opts = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = BuildDir,
                target = BuildTarget.WebGL,
                targetGroup = BuildTargetGroup.WebGL,
                options = BuildOptions.None
            };
            var report = BuildPipeline.BuildPlayer(opts);
            if (report.summary.result == UnityEditor.Build.Reporting.BuildResult.Succeeded)
            {
                EditorUtility.RevealInFinder(BuildDir);
                EditorUtility.DisplayDialog("Rukun Islam",
                    "Build berhasil!\nFolder: " + Path.GetFullPath(BuildDir) +
                    "\n\nUnggah isi folder tersebut ke web server / itch.io / GitHub Pages.", "OK");
            }
            else
            {
                EditorUtility.DisplayDialog("Rukun Islam", "Build gagal: " + report.summary.result + ". Lihat Console untuk detail.", "OK");
            }
        }

        static Material MakeMat(string path, Shader shader, bool glow)
        {
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null)
            {
                m = new Material(shader);
                AssetDatabase.CreateAsset(m, path);
            }
            else m.shader = shader;

            m.color = Color.white;
            if (glow)
            {
                m.EnableKeyword("_EMISSION");
                if (m.HasProperty("_EmissionColor")) m.SetColor("_EmissionColor", Color.white);
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            }
            EditorUtility.SetDirty(m);
            return m;
        }

        static void EnsureFolder(string parent, string name)
        {
            if (!AssetDatabase.IsValidFolder(parent))
            {
                int i = parent.LastIndexOf('/');
                AssetDatabase.CreateFolder(parent.Substring(0, i), parent.Substring(i + 1));
            }
            if (!AssetDatabase.IsValidFolder(parent + "/" + name)) AssetDatabase.CreateFolder(parent, name);
        }
    }
}
