package com.trivana

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

/**
 * Required by Health Connect to show permissions rationale.
 * This activity is launched by Health Connect when the user needs
 * to understand why the app is requesting health permissions.
 */
class PermissionsRationaleActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Simply finish — the main app handles permission explanation
        finish()
    }
}
