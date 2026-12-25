package com.openchamber.app;

import android.view.InputDevice;
import android.view.MotionEvent;

/**
 * Says when a mouse enters or leaves the one region the page watches, in view pixels. It never
 * takes an event: the WebView gets each of them as before.
 */
final class MouseWatch {

    static final String OVER = "over";
    static final String OUT = "out";
    static final String PRESS = "press";

    /** Reaches down to the bottom of the window. */
    static final class Region {
        final int id;
        private final double left;
        private final double right;
        private final double top;

        Region(int id, double left, double right, double top) {
            this.id = id;
            this.left = left;
            this.right = right;
            this.top = top;
        }

        private boolean contains(float x, float y) {
            return x >= left && x <= right && y >= top;
        }
    }

    private Region region;
    private String reported;
    private boolean inWindow;
    private float x;
    private float y;

    /** A mouse already outside gets no further event to leave with, so its report comes at once. */
    String watch(Region next) {
        region = next;
        reported = null;
        return inWindow && next.contains(x, y) ? null : report(OUT);
    }

    void stop(int id) {
        if (region != null && region.id == id) {
            region = null;
        }
    }

    Integer regionId() {
        return region == null ? null : region.id;
    }

    String hover(int action, int source, int toolType, int buttons, float atX, float atY) {
        if (!isMouse(source, toolType)) {
            return null;
        }
        if (action == MotionEvent.ACTION_HOVER_EXIT) {
            inWindow = false;
            return report(OUT);
        }
        if (buttons != 0 || (action != MotionEvent.ACTION_HOVER_ENTER && action != MotionEvent.ACTION_HOVER_MOVE)) {
            return null;
        }
        inWindow = true;
        x = atX;
        y = atY;
        return region == null ? null : report(region.contains(x, y) ? OVER : OUT);
    }

    /** Android ends the hover before each click, so the press is what tells a click from leaving. */
    String press(int source, int toolType, float atX, float atY) {
        return region != null && isMouse(source, toolType) && region.contains(atX, atY) ? report(PRESS) : null;
    }

    private String report(String at) {
        if (region == null || at.equals(reported)) {
            return null;
        }
        reported = at;
        return at;
    }

    /** A trackpad's pointer is a finger from the mouse source, and touch exploration is a finger from the touchscreen. */
    private static boolean isMouse(int source, int toolType) {
        if (toolType == MotionEvent.TOOL_TYPE_MOUSE) {
            return (source & InputDevice.SOURCE_CLASS_POINTER) != 0;
        }
        return toolType == MotionEvent.TOOL_TYPE_FINGER && source == InputDevice.SOURCE_MOUSE;
    }
}
