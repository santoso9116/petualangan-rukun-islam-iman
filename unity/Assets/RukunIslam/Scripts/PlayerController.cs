using UnityEngine;

namespace RukunIslam
{
    [RequireComponent(typeof(CharacterController))]
    public class PlayerController : MonoBehaviour
    {
        public float walkSpeed = 6f, runSpeed = 10f;
        public Transform camT;
        public Renderer robe;
        public Color robeColor = new Color(0.1f, 0.55f, 0.5f);
        public Vector3 spawnPoint = new Vector3(0f, 0.2f, -14f);

        CharacterController cc;
        float vy;

        void Awake() { cc = GetComponent<CharacterController>(); }

        void Update()
        {
            var gm = GameManager.I;
            bool can = gm == null || gm.Playing;
            Vector2 mv = can ? RIInput.Move() : Vector2.zero;

            Vector3 fwd = Vector3.forward;
            if (camT != null)
            {
                fwd = Vector3.ProjectOnPlane(camT.forward, Vector3.up);
                if (fwd.sqrMagnitude < 0.001f) fwd = transform.forward;
                fwd.Normalize();
            }
            Vector3 right = Vector3.Cross(Vector3.up, fwd);
            Vector3 dir = fwd * mv.y + right * mv.x;

            float sp = RIInput.Run() ? runSpeed : walkSpeed;
            if (dir.sqrMagnitude > 0.01f)
                transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(dir), 12f * Time.deltaTime);

            vy = cc.isGrounded ? -2f : vy - 20f * Time.deltaTime;
            cc.Move((dir * sp + Vector3.up * vy) * Time.deltaTime);

            // Batas dunia & pengaman jatuh
            Vector3 p = transform.position;
            Vector2 flat = new Vector2(p.x, p.z);
            if (flat.magnitude > 115f)
            {
                flat = flat.normalized * 115f;
                Teleport(new Vector3(flat.x, p.y, flat.y));
            }
            if (p.y < -10f) Teleport(spawnPoint);
        }

        public void Teleport(Vector3 pos)
        {
            cc.enabled = false;
            transform.position = pos;
            cc.enabled = true;
        }

        /// <summary>Ganti pakaian menjadi kain ihram putih saat misi Haji.</summary>
        public void SetIhram(bool on)
        {
            if (robe != null) robe.sharedMaterial = RIMat.Get(on ? new Color(0.97f, 0.97f, 0.95f) : robeColor);
        }
    }
}
