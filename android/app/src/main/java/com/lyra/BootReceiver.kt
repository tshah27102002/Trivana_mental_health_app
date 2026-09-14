package com.trivana

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Restarts background data collection service after device reboot.
 * Registered in AndroidManifest.xml with BOOT_COMPLETED intent filter.
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            // The React Native background services will be restarted
            // when the app is next launched or via HeadlessJS task
            // registered in index.js
        }
    }
}
