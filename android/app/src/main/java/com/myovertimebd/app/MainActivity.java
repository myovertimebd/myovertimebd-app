package com.myovertimebd.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private int pendingQuickHours = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BackupExportPlugin.class);
        super.onCreate(savedInstanceState);
        captureQuickOtIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureQuickOtIntent(intent);
        dispatchPendingQuickOt();
    }

    @Override
    public void onResume() {
        super.onResume();
        dispatchPendingQuickOt();
    }

    private void captureQuickOtIntent(Intent intent) {
        if (intent == null) return;
        int hours = intent.getIntExtra("quick_ot_hours", 0);
        if (hours >= 1 && hours <= 12) {
            pendingQuickHours = hours;
            intent.removeExtra("quick_ot_hours");
        }
    }

    private void dispatchPendingQuickOt() {
        if (pendingQuickHours <= 0 || this.bridge == null) return;
        final WebView webView = this.bridge.getWebView();
        if (webView == null) return;
        final int hours = pendingQuickHours;
        pendingQuickHours = 0;
        webView.postDelayed(() -> webView.evaluateJavascript(
                "try{localStorage.setItem('my_ot_pending_quick_hours','" + hours + "');"
                + "window.dispatchEvent(new CustomEvent('myot-quick-ot',{detail:{hours:" + hours + "}}));}catch(e){}",
                null
        ), 650);
    }
}
