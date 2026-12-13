package com.cdmzone.observer

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class BankNotificationService : NotificationListenerService() {
    private val allowedPackages = setOf(
        "com.google.android.apps.nbu.paisa.user", // GPay
        "com.phonepe.app",
        "com.phonepe.app.business",
        "net.one97.paytm",
        "com.paytm.merchants",
        "in.org.npci.upiapp", // BHIM
        "com.whatsapp"
    )

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (!ApiClient.isPaired(applicationContext)) return
        val pkg = sbn.packageName ?: return
        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: ""
        val combined = "$title: $text".trim()
        val lower = combined.lowercase()

        val isFinancialApp = allowedPackages.contains(pkg) || lower.contains("credited") || lower.contains("upi")
        if (isFinancialApp && (lower.contains("received") || lower.contains("credited") || lower.contains("paid you"))) {
            ApiClient.sendObservation(applicationContext, "android_notif", pkg, combined)
        }
    }
}
