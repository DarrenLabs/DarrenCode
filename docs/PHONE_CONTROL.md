# Phone Control (computer use)

Darren decision 27 Dec 2026: accessibility primary, he pauses Play
Protect to install. Off by default.

Setup: gear menu > Phone Control > Grant accessibility (enable
DarrenCode) > Allow phone control > Self-check. Stop ends session
and deletes the MCP token.

Claude tools (`phone` MCP, seeded): phone_current_app, phone_ui_tree,
phone_screenshot, phone_tap, phone_tap_element, phone_swipe,
phone_pinch, phone_type, phone_key, phone_open_app, phone_shell
(allowlist), phone_wait. Tree first, screenshot when tree is thin.
Send/payment/delete/install return needs_confirmation; ask Darren,
retry confirmed=true. Banking/wallet/authenticator/password-manager
packages refused. Password fields refused. Audit log local only.

Fallback: allowlisted shell via Shizuku, then wireless ADB pairing
from Background Survival. Secure windows screenshot blank; lock
screen and biometric cannot be bypassed.
