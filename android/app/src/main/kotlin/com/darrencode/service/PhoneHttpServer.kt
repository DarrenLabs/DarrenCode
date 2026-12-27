package com.darrencode.service

import android.content.Context
import android.content.Intent
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.ServerSocket
import kotlin.concurrent.thread

/**
 * Localhost-only tool bridge for the phone MCP server. Per-session
 * token header, session must be allowed in the Phone Control card,
 * denylist + confirm gate enforced here, every call audited.
 * Shizuku / wireless-ADB shell are the fallback for allowlisted shell.
 */
object PhoneHttpServer {
    @Volatile private var running = false

    fun start(context: Context) {
        if (running) return
        running = true
        val app = context.applicationContext
        thread(isDaemon = true, name = "phone-http") {
            try {
                ServerSocket(PhoneControl.PORT, 8, InetAddress.getByName("127.0.0.1")).use { server ->
                    while (running) {
                        val socket = server.accept()
                        thread(isDaemon = true) {
                            try { handle(app, socket) } catch (_: Exception) {}
                            try { socket.close() } catch (_: Exception) {}
                        }
                    }
                }
            } catch (_: Exception) { running = false }
        }
    }

    private fun handle(context: Context, socket: java.net.Socket) {
        val reader = BufferedReader(InputStreamReader(socket.getInputStream()))
        val requestLine = reader.readLine() ?: return
        var token: String? = null; var length = 0
        while (true) {
            val line = reader.readLine() ?: break
            if (line.isEmpty()) break
            val lower = line.lowercase()
            if (lower.startsWith("x-phone-token:")) token = line.substringAfter(":").trim()
            if (lower.startsWith("content-length:")) length = line.substringAfter(":").trim().toIntOrNull() ?: 0
        }
        val body = CharArray(length.coerceIn(0, 1_000_000))
        if (length > 0) reader.read(body, 0, body.size)
        val out = socket.getOutputStream()
        fun reply(code: Int, json: JSONObject) {
            val bytes = json.toString().toByteArray()
            out.write("HTTP/1.1 $code OK\r\nContent-Type: application/json\r\nContent-Length: ${bytes.size}\r\nConnection: close\r\n\r\n".toByteArray())
            out.write(bytes); out.flush()
        }
        if (!requestLine.startsWith("POST /tool")) { reply(404, err("not found")); return }
        if (!PhoneControl.validToken(context, token)) {
            reply(403, err("phone control is off or token invalid; Darren taps Allow in Phone Control")); return
        }
        val req = try { JSONObject(String(body)) } catch (_: Exception) { reply(400, err("bad json")); return }
        val tool = req.optString("tool")
        val args = req.optJSONObject("args") ?: JSONObject()
        reply(200, execute(context, tool, args))
    }

    private fun err(msg: String) = JSONObject().put("ok", false).put("error", msg)
    private fun ok(extra: JSONObject = JSONObject()) = extra.put("ok", true)

    private fun execute(context: Context, tool: String, args: JSONObject): JSONObject {
        val svc = PhoneAccessibilityService.instance
        val pkg = svc?.currentPackage() ?: ""
        PhoneControl.audit(context, tool, args.optString("text", args.optString("command", "")).take(80))
        if (tool != "phone_current_app" && PhoneControl.isDeniedPackage(pkg)) {
            return err("blocked app ($pkg): banking/wallet/authenticator screens are Darren-only")
        }
        val confirmed = args.optBoolean("confirmed", false)
        fun confirmGate(target: String?): JSONObject? =
            if (!confirmed && PhoneControl.needsConfirm(tool, target))
                err("needs_confirmation: ask Darren, then retry with confirmed=true ($target)")
            else null

        return when (tool) {
            "phone_current_app" -> ok(JSONObject().put("package", pkg)
                .put("accessibility", svc != null).put("enabled", PhoneControl.isEnabled(context)))
            "phone_ui_tree" -> svc?.let { ok(it.treeJson()) }
                ?: err("accessibility not granted; open Phone Control and grant it")
            "phone_screenshot" -> {
                val shot = svc?.screenshotBase64()
                if (shot == null) err("screenshot failed (secure window or accessibility off)")
                else ok(JSONObject().put("image_base64_jpeg", shot).put("package", pkg))
            }
            "phone_tap" -> {
                confirmGate(args.optString("label"))?.let { return it }
                val s = svc ?: return err("accessibility not granted")
                ok(JSONObject().put("tapped",
                    s.tap(args.optDouble("x").toFloat(), args.optDouble("y").toFloat(),
                        args.optLong("durationMs", 60))))
            }
            "phone_tap_element" -> {
                val q = args.optString("text", args.optString("resourceId"))
                confirmGate(q)?.let { return it }
                val s = svc ?: return err("accessibility not granted")
                ok(JSONObject().put("tapped", s.clickElement(q)))
            }
            "phone_swipe" -> {
                val s = svc ?: return err("accessibility not granted")
                ok(JSONObject().put("swiped", s.swipe(
                    args.optDouble("x1").toFloat(), args.optDouble("y1").toFloat(),
                    args.optDouble("x2").toFloat(), args.optDouble("y2").toFloat(),
                    args.optLong("durationMs", 300))))
            }
            "phone_pinch" -> {
                val s = svc ?: return err("accessibility not granted")
                ok(JSONObject().put("pinched", s.pinch(
                    args.optDouble("cx").toFloat(), args.optDouble("cy").toFloat(),
                    args.optDouble("startDist", 400.0).toFloat(),
                    args.optDouble("endDist", 120.0).toFloat())))
            }
            "phone_type" -> {
                val s = svc ?: return err("accessibility not granted")
                val e = s.typeText(args.optString("text"))
                if (e == null) ok() else err(e)
            }
            "phone_key" -> {
                val s = svc ?: return err("accessibility not granted")
                ok(JSONObject().put("pressed", s.global(args.optString("key", "back"))))
            }
            "phone_open_app" -> {
                val target = args.optString("package")
                if (PhoneControl.isDeniedPackage(target)) return err("blocked app: $target")
                val intent = context.packageManager.getLaunchIntentForPackage(target)
                    ?: return err("app not found: $target")
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent); ok()
            }
            "phone_shell" -> {
                val cmd = args.optString("command")
                if (!PhoneControl.shellAllowed(cmd)) return err("shell command not allowlisted: $cmd")
                val outText = ShizukuSurvival.shell(cmd)
                    ?: WirelessAdb.shell(context, cmd)
                    ?: return err("no privileged shell (start Shizuku or pair wireless ADB in Background Survival)")
                ok(JSONObject().put("output", outText.take(8000)))
            }
            "phone_wait" -> {
                val want = args.optString("text"); val timeout = args.optLong("timeoutMs", 10000)
                val deadline = System.currentTimeMillis() + timeout.coerceIn(0, 60000)
                var found = false
                while (System.currentTimeMillis() < deadline) {
                    val tree = svc?.treeJson()?.toString() ?: ""
                    if (want.isBlank() || tree.contains(want, ignoreCase = true)) { found = true; break }
                    Thread.sleep(400)
                }
                ok(JSONObject().put("found", found))
            }
            else -> err("unknown tool: $tool")
        }
    }
}
