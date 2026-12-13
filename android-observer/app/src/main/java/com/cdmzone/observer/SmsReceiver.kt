package com.cdmzone.observer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        if (!ApiClient.isPaired(context)) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (messages.isNullOrEmpty()) return

        val sender = messages[0].originatingAddress ?: "UNKNOWN"
        val body = messages.joinToString("") { it.messageBody ?: "" }
        val lower = body.lowercase()

        if (lower.contains("credited") || lower.contains("received") || lower.contains("upi")) {
            ApiClient.sendObservation(context, "android_sms", sender, body)
        }
    }
}
