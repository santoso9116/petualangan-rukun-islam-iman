using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace RukunIslam
{
    /// <summary>
    /// Pembuat material berwarna dari material dasar (dibuat oleh menu Setup di Editor
    /// agar shader-nya ikut ter-include di build WebGL). Mendukung Built-in & URP.
    /// </summary>
    public static class RIMat
    {
        static Material baseM, glowM;
        static readonly Dictionary<long, Material> cache = new Dictionary<long, Material>();

        public static void Init(Material b, Material g)
        {
            cache.Clear();
            baseM = b != null ? b : Fallback(false);
            glowM = g != null ? g : Fallback(true);
        }

        static Material Fallback(bool glow)
        {
            Shader s = null;
            if (GraphicsSettings.currentRenderPipeline != null) s = Shader.Find("Universal Render Pipeline/Lit");
            if (s == null) s = Shader.Find("Standard");
            if (s == null) s = Shader.Find("Diffuse");
            var m = new Material(s);
            if (glow) m.EnableKeyword("_EMISSION");
            return m;
        }

        public static Material Get(Color c, bool glow = false)
        {
            if (baseM == null) Init(null, null);
            Color32 k = c;
            long key = ((long)k.r << 25) | ((long)k.g << 17) | ((long)k.b << 9) | ((long)k.a << 1) | (glow ? 1L : 0L);
            Material m;
            if (cache.TryGetValue(key, out m) && m != null) return m;

            m = new Material(glow ? glowM : baseM);
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", c);
            if (m.HasProperty("_Color")) m.SetColor("_Color", c);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", 0.25f);
            if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", 0.25f);
            if (glow)
            {
                m.EnableKeyword("_EMISSION");
                if (m.HasProperty("_EmissionColor")) m.SetColor("_EmissionColor", c * 1.6f);
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            }
            cache[key] = m;
            return m;
        }
    }
}
