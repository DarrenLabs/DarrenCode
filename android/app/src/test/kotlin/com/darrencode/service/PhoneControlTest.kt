package com.darrencode.service

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

/** Phone computer-use safety gate: denylist, confirm words, shell allowlist. */
class PhoneControlTest {
    @Test fun bankingAndAuthenticatorPackagesDenied() {
        assertTrue(PhoneControl.isDeniedPackage("com.bca.mobile"))
        assertTrue(PhoneControl.isDeniedPackage("com.google.android.apps.authenticator2"))
        assertTrue(PhoneControl.isDeniedPackage("com.bitwarden"))
        assertFalse(PhoneControl.isDeniedPackage("com.whatsapp"))
        assertFalse(PhoneControl.isDeniedPackage(null))
    }

    @Test fun dangerousTargetsNeedConfirm() {
        assertTrue(PhoneControl.needsConfirm("phone_tap_element", "Send"))
        assertTrue(PhoneControl.needsConfirm("phone_tap_element", "Pay now"))
        assertTrue(PhoneControl.needsConfirm("phone_tap_element", "Delete chat"))
        assertFalse(PhoneControl.needsConfirm("phone_tap_element", "Search"))
    }

    @Test fun shellAllowlistOnly() {
        assertTrue(PhoneControl.shellAllowed("pm list packages"))
        assertTrue(PhoneControl.shellAllowed("getprop ro.build.version.sdk"))
        assertFalse(PhoneControl.shellAllowed("rm -rf /sdcard"))
        assertFalse(PhoneControl.shellAllowed("pm list; rm x"))
        assertFalse(PhoneControl.shellAllowed("settings put global x 1"))
    }
}
