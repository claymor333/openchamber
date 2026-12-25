package com.openchamber.app;

import android.webkit.WebView;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Tells the page when a mouse enters or leaves a region of it. WebView gives the page no hover
 * while an accessibility service runs, so the page cannot see this itself (see DOCUMENTATION.md).
 */
@CapacitorPlugin(name = "MouseWatch")
public class MouseWatchPlugin extends Plugin {

    @PluginMethod
    public void watch(PluginCall call) {
        Integer id = call.getInt("id");
        Double top = call.getDouble("top");
        WebView webView = getBridge().getWebView();
        if (id == null || top == null || !(webView instanceof OpenChamberWebView)) {
            call.reject("id and top are required and the WebView must be OpenChamberWebView");
            return;
        }
        MouseWatch.Region region = new MouseWatch.Region(
            id,
            call.getDouble("left", Double.NEGATIVE_INFINITY),
            call.getDouble("right", Double.POSITIVE_INFINITY),
            top
        );
        getBridge().executeOnMainThread(() -> {
            ((OpenChamberWebView) webView).watchMouse(region, this::tellPage);
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Integer id = call.getInt("id");
        WebView webView = getBridge().getWebView();
        if (id == null || !(webView instanceof OpenChamberWebView)) {
            call.reject("id is required and the WebView must be OpenChamberWebView");
            return;
        }
        getBridge().executeOnMainThread(() -> {
            ((OpenChamberWebView) webView).stopWatchingMouse(id);
            call.resolve();
        });
    }

    private void tellPage(int id, String at) {
        JSObject event = new JSObject();
        event.put("id", id);
        event.put("at", at);
        notifyListeners("mouse", event);
    }
}
