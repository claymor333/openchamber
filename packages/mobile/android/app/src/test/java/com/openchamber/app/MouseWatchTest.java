package com.openchamber.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import android.view.InputDevice;
import android.view.MotionEvent;
import org.junit.Test;

public class MouseWatchTest {

    private static final int ENTER = MotionEvent.ACTION_HOVER_ENTER;
    private static final int MOVE = MotionEvent.ACTION_HOVER_MOVE;
    private static final int EXIT = MotionEvent.ACTION_HOVER_EXIT;
    private static final MouseWatch.Region EDGE = new MouseWatch.Region(1, Double.NEGATIVE_INFINITY, 31, 98);
    private static final MouseWatch.Region LIST = new MouseWatch.Region(2, Double.NEGATIVE_INFINITY, 558, 98);

    private final MouseWatch watch = new MouseWatch();

    private String hover(int action, float x, float y) {
        return watch.hover(action, InputDevice.SOURCE_MOUSE, MotionEvent.TOOL_TYPE_MOUSE, 0, x, y);
    }

    @Test
    public void aMouseIsReportedOnceWhenItEntersAndOnceWhenItLeaves() {
        watch.watch(EDGE);
        assertEquals("over", hover(ENTER, 10, 400));
        assertNull(hover(MOVE, 0, 401));
        assertNull(hover(MOVE, 31, 900));
        assertEquals("out", hover(MOVE, 32, 900));
        assertNull(hover(MOVE, 700, 900));
        assertEquals("over", hover(MOVE, 5, 98));
        assertEquals("out", hover(MOVE, 5, 97));
    }

    @Test
    public void aMouseThatLeavesTheWindowIsOut() {
        watch.watch(LIST);
        assertEquals("over", hover(MOVE, 0, 400));
        assertEquals("out", hover(EXIT, 0, 400));
        assertEquals("over", hover(ENTER, 0, 400));
    }

    @Test
    public void aTrackpadCountsAsAMouse() {
        watch.watch(EDGE);
        assertEquals("over", watch.hover(MOVE, InputDevice.SOURCE_MOUSE, MotionEvent.TOOL_TYPE_FINGER, 0, 5, 400));
    }

    @Test
    public void aFingerAStylusAndTouchExplorationSayNothing() {
        watch.watch(EDGE);
        assertNull(watch.hover(MOVE, InputDevice.SOURCE_TOUCHSCREEN, MotionEvent.TOOL_TYPE_FINGER, 0, 5, 400));
        assertNull(watch.hover(MOVE, InputDevice.SOURCE_STYLUS, MotionEvent.TOOL_TYPE_STYLUS, 0, 5, 400));
        assertNull(watch.hover(MOVE, InputDevice.SOURCE_TOUCHSCREEN | InputDevice.SOURCE_STYLUS, MotionEvent.TOOL_TYPE_STYLUS, 0, 5, 400));
        assertNull(watch.hover(MOVE, InputDevice.SOURCE_MOUSE, MotionEvent.TOOL_TYPE_STYLUS, 0, 5, 400));
        assertNull(watch.hover(EXIT, InputDevice.SOURCE_TOUCHSCREEN, MotionEvent.TOOL_TYPE_FINGER, 0, 5, 400));
        assertNull(watch.press(InputDevice.SOURCE_TOUCHSCREEN, MotionEvent.TOOL_TYPE_FINGER, 5, 400));
    }

    @Test
    public void aMouseWithAPressedButtonDoesNotEnter() {
        watch.watch(EDGE);
        assertNull(watch.hover(MOVE, InputDevice.SOURCE_MOUSE, MotionEvent.TOOL_TYPE_MOUSE, MotionEvent.BUTTON_PRIMARY, 5, 400));
    }

    @Test
    public void aClickIsNotTakenForLeaving() {
        watch.watch(LIST);
        assertEquals("over", hover(MOVE, 200, 400));
        assertEquals("out", hover(EXIT, 200, 400));
        assertEquals("press", watch.press(InputDevice.SOURCE_MOUSE, MotionEvent.TOOL_TYPE_MOUSE, 200, 400));
        assertEquals("over", hover(ENTER, 200, 400));
    }

    @Test
    public void aButtonReleasedOutsideAfterAPressInsideIsOut() {
        watch.watch(LIST);
        hover(MOVE, 200, 400);
        hover(EXIT, 200, 400);
        watch.press(InputDevice.SOURCE_MOUSE, MotionEvent.TOOL_TYPE_MOUSE, 200, 400);
        assertEquals("out", hover(ENTER, 900, 400));
    }

    @Test
    public void aPressOutsideTheRegionSaysNothing() {
        watch.watch(LIST);
        assertNull(watch.press(InputDevice.SOURCE_MOUSE, MotionEvent.TOOL_TYPE_MOUSE, 900, 400));
    }

    @Test
    public void aMouseThatAlreadyLeftTheNewRegionIsReportedAtOnce() {
        watch.watch(EDGE);
        hover(MOVE, 5, 400);
        hover(MOVE, 900, 400);
        assertEquals("out", watch.watch(LIST));
        assertNull(hover(MOVE, 901, 400));
    }

    @Test
    public void aMouseStillInsideTheNewRegionWaitsForItsNextMove() {
        watch.watch(LIST);
        hover(MOVE, 5, 400);
        assertNull(watch.watch(EDGE));
        assertEquals("over", hover(MOVE, 6, 400));
    }

    @Test
    public void aMouseGoneFromTheWindowIsOutOfTheNewRegion() {
        watch.watch(EDGE);
        hover(MOVE, 5, 400);
        hover(EXIT, 0, 400);
        assertEquals("out", watch.watch(LIST));
    }

    @Test
    public void theMouseIsRememberedWhileOneRegionIsReplacedByAnother() {
        watch.watch(EDGE);
        hover(MOVE, 5, 400);
        watch.stop(1);
        assertNull(hover(MOVE, 900, 400));
        assertEquals("out", watch.watch(LIST));
    }

    @Test
    public void aLateStopOfAnOlderRegionKeepsTheNewOne() {
        watch.watch(EDGE);
        watch.watch(LIST);
        watch.stop(1);
        assertEquals("over", hover(MOVE, 200, 400));
        watch.stop(2);
        assertNull(hover(MOVE, 900, 400));
    }

    @Test
    public void nothingIsReportedWithoutARegion() {
        assertNull(hover(MOVE, 5, 400));
        assertNull(hover(EXIT, 5, 400));
        assertNull(watch.press(InputDevice.SOURCE_MOUSE, MotionEvent.TOOL_TYPE_MOUSE, 5, 400));
    }

    @Test
    public void aRegionAtTheRightEdgeWorksTheSameWay() {
        watch.watch(new MouseWatch.Region(3, 2529, Double.POSITIVE_INFINITY, 98));
        assertEquals("over", hover(MOVE, 2559, 400));
        assertEquals("out", hover(MOVE, 2528, 400));
    }
}
