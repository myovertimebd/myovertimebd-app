package com.myovertimebd.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/**
 * Home-screen Quick OT launcher widget for My Overtime BD.
 * Launches MainActivity with an optional "quick_ot" extra so users can log +2h/+4h/+7h faster.
 */
public class QuickOtWidget extends AppWidgetProvider {

    private static PendingIntent buildLaunchIntent(Context context, int requestCode, int hours) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (hours > 0) {
            intent.putExtra("quick_ot_hours", hours);
        }
        return PendingIntent.getActivity(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quick_ot);
            views.setOnClickPendingIntent(R.id.widget_root, buildLaunchIntent(context, 100, 0));
            views.setOnClickPendingIntent(R.id.widget_open, buildLaunchIntent(context, 101, 0));
            views.setOnClickPendingIntent(R.id.btn_ot_2, buildLaunchIntent(context, 102, 2));
            views.setOnClickPendingIntent(R.id.btn_ot_4, buildLaunchIntent(context, 104, 4));
            views.setOnClickPendingIntent(R.id.btn_ot_7, buildLaunchIntent(context, 107, 7));
            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }
}
