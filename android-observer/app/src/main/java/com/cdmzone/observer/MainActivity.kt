package com.cdmzone.observer

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var statusText: TextView

    private val qrLauncher = registerForActivityResult(ScanContract()) { result ->
        if (result.contents != null) {
            try {
                val json = JSONObject(result.contents)
                ApiClient.savePairing(
                    this,
                    json.getString("gateway_url"),
                    json.getString("device_id"),
                    json.getString("device_secret"),
                    json.optString("brand_name", "CDM Zone Merchant")
                )
                refreshStatus()
                Toast.makeText(this, "Paired successfully!", Toast.LENGTH_LONG).show()
            } catch (e: Exception) {
                Toast.makeText(this, "Invalid Pairing QR", Toast.LENGTH_LONG).show()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 64, 48, 48)
        }

        val title = TextView(this).apply {
            text = "CDM Zone Bank Observer (Read-Only)"
            textSize = 20f
        }
        statusText = TextView(this).apply {
            textSize = 14f
            setPadding(0, 24, 0, 32)
        }

        val btnScan = Button(this).apply {
            text = "1. Scan Dashboard Pairing QR"
            setOnClickListener {
                val opts = ScanOptions().apply {
                    setPrompt("Scan Pairing QR from pg.cdmzone.in")
                    setBeepEnabled(true)
                }
                qrLauncher.launch(opts)
            }
        }

        val btnSmsPerm = Button(this).apply {
            text = "2. Grant Read-Only SMS & Camera Permissions"
            setOnClickListener {
                ActivityCompat.requestPermissions(
                    this@MainActivity,
                    arrayOf(Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS, Manifest.permission.CAMERA),
                    101
                )
            }
        }

        val btnNotifAccess = Button(this).apply {
            text = "3. Enable Notification Reader Access"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
            }
        }

        val btnHeartbeat = Button(this).apply {
            text = "4. Test Connection (Send Heartbeat)"
            setOnClickListener {
                ApiClient.sendHeartbeat(this@MainActivity) { ok, msg ->
                    runOnUiThread {
                        Toast.makeText(
                            this@MainActivity,
                            if (ok) "Connected to CDM Zone PG!" else "Failed: $msg",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
            }
        }

        layout.addView(title)
        layout.addView(statusText)
        layout.addView(btnScan)
        layout.addView(btnSmsPerm)
        layout.addView(btnNotifAccess)
        layout.addView(btnHeartbeat)

        setContentView(layout)
        refreshStatus()
    }

    private fun refreshStatus() {
        val paired = ApiClient.isPaired(this)
        val brand = ApiClient.getBrandName(this) ?: "None"
        val hasSms = ContextCompat.checkSelfPermission(this, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED
        statusText.text = "Paired: $paired ($brand)\nSMS Read-Only Permission: $hasSms"
    }
}
