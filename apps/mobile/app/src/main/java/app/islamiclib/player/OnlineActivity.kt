package app.islamiclib.player

import android.app.Activity
import android.os.Bundle
import android.webkit.WebView
import android.webkit.WebViewClient

/**
 * In-app window for the IslamicLib website ("Online Library"): streaming,
 * sign-in, library, Qur'an — and recordings saved for offline listening
 * inside the website itself (its IndexedDB lives in this WebView profile).
 * The offline media library in [MainActivity] does not need this window.
 */
class OnlineActivity : Activity() {
    private lateinit var webView: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.webViewClient = WebViewClient()
        val url = intent.getStringExtra("url") ?: BuildConfig.SITE_URL
        webView.loadUrl(url)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
