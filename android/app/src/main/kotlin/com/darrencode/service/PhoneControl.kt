package com.darrencode.service

import android.content.Context
import androidx.core.content.edit
import java.io.File
import java.security.SecureRandom
import java.util.Base64

/**
 * Phone computer-use safety gate. Darren decision 27 Dec 2026:
 * "Just grant accessibility i will handle that playprotect on pause".
 * OFF by default; Darren taps Allow in Phone Control card. Every tool
 * call is audited locally. Banking/authenticator/password-manager
 * packages are refused. Send/payment/delete/install need confirmation.
 */
object PhoneControl {
    const val PORT = 20129
    private const val PREFS = "phone_control"
    private const val KEY_ENABLED = "enabled"
    private const val KEY_TOKEN = "token"

    val DENYLIST = listOf(
        "bank", "wallet", "authenticator", "password", "1password",
        "bitwarden", "lastpass", "keepass", "authy", "google.android.apps.authenticator",
        "pay", "dana", "ovo", "gopay", "shopeepay", "bca", "mandiri", "bri", "bni"
    )
    private val CONFIRM_WORDS = listOf(
        "send", "pay", "buy", "purchase", "delete", "remove", "install",
        "uninstall", "transfer", "confirm payment", "place order"
    )
    val SHELL_ALLOW = listOf(
        "pm list", "getprop", "wm size", "wm density", "settings get",
        "dumpsys window", "dumpsys activity top", "logcat -d", "am start", "cmd clipboard"
    )

    fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    fun isEnabled(c: Context) = prefs(c).getBoolean(KEY_ENABLED, false)

    fun setEnabled(c: Context, on: Boolean): String {
        val p = prefs(c)
        var token = p.getString(KEY_TOKEN, null)
        if (on && token.isNullOrBlank()) {
            val bytes = ByteArray(24); SecureRandom().nextBytes(bytes)
            token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
        }
        p.edit { putBoolean(KEY_ENABLED, on); putString(KEY_TOKEN, token) }
        // MCP bridge reads the token from home; never logged.
        try {
            val f = File(c.filesDir, "home/.claude/phone-token")
            f.parentFile?.mkdirs()
            if (on && token != null) { f.writeText(token); f.setReadable(false, false); f.setReadable(true, true) }
            else if (!on) f.delete()
        } catch (_: Exception) {}
        audit(c, if (on) "session_allow" else "session_stop", "")
        return token ?: ""
    }

    fun token(c: Context): String = prefs(c).getString(KEY_TOKEN, "") ?: ""
    fun validToken(c: Context, given: String?) =
        isEnabled(c) && !given.isNullOrBlank() && given == token(c)

    fun isDeniedPackage(pkg: String?): Boolean {
        if (pkg.isNullOrBlank()) return false
        val p = pkg.lowercase()
        return DENYLIST.any { p.contains(it) }
    }

    fun needsConfirm(action: String, targetText: String?): Boolean {
        val hay = (action + " " + (targetText ?: "")).lowercase()
        return CONFIRM_WORDS.any { hay.contains(it) }
    }

    fun shellAllowed(command: String): Boolean {
        val cmd = command.trim()
        if (cmd.contains(";") || cmd.contains("&&") || cmd.contains("|") || cmd.contains("`")) return false
        return SHELL_ALLOW.any { cmd == it || cmd.startsWith("$it ") }
    }

    fun audit(c: Context, action: String, detail: String) {
        try {
            val f = File(c.filesDir, "phone-control-audit.log")
            val safe = detail.replace("\n", " ").take(200)
            f.appendText("${System.currentTimeMillis()} $action $safe\n")
            if (f.length() > 512_000) {
                val lines = f.readLines().takeLast(500)
                f.writeText(lines.joinToString("\n") + "\n")
            }
        } catch (_: Exception) {}
    }

    fun auditTail(c: Context, n: Int = 50): String = try {
        File(c.filesDir, "phone-control-audit.log").readLines().takeLast(n).joinToString("\n")
    } catch (_: Exception) { "" }
}
