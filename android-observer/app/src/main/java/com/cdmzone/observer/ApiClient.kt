package com.cdmzone.observer

import android.content.Context
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

object ApiClient {
    private val executor = Executors.newSingleThreadExecutor()
    private const val PREFS = "cdmzone_observer_prefs"

    fun savePairing(
        context: Context,
        gatewayUrl: String,
        deviceId: String,
        deviceSecret: String,
        brandName: String
    ) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("gateway_url", gatewayUrl.trimEnd('/'))
            .putString("device_id", deviceId)
            .putString("device_secret", deviceSecret)
            .putString("brand_name", brandName)
            .apply()
    }

    fun getBrandName(context: Context): String? {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("brand_name", null)
    }

    fun isPaired(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return !prefs.getString("device_id", null).isNullOrBlank() &&
            !prefs.getString("device_secret", null).isNullOrBlank()
    }

    fun sendHeartbeat(context: Context, onDone: (Boolean, String) -> Unit) {
        val body = JSONObject().apply {
            put("type", "heartbeat")
            put("app_version", "1.0.0")
        }
        postSigned(context, body, onDone)
    }

    fun sendObservation(
        context: Context,
        source: String,
        sender: String,
        rawMessage: String
    ) {
        val body = JSONObject().apply {
            put("type", "observation")
            put("source", source)
            put("sender", sender)
            put("raw_message", rawMessage)
            put("app_version", "1.0.0")
        }
        postSigned(context, body) { _, _ -> }
    }

    private fun postSigned(
        context: Context,
        payload: JSONObject,
        onDone: (Boolean, String) -> Unit
    ) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val gatewayUrl = prefs.getString("gateway_url", null) ?: return onDone(false, "Not paired")
        val deviceId = prefs.getString("device_id", null) ?: return onDone(false, "Not paired")
        val secret = prefs.getString("device_secret", null) ?: return onDone(false, "Not paired")

        executor.execute {
            try {
                val timestamp = System.currentTimeMillis().toString()
                val rawBody = payload.toString()
                val signature = hmacSha256(secret, "$timestamp.$rawBody")

                val url = URL("$gatewayUrl/api/v1/observers/ingest")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 8000
                    readTimeout = 8000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("X-Device-Id", deviceId)
                    setRequestProperty("X-Timestamp", timestamp)
                    setRequestProperty("X-Signature", signature)
                }

                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(rawBody) }
                val code = conn.responseCode
                onDone(code in 200..299, "HTTP $code")
            } catch (e: Exception) {
                onDone(false, e.message ?: "Network error")
            }
        }
    }

    private fun hmacSha256(secret: String, data: String): String {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(secret.toByteArray(Charsets.UTF_8), "HmacSHA256"))
        return mac.doFinal(data.toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it) }
    }
}
