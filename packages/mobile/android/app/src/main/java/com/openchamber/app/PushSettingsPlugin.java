package com.openchamber.app;

import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.FirebaseApp;

/** Says whether this build can receive pushes, and opens the Android settings where the user controls how they alert. */
@CapacitorPlugin(name = "PushSettings")
public class PushSettingsPlugin extends Plugin {

    @PluginMethod
    public void open(PluginCall call) {
        try {
            getActivity().startActivity(settingsIntent(getContext(), SealedPushMessagingService.CHANNEL_ID));
            call.resolve();
        } catch (ActivityNotFoundException | SecurityException error) {
            call.reject(error.getMessage());
        }
    }

    /**
     * A build without a Firebase client for its package has no FirebaseApp, and
     * PushNotifications.register() ends the app there, so the web layer asks first.
     */
    @PluginMethod
    public void available(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", !FirebaseApp.getApps(getContext()).isEmpty());
        call.resolve(result);
    }

    /**
     * The channel exists only after the first push, and Android closes the
     * channel page at once when it is missing, so the app's page opens instead.
     */
    static Intent settingsIntent(Context context, String channelId) {
        String packageName = context.getPackageName();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null));
        }
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null || manager.getNotificationChannel(channelId) == null) {
            return new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, packageName);
        }
        return new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            .putExtra(Settings.EXTRA_CHANNEL_ID, channelId);
    }
}
