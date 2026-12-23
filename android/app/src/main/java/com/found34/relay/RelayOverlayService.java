package com.found34.relay;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.app.NotificationCompat;

/**
 * Floating Relay captions over other apps.
 *
 * A draggable bubble expands into a card with the latest signed and spoken
 * text plus hold-to-sign controls. The card reports presses back to the
 * Capacitor plugin, which forwards them to the web app as overlayEvent.
 */
public class RelayOverlayService extends Service {

    public static final String ACTION_SHOW = "com.found34.relay.overlay.SHOW";
    public static final String ACTION_UPDATE = "com.found34.relay.overlay.UPDATE";
    public static final String EXTRA_SIGNED = "signedText";
    public static final String EXTRA_SPOKEN = "spokenText";
    public static final String EXTRA_STATUS = "status";

    private static final String CHANNEL_ID = "relay_overlay";
    private static final int NOTIFICATION_ID = 7401;

    public interface Listener {
        void onOverlayEvent(String event);
    }

    private static Listener listener;

    public static void setListener(Listener value) {
        listener = value;
    }

    private WindowManager windowManager;
    private WindowManager.LayoutParams params;
    private FrameLayout root;
    private TextView bubble;
    private LinearLayout card;
    private TextView signedView;
    private TextView spokenView;
    private TextView statusView;
    private boolean expanded = false;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        startForeground(NOTIFICATION_ID, buildNotification());
        buildViews();
        addOverlay();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null &&
                (ACTION_SHOW.equals(intent.getAction()) || ACTION_UPDATE.equals(intent.getAction()))) {
            applyText(
                    intent.getStringExtra(EXTRA_SIGNED),
                    intent.getStringExtra(EXTRA_SPOKEN),
                    intent.getStringExtra(EXTRA_STATUS));
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (root != null) {
            try {
                windowManager.removeView(root);
            } catch (Exception ignored) {
                // already detached
            }
            root = null;
        }
        listener = null;
    }

    // ------------------------------------------------------------------ views

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void buildViews() {
        root = new FrameLayout(this);

        bubble = new TextView(this);
        bubble.setText("R");
        bubble.setTextColor(Color.parseColor("#241800"));
        bubble.setTextSize(20);
        bubble.setGravity(Gravity.CENTER);
        GradientDrawable bubbleBg = new GradientDrawable();
        bubbleBg.setShape(GradientDrawable.OVAL);
        bubbleBg.setColor(Color.parseColor("#FFCF5C"));
        bubble.setBackground(bubbleBg);
        root.addView(bubble, new FrameLayout.LayoutParams(dp(56), dp(56)));
        bubble.setOnTouchListener(new DragTouchListener());

        card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setCornerRadius(dp(16));
        cardBg.setColor(Color.parseColor("#0A0F1E"));
        cardBg.setStroke(dp(1), Color.parseColor("#263356"));
        card.setBackground(cardBg);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        card.setVisibility(View.GONE);
        root.addView(card, new FrameLayout.LayoutParams(dp(300), FrameLayout.LayoutParams.WRAP_CONTENT));

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        TextView title = new TextView(this);
        title.setText("Relay");
        title.setTextColor(Color.parseColor("#9AA8C7"));
        title.setTextSize(12);
        title.setTypeface(null, Typeface.BOLD);
        header.addView(title, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));

        statusView = new TextView(this);
        statusView.setTextColor(Color.parseColor("#9AA8C7"));
        statusView.setTextSize(11);
        header.addView(statusView);

        Button collapse = smallButton("\u2013");
        collapse.setOnClickListener(v -> toggleExpanded());
        header.addView(collapse);

        Button close = smallButton("\u00d7");
        close.setOnClickListener(v -> stopSelf());
        header.addView(close);

        card.addView(header);

        signedView = new TextView(this);
        signedView.setTextColor(Color.WHITE);
        signedView.setTextSize(20);
        signedView.setPadding(0, dp(8), 0, dp(6));
        signedView.setText("Waiting...");
        card.addView(signedView);

        spokenView = new TextView(this);
        spokenView.setTextColor(Color.parseColor("#5EEAD4"));
        spokenView.setTextSize(13);
        card.addView(spokenView);

        Button sign = new Button(this);
        sign.setText("Hold to sign");
        sign.setTextColor(Color.parseColor("#241800"));
        sign.setAllCaps(false);
        GradientDrawable signBg = new GradientDrawable();
        signBg.setCornerRadius(dp(12));
        signBg.setColor(Color.parseColor("#FFCF5C"));
        sign.setBackground(signBg);
        LinearLayout.LayoutParams signParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        signParams.topMargin = dp(8);
        card.addView(sign, signParams);
        sign.setOnTouchListener((v, event) -> {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    v.setPressed(true);
                    emit("signStart");
                    return true;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    v.setPressed(false);
                    emit("signStop");
                    return true;
                default:
                    return false;
            }
        });
    }

    private Button smallButton(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setTextSize(14);
        button.setMinWidth(0);
        button.setMinimumWidth(0);
        button.setMinHeight(0);
        button.setMinimumHeight(0);
        button.setPadding(dp(8), 0, dp(8), 0);
        button.setBackgroundColor(Color.TRANSPARENT);
        button.setTextColor(Color.parseColor("#9AA8C7"));
        return button;
    }

    private void addOverlay() {
        params = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.START;
        params.x = dp(16);
        params.y = dp(160);
        windowManager.addView(root, params);
    }

    private void toggleExpanded() {
        expanded = !expanded;
        bubble.setVisibility(expanded ? View.GONE : View.VISIBLE);
        card.setVisibility(expanded ? View.VISIBLE : View.GONE);
        if (expanded) {
            int screenWidth = getResources().getDisplayMetrics().widthPixels;
            int maxX = Math.max(0, screenWidth - dp(320));
            params.x = Math.min(params.x, maxX);
            windowManager.updateViewLayout(root, params);
        }
    }

    private void applyText(String signed, String spoken, String status) {
        if (signedView == null) return;
        if (signed != null) signedView.setText(signed.isEmpty() ? "Waiting..." : signed);
        if (spoken != null) spokenView.setText(spoken);
        if (status != null) statusView.setText(status);
    }

    private void emit(String event) {
        if (listener != null) listener.onOverlayEvent(event);
    }

    // ----------------------------------------------------------- notification

    private Notification buildNotification() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "Relay overlay", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pending = PendingIntent.getActivity(
                this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setContentTitle("Relay overlay")
                .setContentText("Floating captions are on")
                .setContentIntent(pending)
                .setOngoing(true)
                .build();
    }

    // ------------------------------------------------------------------- drag

    private class DragTouchListener implements View.OnTouchListener {
        private int startX;
        private int startY;
        private float touchX;
        private float touchY;
        private boolean moved;

        @Override
        public boolean onTouch(View v, MotionEvent event) {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    startX = params.x;
                    startY = params.y;
                    touchX = event.getRawX();
                    touchY = event.getRawY();
                    moved = false;
                    return true;
                case MotionEvent.ACTION_MOVE:
                    int dx = Math.round(event.getRawX() - touchX);
                    int dy = Math.round(event.getRawY() - touchY);
                    if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) moved = true;
                    params.x = startX + dx;
                    params.y = startY + dy;
                    windowManager.updateViewLayout(root, params);
                    return true;
                case MotionEvent.ACTION_UP:
                    if (!moved) toggleExpanded();
                    return true;
                default:
                    return false;
            }
        }
    }
}
