using UnityEngine;

namespace RukunIslam
{
    /// <summary>Kamera orang-ketiga: seret mouse untuk memutar, scroll untuk zoom.</summary>
    public class CameraRig : MonoBehaviour
    {
        public Transform target;
        public float yaw = 0f, pitch = 22f, distance = 10f;

        void LateUpdate()
        {
            if (target == null) return;
            var gm = GameManager.I;
            bool title = gm != null && gm.state == GState.Title;
            bool can = gm == null || gm.Playing;

            if (title)
            {
                yaw += 8f * Time.deltaTime;
            }
            else if (can)
            {
                Vector2 d = RIInput.LookDelta();
                yaw += d.x * 3f;
                pitch = Mathf.Clamp(pitch - d.y * 2f, 5f, 70f);
                distance = Mathf.Clamp(distance - RIInput.Scroll() * 1.5f, 5f, 22f);
                yaw += RIInput.virtualLook * 100f * Time.deltaTime;
            }

            float dist = title ? 30f : distance;
            float pit = title ? 18f : pitch;
            Vector3 focus = (title ? Vector3.zero : target.position) + Vector3.up * (title ? 4f : 1.6f);
            Quaternion r = Quaternion.Euler(pit, yaw, 0f);
            Vector3 want = focus - r * Vector3.forward * dist;
            transform.position = Vector3.Lerp(transform.position, want, 1f - Mathf.Exp(-10f * Time.deltaTime));
            transform.LookAt(focus);
        }
    }
}
