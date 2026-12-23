package com.found34.relay;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Bridge between the Relay web app and the floating overlay service.
 *
 * JS:
 *   RelayOverlay.show({ signedText, spokenText, status })
 *   RelayOverlay.update({ ... })
 *   RelayOverlay.hide()
 *   RelayOverlay.checkPermission() / requestPermission()
 *   RelayOverlay.addListener('overlayEvent', ({ event }) => ...)
 */
@CapacitorPlugin(name = "RelayOverlay")
public class RelayOverlayPlugin extends Plugin implements RelayOverlayService.Listener {

    @Override
    public void load() {
        RelayOverlayService.setListener(this);
    }

    @Override
    protected void handleOnDestroy() {
        RelayOverlayService.setListener(null);
        super.handleOnDestroy();
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", Settings.canDrawOverlays(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Settings.canDrawOverlays(getContext())) {
            checkPermission(call);
            return;
        }
        Intent intent = new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + getContext().getPackageName()));
        startActivityForResult(call, intent, "permissionResult");
    }

    @ActivityCallback
    private void permissionResult(PluginCall call, ActivityResult result) {
        checkPermission(call);
    }

    @PluginMethod
    public void show(PluginCall call) {
        if (!Settings.canDrawOverlays(getContext())) {
            call.reject("Overlay permission not granted", "PERMISSION_DENIED");
            return;
        }
        Intent intent = new Intent(getContext(), RelayOverlayService.class)
                .setAction(RelayOverlayService.ACTION_SHOW)
                .putExtra(RelayOverlayService.EXTRA_SIGNED, call.getString("signedText", ""))
                .putExtra(RelayOverlayService.EXTRA_SPOKEN, call.getString("spokenText", ""))
                .putExtra(RelayOverlayService.EXTRA_STATUS, call.getString("status", ""));
        ContextCompat.startForegroundService(getContext(), intent);
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        Intent intent = new Intent(getContext(), RelayOverlayService.class)
                .setAction(RelayOverlayService.ACTION_UPDATE)
                .putExtra(RelayOverlayService.EXTRA_SIGNED, call.getString("signedText", ""))
                .putExtra(RelayOverlayService.EXTRA_SPOKEN, call.getString("spokenText", ""))
                .putExtra(RelayOverlayService.EXTRA_STATUS, call.getString("status", ""));
        getContext().startService(intent);
        call.resolve();
    }

    @PluginMethod
    public void hide(PluginCall call) {
        getContext().stopService(new Intent(getContext(), RelayOverlayService.class));
        call.resolve();
    }

    @Override
    public void onOverlayEvent(String event) {
        JSObject data = new JSObject();
        data.put("event", event);
        notifyListeners("overlayEvent", data);
    }
}
