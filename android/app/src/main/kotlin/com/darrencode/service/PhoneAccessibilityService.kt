package com.darrencode.service

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Bitmap
import android.graphics.Path
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.view.Display
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Accessibility primary route for phone computer use (Darren decision
 * 27 Dec 2026; he pauses Play Protect to install). Gestures, node
 * tree, element click, text set, global actions, screenshot API 30+.
 * All calls are gated by [PhoneControl] session + denylist in the
 * HTTP layer; this service only executes.
 */
class PhoneAccessibilityService : AccessibilityService() {
    companion object {
        @Volatile var instance: PhoneAccessibilityService? = null
        fun isRunning() = instance != null
    }

    override fun onServiceConnected() {
        instance = this
        PhoneHttpServer.start(applicationContext)
    }

    override fun onDestroy() { if (instance === this) instance = null; super.onDestroy() }
    override fun onInterrupt() {}
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {}

    fun currentPackage(): String = rootInActiveWindow?.packageName?.toString() ?: ""

    fun treeJson(maxNodes: Int = 400): JSONObject {
        val root = rootInActiveWindow
        val arr = JSONArray()
        var count = 0
        fun walk(node: AccessibilityNodeInfo?, depth: Int) {
            if (node == null || count >= maxNodes || depth > 24) return
            val bounds = Rect(); node.getBoundsInScreen(bounds)
            val text = node.text?.toString() ?: ""
            val desc = node.contentDescription?.toString() ?: ""
            if (text.isNotBlank() || desc.isNotBlank() || node.isClickable || node.isEditable) {
                count++
                arr.put(JSONObject()
                    .put("text", if (node.isPassword) "" else text)
                    .put("desc", desc)
                    .put("id", node.viewIdResourceName ?: "")
                    .put("class", node.className?.toString() ?: "")
                    .put("clickable", node.isClickable)
                    .put("editable", node.isEditable)
                    .put("password", node.isPassword)
                    .put("focused", node.isFocused)
                    .put("bounds", JSONArray(listOf(bounds.left, bounds.top, bounds.right, bounds.bottom))))
            }
            for (i in 0 until node.childCount) walk(node.getChild(i), depth + 1)
        }
        walk(root, 0)
        return JSONObject().put("package", currentPackage()).put("nodes", arr)
    }

    private fun gesture(path: Path, durationMs: Long): Boolean {
        val latch = CountDownLatch(1); var ok = false
        val stroke = GestureDescription.StrokeDescription(path, 0, durationMs.coerceIn(1, 5000))
        val dispatched = dispatchGesture(
            GestureDescription.Builder().addStroke(stroke).build(),
            object : GestureResultCallback() {
                override fun onCompleted(g: GestureDescription?) { ok = true; latch.countDown() }
                override fun onCancelled(g: GestureDescription?) { latch.countDown() }
            }, null)
        if (!dispatched) return false
        latch.await(6, TimeUnit.SECONDS)
        return ok
    }

    fun tap(x: Float, y: Float, durationMs: Long = 60): Boolean {
        val p = Path(); p.moveTo(x, y); p.lineTo(x + 1, y + 1)
        return gesture(p, durationMs)
    }

    fun swipe(x1: Float, y1: Float, x2: Float, y2: Float, durationMs: Long = 300): Boolean {
        val p = Path(); p.moveTo(x1, y1); p.lineTo(x2, y2)
        return gesture(p, durationMs)
    }

    fun pinch(cx: Float, cy: Float, startDist: Float, endDist: Float, durationMs: Long = 400): Boolean {
        val latch = CountDownLatch(1); var ok = false
        val p1 = Path(); p1.moveTo(cx - startDist / 2, cy); p1.lineTo(cx - endDist / 2, cy)
        val p2 = Path(); p2.moveTo(cx + startDist / 2, cy); p2.lineTo(cx + endDist / 2, cy)
        val g = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(p1, 0, durationMs))
            .addStroke(GestureDescription.StrokeDescription(p2, 0, durationMs)).build()
        if (!dispatchGesture(g, object : GestureResultCallback() {
                override fun onCompleted(gd: GestureDescription?) { ok = true; latch.countDown() }
                override fun onCancelled(gd: GestureDescription?) { latch.countDown() }
            }, null)) return false
        latch.await(6, TimeUnit.SECONDS); return ok
    }

    fun clickElement(query: String): Boolean {
        val root = rootInActiveWindow ?: return false
        fun find(node: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
            if (node == null) return null
            val hay = ((node.text?.toString() ?: "") + " " +
                (node.contentDescription?.toString() ?: "") + " " +
                (node.viewIdResourceName ?: "")).lowercase()
            if (hay.contains(query.lowercase())) {
                var n: AccessibilityNodeInfo? = node
                while (n != null && !n.isClickable) n = n.parent
                return n ?: node
            }
            for (i in 0 until node.childCount) find(node.getChild(i))?.let { return it }
            return null
        }
        val target = find(root) ?: return false
        if (target.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true
        val b = Rect(); target.getBoundsInScreen(b)
        return tap(b.centerX().toFloat(), b.centerY().toFloat())
    }

    /** Returns error string or null on success. Password fields refused. */
    fun typeText(text: String): String? {
        val root = rootInActiveWindow ?: return "no active window"
        fun findFocused(node: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
            if (node == null) return null
            if (node.isFocused && node.isEditable) return node
            for (i in 0 until node.childCount) findFocused(node.getChild(i))?.let { return it }
            return null
        }
        val field = findFocused(root) ?: return "no focused editable field; tap a text field first"
        if (field.isPassword) return "password field refused; Darren types credentials himself"
        val args = Bundle()
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
        return if (field.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)) null
        else "set text failed"
    }

    fun global(name: String): Boolean {
        return performGlobalAction(when (name.lowercase()) {
        "back" -> GLOBAL_ACTION_BACK
        "home" -> GLOBAL_ACTION_HOME
        "recents" -> GLOBAL_ACTION_RECENTS
        "notifications" -> GLOBAL_ACTION_NOTIFICATIONS
        "quick_settings" -> GLOBAL_ACTION_QUICK_SETTINGS
        "lock" -> if (Build.VERSION.SDK_INT >= 28) GLOBAL_ACTION_LOCK_SCREEN else GLOBAL_ACTION_HOME
        else -> return false
        })
    }

    /** JPEG base64 screenshot, downscaled to max width 720. Null on failure/secure window. */
    fun screenshotBase64(): String? {
        if (Build.VERSION.SDK_INT < 30) return null
        val latch = CountDownLatch(1); var result: String? = null
        takeScreenshot(Display.DEFAULT_DISPLAY, mainExecutor,
            object : TakeScreenshotCallback {
                override fun onSuccess(r: ScreenshotResult) {
                    try {
                        val hw = Bitmap.wrapHardwareBuffer(r.hardwareBuffer, r.colorSpace)
                        val bmp = hw?.copy(Bitmap.Config.ARGB_8888, false)
                        if (bmp != null) {
                            val scale = if (bmp.width > 720) 720f / bmp.width else 1f
                            val out = if (scale < 1f) Bitmap.createScaledBitmap(
                                bmp, 720, (bmp.height * scale).toInt(), true) else bmp
                            val baos = ByteArrayOutputStream()
                            out.compress(Bitmap.CompressFormat.JPEG, 70, baos)
                            result = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
                        }
                    } catch (_: Exception) {}
                    latch.countDown()
                }
                override fun onFailure(code: Int) { latch.countDown() }
            })
        latch.await(8, TimeUnit.SECONDS)
        return result
    }
}
