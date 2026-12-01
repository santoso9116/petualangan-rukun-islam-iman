using UnityEngine;
#if ENABLE_INPUT_SYSTEM && !ENABLE_LEGACY_INPUT_MANAGER
using UnityEngine.InputSystem;
#endif

namespace RukunIslam
{
    /// <summary>
    /// Abstraksi input: bekerja dengan Input Manager lama MAUPUN Input System baru,
    /// ditambah kontrol sentuh virtual (diisi oleh GameManager lewat tombol di layar).
    /// </summary>
    public static class RIInput
    {
        public static Vector2 virtualMove;
        public static float virtualLook;

        public static Vector2 Move()
        {
            Vector2 v = Vector2.zero;
#if ENABLE_LEGACY_INPUT_MANAGER
            if (Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow)) v.y += 1;
            if (Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.DownArrow)) v.y -= 1;
            if (Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow)) v.x += 1;
            if (Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow)) v.x -= 1;
#elif ENABLE_INPUT_SYSTEM
            var k = Keyboard.current;
            if (k != null)
            {
                if (k.wKey.isPressed || k.upArrowKey.isPressed) v.y += 1;
                if (k.sKey.isPressed || k.downArrowKey.isPressed) v.y -= 1;
                if (k.dKey.isPressed || k.rightArrowKey.isPressed) v.x += 1;
                if (k.aKey.isPressed || k.leftArrowKey.isPressed) v.x -= 1;
            }
#endif
            v += virtualMove;
            return Vector2.ClampMagnitude(v, 1f);
        }

        public static bool Run()
        {
#if ENABLE_LEGACY_INPUT_MANAGER
            return Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift);
#elif ENABLE_INPUT_SYSTEM
            var k = Keyboard.current;
            return k != null && (k.leftShiftKey.isPressed || k.rightShiftKey.isPressed);
#else
            return false;
#endif
        }

        public static bool InteractDown()
        {
#if ENABLE_LEGACY_INPUT_MANAGER
            return Input.GetKeyDown(KeyCode.E) || Input.GetKeyDown(KeyCode.Return);
#elif ENABLE_INPUT_SYSTEM
            var k = Keyboard.current;
            return k != null && (k.eKey.wasPressedThisFrame || k.enterKey.wasPressedThisFrame);
#else
            return false;
#endif
        }

        public static bool CancelDown()
        {
#if ENABLE_LEGACY_INPUT_MANAGER
            return Input.GetKeyDown(KeyCode.Escape);
#elif ENABLE_INPUT_SYSTEM
            var k = Keyboard.current;
            return k != null && k.escapeKey.wasPressedThisFrame;
#else
            return false;
#endif
        }

        /// <summary>Delta mouse saat tombol mouse ditahan (untuk memutar kamera).</summary>
        public static Vector2 LookDelta()
        {
            if (GUIUtility.hotControl != 0) return Vector2.zero; // sedang menekan tombol UI
#if ENABLE_LEGACY_INPUT_MANAGER
            if (Input.GetMouseButton(0) || Input.GetMouseButton(1))
                return new Vector2(Input.GetAxis("Mouse X"), Input.GetAxis("Mouse Y"));
            return Vector2.zero;
#elif ENABLE_INPUT_SYSTEM
            var m = Mouse.current;
            if (m != null && (m.leftButton.isPressed || m.rightButton.isPressed))
                return m.delta.ReadValue() * 0.08f;
            return Vector2.zero;
#else
            return Vector2.zero;
#endif
        }

        public static float Scroll()
        {
#if ENABLE_LEGACY_INPUT_MANAGER
            return Input.mouseScrollDelta.y;
#elif ENABLE_INPUT_SYSTEM
            var m = Mouse.current;
            return m != null ? m.scroll.ReadValue().y / 120f : 0f;
#else
            return 0f;
#endif
        }
    }
}
