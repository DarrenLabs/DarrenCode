package com.darrencode

import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import com.darrencode.service.PhoneAccessibilityService
import com.darrencode.service.PhoneControl
import com.darrencode.service.PhoneHttpServer

/**
 * Minimal Phone Control card: status, one Allow/Stop primary button,
 * grant-accessibility link, self-check, audit tail. OFF by default.
 * Darren decision 27 Dec 2026: accessibility primary, he pauses
 * Play Protect to install this build.
 */
class PhoneControlActivity : AppCompatActivity() {
    private lateinit var status: TextView
    private lateinit var primary: Button
    private lateinit var detail: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = (16 * resources.displayMetrics.density).toInt()
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setPadding(pad, pad, pad, pad)
        }
        val title = TextView(this).apply { text = getString(R.string.phone_title); textSize = 20f }
        status = TextView(this).apply { textSize = 16f; setPadding(0, pad, 0, 0) }
        val reason = TextView(this).apply {
            text = getString(R.string.phone_reason)
            textSize = 13f; alpha = 0.75f; setPadding(0, pad / 2, 0, 0)
        }
        primary = Button(this).apply {
            minHeight = (48 * resources.displayMetrics.density).toInt()
            setOnClickListener { toggle() }
        }
        val grant = Button(this).apply {
            text = getString(R.string.phone_grant)
            setOnClickListener {
                try { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }
                catch (_: Exception) { startActivity(Intent(Settings.ACTION_SETTINGS)) }
            }
        }
        val check = Button(this).apply {
            text = getString(R.string.phone_selfcheck)
            setOnClickListener { selfCheck() }
        }
        detail = TextView(this).apply { textSize = 12f; alpha = 0.8f; setPadding(0, pad, 0, 0) }
        root.addView(title); root.addView(status); root.addView(reason)
        root.addView(primary); root.addView(grant); root.addView(check); root.addView(detail)
        setContentView(ScrollView(this).apply { addView(root) })
        refresh()
    }

    override fun onResume() { super.onResume(); refresh() }

    private fun refresh() {
        val on = PhoneControl.isEnabled(this)
        val granted = PhoneAccessibilityService.isRunning()
        status.text = when {
            on && granted -> getString(R.string.phone_on)
            on -> getString(R.string.phone_on_ungranted)
            else -> getString(R.string.phone_off)
        }
        primary.text = getString(if (on) R.string.phone_stop else R.string.phone_allow)
        detail.text = getString(R.string.phone_detail,
            getString(if (granted) R.string.phone_granted else R.string.phone_not_granted),
            PhoneControl.auditTail(this, 20))
    }

    private fun toggle() {
        val on = !PhoneControl.isEnabled(this)
        PhoneControl.setEnabled(this, on)
        if (on) PhoneHttpServer.start(applicationContext)
        refresh()
    }

    private fun selfCheck() { detail.text = selfCheckText() }

    private fun selfCheckText(): String {
        val svc = PhoneAccessibilityService.instance
            ?: return getString(R.string.phone_check_ungranted)
        val tree = svc.treeJson()
        val shot = svc.screenshotBase64()
        val foreground = tree.optString("package")
        val nodeCount = tree.optJSONArray("nodes")?.length() ?: 0
        val shotText = if (shot != null) {
            getString(R.string.phone_shot_ok, shot.length / 1024)
        } else getString(R.string.phone_shot_fail)
        return getString(R.string.phone_check_ok, foreground, nodeCount, shotText)
    }
}
