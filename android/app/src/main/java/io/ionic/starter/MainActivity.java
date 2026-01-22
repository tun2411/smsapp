package io.ionic.starter;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.telephony.SmsManager;
import android.telephony.SubscriptionInfo;
import android.telephony.SubscriptionManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Bridge;
import java.util.List;

public class MainActivity extends BridgeActivity {

    private static final int SEND_SMS_PERMISSION_CODE = 101;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Request SEND_SMS permission at startup
        requestSmsPermission();
    }

    @Override
    public void onStart() {
        super.onStart();

        // Inject JavaScript bridge
        Bridge bridge = this.getBridge();
        if (bridge != null) {
            WebView webView = bridge.getWebView();
            if (webView != null) {
                webView.addJavascriptInterface(new AndroidSMSBridge(), "AndroidSMSBridge");
            }
        }
    }

    /**
     * Request SEND_SMS permission
     */
    private void requestSmsPermission() {
        if (ContextCompat.checkSelfPermission(this,
                Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this,
                    new String[] { Manifest.permission.SEND_SMS },
                    SEND_SMS_PERMISSION_CODE);
        }
    }

    /**
     * JavaScript Bridge để gửi SMS
     */
    public class AndroidSMSBridge {

        @JavascriptInterface
        public void sendSMS(String phone, String message, int simSlot) {
            // Kiểm tra quyền
            if (ContextCompat.checkSelfPermission(MainActivity.this,
                    Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
                android.util.Log.e("AndroidSMSBridge", "SEND_SMS permission not granted");

                // Request permission again if not granted
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        requestSmsPermission();
                    }
                });
                return;
            }

            try {
                SmsManager smsManager;

                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.LOLLIPOP_MR1) {
                    SubscriptionManager subscriptionManager = (SubscriptionManager) getSystemService(
                            TELEPHONY_SUBSCRIPTION_SERVICE);

                    List<SubscriptionInfo> subscriptionInfoList = subscriptionManager.getActiveSubscriptionInfoList();

                    if (subscriptionInfoList != null && simSlot < subscriptionInfoList.size()) {
                        int subscriptionId = subscriptionInfoList.get(simSlot).getSubscriptionId();
                        smsManager = SmsManager.getSmsManagerForSubscriptionId(subscriptionId);
                    } else {
                        smsManager = SmsManager.getDefault();
                    }
                } else {
                    smsManager = SmsManager.getDefault();
                }

                // Gửi SMS
                smsManager.sendTextMessage(phone, null, message, null, null);
                android.util.Log.i("AndroidSMSBridge", "SMS sent successfully to " + phone);

            } catch (Exception e) {
                android.util.Log.e("AndroidSMSBridge", "Failed to send SMS: " + e.getMessage());
            }
        }
    }
}
