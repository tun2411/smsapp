package io.ionic.starter;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.telephony.SmsManager;
import android.telephony.SubscriptionInfo;
import android.telephony.SubscriptionManager;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;

@CapacitorPlugin(name = "AndroidSMS")
public class AndroidSMSPlugin extends Plugin {

    private static final int PERMISSION_REQUEST_CODE = 100;

    @PluginMethod
    public void send(PluginCall call) {
        String phone = call.getString("phone");
        String message = call.getString("message");
        Integer simSlot = call.getInt("simSlot");

        if (phone == null || message == null) {
            call.reject("Phone number and message are required");
            return;
        }

        if (simSlot == null) {
            simSlot = 0; // Default to SIM 1
        }

        // Kiểm tra quyền SEND_SMS
        if (ContextCompat.checkSelfPermission(getContext(),
                Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            call.reject("SEND_SMS permission not granted");
            return;
        }

        try {
            SmsManager smsManager;

            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.LOLLIPOP_MR1) {
                // Lấy subscription ID từ SIM slot
                SubscriptionManager subscriptionManager = (SubscriptionManager) getContext()
                        .getSystemService(getContext().TELEPHONY_SUBSCRIPTION_SERVICE);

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

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "SMS sent successfully");
            call.resolve(ret);

        } catch (Exception e) {
            call.reject("Failed to send SMS: " + e.getMessage());
        }
    }

    @PluginMethod
    public void hasPermission(PluginCall call) {
        boolean hasPermission = ContextCompat.checkSelfPermission(
                getContext(),
                Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED;

        JSObject ret = new JSObject();
        ret.put("hasPermission", hasPermission);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(),
                Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {

            ActivityCompat.requestPermissions(
                    getActivity(),
                    new String[] { Manifest.permission.SEND_SMS },
                    PERMISSION_REQUEST_CODE);

            // Note: Thực tế cần handle callback, ở đây đơn giản hóa
            JSObject ret = new JSObject();
            ret.put("granted", false);
            ret.put("message", "Permission request sent");
            call.resolve(ret);
        } else {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
        }
    }
}
