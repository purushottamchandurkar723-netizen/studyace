package com.padhlo.app

import android.app.Activity
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.graphics.Color
import android.view.Gravity

class ApkDownloadActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#FFF7ED"))
            setPadding(64, 64, 64, 64)
        }

        val title = TextView(this).apply {
            text = "Padhlo Native APK"
            textSize = 24f
            setTextColor(Color.parseColor("#9a3412"))
            gravity = Gravity.CENTER
        }

        val subtitle = TextView(this).apply {
            text = "Native Android APK wrapper package configured with Kotlin and Capacitor SDK."
            textSize = 14f
            setTextColor(Color.parseColor("#431407"))
            gravity = Gravity.CENTER
            setPadding(0, 24, 0, 48)
        }

        val button = Button(this).apply {
            text = "Download Padhlo v1.0.0 APK"
            setBackgroundColor(Color.parseColor("#ea580c"))
            setTextColor(Color.parseColor("#ffffff"))
            setPadding(32, 24, 32, 24)
            setOnClickListener {
                // Trigger APK download simulation in native webview
            }
        }

        layout.addView(title)
        layout.addView(subtitle)
        layout.addView(button)
        setContentView(layout)
    }
}
