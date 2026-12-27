#!/usr/bin/env python3
"""Keep the installable surface free of Play Protect hard-block triggers.

On 21 Dec 2026 Play Protect hard-blocked the sideloaded APK ("App blocked
to protect your device ... sensitive data ... identity theft or financial
fraud", only a Got it button, no Install anyway) because it declared an
AccessibilityService for auto-read pairing. Least-flag scoping did not
help; the declaration itself triggers the block. The service was removed
and pairing is manual in-app code entry over mDNS.

Explicit decision recorded 27 Dec 2026: Darren ordered accessibility
for phone computer use ("Just grant accessibility i will handle that
playprotect on pause"). Exactly one service is allowed:
.service.PhoneAccessibilityService. Play Protect must be paused by
Darren to install builds containing it. Everything else in the class
stays refused:

  * no other AccessibilityService / BIND_ACCESSIBILITY_SERVICE
  * no notification listener / BIND_NOTIFICATION_LISTENER_SERVICE
  * no SMS, call-log, contacts, QUERY_ALL_PACKAGES,
    REQUEST_INSTALL_PACKAGES, SYSTEM_ALERT_WINDOW or
    MANAGE_EXTERNAL_STORAGE permissions
"""
import pathlib, sys
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
NS = "{http://schemas.android.com/apk/res/android}"
MANIFEST = ROOT / "android/app/src/main/AndroidManifest.xml"
root = ET.parse(MANIFEST).getroot()
failures = []

for svc in root.iter("service"):
    name = svc.get(f"{NS}name", "")
    perm = svc.get(f"{NS}permission", "")
    if perm == "android.permission.BIND_ACCESSIBILITY_SERVICE" \
            and name != ".service.PhoneAccessibilityService":
        failures.append(f"accessibility service declared: {name}")
    if perm == "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE":
        failures.append(f"notification listener declared: {name}")
    for action in svc.iter("action"):
        a = action.get(f"{NS}name", "")
        if a == "android.service.notification.NotificationListenerService" or (
                a == "android.accessibilityservice.AccessibilityService"
                and name != ".service.PhoneAccessibilityService"):
            failures.append(f"sensitive service action declared: {a} ({name})")

FORBIDDEN = {
    "android.permission.READ_SMS", "android.permission.RECEIVE_SMS",
    "android.permission.SEND_SMS", "android.permission.READ_CALL_LOG",
    "android.permission.READ_CONTACTS", "android.permission.QUERY_ALL_PACKAGES",
    "android.permission.REQUEST_INSTALL_PACKAGES",
    "android.permission.SYSTEM_ALERT_WINDOW",
    "android.permission.MANAGE_EXTERNAL_STORAGE",
    "android.permission.BIND_ACCESSIBILITY_SERVICE",
    "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE",
}
for perm in root.iter("uses-permission"):
    name = perm.get(f"{NS}name", "")
    if name in FORBIDDEN:
        failures.append(f"forbidden permission declared: {name}")

if failures:
    print("FAIL installer surface:")
    for f in failures: print(f"  - {f}")
    sys.exit(1)
print("ok      only PhoneAccessibilityService (Darren 27 Dec decision); "
      "no notification listener or sensitive-data permission")
