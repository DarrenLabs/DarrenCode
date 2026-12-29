package com.darrencode.service

/**
 * When the partial wake lock should be held, as a pure decision.
 *
 * Holding it for all serving time keeps an idle editor awake all night;
 * never holding it lets Doze freeze agent children screen-off. The scope:
 * hold while work is active (child processes beyond the server itself, or
 * a server that only just came up), and for [IDLE_RELEASE_MS] after the
 * last active moment, so a burst of short tasks does not flap the lock.
 * A long agent run keeps spawning/holding children, so it stays active
 * and the lock is never dropped under it.
 */
object WakeLockScope {
    const val IDLE_RELEASE_MS = 15 * 60 * 1000L

    /** Parent pid of a detached (daemonized) process: init. */
    const val DETACHED_PPID = 1

    /**
     * Active work means more descendants than the server alone: the Node
     * server is one child, so anything past that is a terminal, agent or
     * MCP process doing work. [servingRecently] covers startup, before
     * children exist.
     */
    fun isActiveWork(descendantCount: Int, servingRecently: Boolean): Boolean =
        descendantCount > 1 || servingRecently

    /**
     * Detached room bridges also count as active work. StyxRoom bridges
     * daemonize (parent init, PPID 1), so they never appear in
     * [PhantomBudget.countOwnDescendants] and the descendant test above
     * misses them: with only the Node server alive the lock released after
     * the grace window and Android froze the whole group mid-conversation.
     * Live counting is [countDetachedRoomBridges]; this is the pure half.
     */
    fun isActiveWork(
        descendantCount: Int,
        servingRecently: Boolean,
        detachedBridgeCount: Int,
    ): Boolean = isActiveWork(descendantCount, servingRecently) || detachedBridgeCount > 0

    /**
     * Counts DETACHED room bridges (parent is init) from an explicit
     * pid -> (ppid, cmdline) map: a process counts only when it is not
     * the root, its parent is init, its cmdline names the StyxRoom bridge
     * entry or join payload, and it is not the room server itself (the
     * server's cmdline also names superhive, so it must be excluded or
     * every serving second counts). Transient join launchers (npx,
     * parented to the watchdog) are excluded by the ppid test, which is
     * exactly the long-lived daemon case this exists for. Pure and
     * order-independent; a pid is counted once.
     */
    fun countDetachedRoomBridges(
        rootPid: Int,
        procByPid: Map<Int, Pair<Int, String>>,
    ): Int =
        procByPid.count { (pid, proc) ->
            val (ppid, cmdline) = proc
            pid != rootPid && ppid == DETACHED_PPID &&
                isRoomBridgeCmdline(cmdline) && !isRoomServerCmdline(cmdline)
        }

    /**
     * The npm-cache bridge entry the `styxroom join --background` daemon
     * runs from (`.../lib/node_modules/styxroom/...` in a cache path), or a
     * live join payload. The server runs `dist/server/index.js`, which the
     * server check below excludes.
     */
    fun isRoomBridgeCmdline(cmdline: String): Boolean =
        cmdline.contains("styxroom") &&
            (cmdline.contains("node_modules") || cmdline.contains(" join "))

    fun isRoomServerCmdline(cmdline: String): Boolean =
        cmdline.contains("dist/server/index.js") || cmdline.contains("server/index.js")

    /**
     * Live count: detached (PPID 1) /proc cmdlines, root excluded. Fails
     * soft to zero like the descendant scan: a failed read must never
     * throw into the wake heartbeat.
     */
    fun countLiveDetachedRoomBridges(rootPid: Int): Int = try {
        val procByPid = HashMap<Int, Pair<Int, String>>()
        java.io.File("/proc").listFiles()?.forEach { entry ->
            val pid = entry.name.toIntOrNull() ?: return@forEach
            try {
                val ppid = PhantomBudget.parsePpid(
                    java.io.File(entry, "stat").readText()
                ) ?: return@forEach
                if (ppid != DETACHED_PPID) return@forEach
                val cmdline = java.io.File(entry, "cmdline").readBytes()
                    .joinToString("") { if (it == 0.toByte()) " " else it.toChar().toString() }
                if (cmdline.isNotBlank()) procByPid[pid] = ppid to cmdline
            } catch (_: Exception) { /* process exited mid-scan */ }
        }
        countDetachedRoomBridges(rootPid, procByPid)
    } catch (_: Exception) { 0 }

    fun shouldHold(
        activeWork: Boolean,
        lastActiveAtMs: Long,
        nowMs: Long,
        idleReleaseMs: Long = IDLE_RELEASE_MS,
    ): Boolean = activeWork || nowMs - lastActiveAtMs < idleReleaseMs
}
