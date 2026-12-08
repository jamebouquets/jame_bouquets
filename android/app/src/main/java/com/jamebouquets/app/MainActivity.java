package com.jamebouquets.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.content.ClipData;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import org.json.JSONObject;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.*;

public class MainActivity extends Activity {
    private static final String HOME = "https://jamebouquets.in/";
    private static final int PICK_IMAGE = 130;
    private ValueCallback<Uri[]> imageCallback;
    private boolean imageMultiple;
    private FrameLayout root;
    private LinearLayout welcome;
    private boolean dark;
    private AppUpdater updater;
    private boolean started;
    private boolean sessionCheckStarted;
    private int surface, ink, muted, accent;
    private WebView web;
    private LinearLayout error;
    private ProgressBar progress;
    private String retryUrl = HOME;

    private boolean trusted(Uri uri) {
        return "https".equalsIgnoreCase(uri.getScheme()) && "jamebouquets.in".equalsIgnoreCase(uri.getHost()) && (uri.getPort() == -1 || uri.getPort() == 443);
    }
    @Override public void onCreate(Bundle saved) {
        String mode = getPreferences(MODE_PRIVATE).getString("appearance", "system");
        dark = "dark".equals(mode) || ("system".equals(mode) &&
            (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
        setTheme(dark ? android.R.style.Theme_Material_NoActionBar : android.R.style.Theme_Material_Light_NoActionBar);
        super.onCreate(saved);
        surface = Color.parseColor(dark ? "#20171B" : "#FAF7F2");
        ink = Color.parseColor(dark ? "#F8EEF1" : "#492532");
        muted = Color.parseColor(dark ? "#D0B8C0" : "#826C71");
        accent = Color.parseColor(dark ? "#9D4568" : "#762A46");
        started = saved != null && saved.getBoolean("started", false);
        root = new FrameLayout(this);
        root.setBackgroundColor(surface);
        getWindow().setStatusBarColor(surface);
        getWindow().setNavigationBarColor(surface);
        root.setOnApplyWindowInsetsListener((v, i) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
            }
            return i;
        });
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        root.addView(progress, new FrameLayout.LayoutParams(-1, 8));
        error = new LinearLayout(this);
        error.setOrientation(LinearLayout.VERTICAL);
        error.setGravity(android.view.Gravity.CENTER);
        error.setPadding(32,32,32,32);
        error.setBackgroundColor(surface);
        TextView message = new TextView(this);
        message.setText("Unable to load Jame Bouquets. Check your internet connection and try again.");
        message.setGravity(android.view.Gravity.CENTER);
        message.setTextSize(17);
        message.setTextColor(ink);
        error.addView(message);
        Button retry = new Button(this);
        retry.setText("Try again");
        retry.setOnClickListener(v -> { error.setVisibility(View.GONE); web.loadUrl(retryUrl); });
        error.addView(retry);
        error.setVisibility(View.GONE);
        root.addView(error, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        root.requestApplyInsets();
        WebSettings s = web.getSettings();
        s.setUserAgentString(s.getUserAgentString() + " JameBouquetsAndroid/"+appVersion());
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setAllowFileAccess(false);
        // The system document picker returns scoped content:// read grants.
        // Keep file access disabled and accept only user-selected image URIs.
        s.setAllowContentAccess(true);
        if (android.os.Build.VERSION.SDK_INT >= 33) s.setAlgorithmicDarkeningAllowed(dark);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        if (android.os.Build.VERSION.SDK_INT >= 24) {
            ServiceWorkerController.getInstance().getServiceWorkerWebSettings().setCacheMode(WebSettings.LOAD_NO_CACHE);
            ServiceWorkerController.getInstance().getServiceWorkerWebSettings().setAllowFileAccess(false);
            ServiceWorkerController.getInstance().getServiceWorkerWebSettings().setAllowContentAccess(false);
        }
        CookieManager.getInstance().setAcceptCookie(true);
        // Storefront and its authenticated Render API are on different HTTPS sites.
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        WebView.setWebContentsDebuggingEnabled(false);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (imageCallback != null) { imageCallback.onReceiveValue(null); imageCallback = null; }
                if (!trusted(Uri.parse(view.getUrl() == null ? "" : view.getUrl()))) {
                    callback.onReceiveValue(null); return true;
                }
                String[] types = params.getAcceptTypes();
                boolean supportsImages = types == null || types.length == 0;
                if (types != null) for (String type : types) {
                    if (type == null || type.isEmpty() || type.contains("image/") || type.equals("*/*") || type.matches("(?i).*\\.(png|jpe?g|webp|gif|heic).*")) supportsImages = true;
                }
                if (!supportsImages) { callback.onReceiveValue(null); return true; }
                imageCallback = callback;
                imageMultiple = params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                picker.addCategory(Intent.CATEGORY_OPENABLE);
                picker.setType("image/*");
                picker.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, imageMultiple);
                picker.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivityForResult(picker, PICK_IMAGE); }
                catch (Exception e) { finishImageSelection(null); Toast.makeText(MainActivity.this, "No image picker available", Toast.LENGTH_SHORT).show(); }
                return true;
            }
            @Override public void onProgressChanged(WebView view, int value) {
                progress.setProgress(value);
                progress.setVisibility(value == 100 ? View.GONE : View.VISIBLE);
            }
        });
        web.setWebViewClient(new WebViewClient() {
            private boolean route(Uri uri) {
                if (trusted(uri)) return false;
                String scheme = uri.getScheme();
                if ("https".equalsIgnoreCase(scheme) || "mailto".equalsIgnoreCase(scheme) || "tel".equalsIgnoreCase(scheme) || "whatsapp".equalsIgnoreCase(scheme)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (Exception e) { Toast.makeText(MainActivity.this, "No app available for this link", Toast.LENGTH_SHORT).show(); }
                }
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return r.isForMainFrame() && route(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return route(Uri.parse(url)); }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                if (trusted(Uri.parse(url))) retryUrl = url;
                error.setVisibility(View.GONE);
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) error.setVisibility(View.VISIBLE);
            }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) {
                if (r.isForMainFrame() && e.getStatusCode() >= 500) error.setVisibility(View.VISIBLE);
            }
        });
        if (saved == null || web.restoreState(saved) == null) web.loadUrl(HOME);
        if (!started) showWelcome();
        updater=new AppUpdater(this);
        updater.check(false);
    }
    private String appVersion(){try{return getPackageManager().getPackageInfo(getPackageName(),0).versionName;}catch(Exception e){return "1.3";}}
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private TextView label(String text, int size, int color) {
        TextView view = new TextView(this);
        view.setText(text); view.setTextSize(size); view.setTextColor(color); view.setGravity(android.view.Gravity.CENTER);
        return view;
    }
    private Button action(String title, boolean primary, View.OnClickListener click) {
        Button button = new Button(this);
        button.setText(title); button.setAllCaps(false); button.setTextSize(16);
        button.setTextColor(primary ? Color.WHITE : ink);
        GradientDrawable shape = new GradientDrawable();
        shape.setCornerRadius(dp(14)); shape.setColor(primary ? accent : surface);
        if (!primary) shape.setStroke(dp(1), muted);
        button.setBackground(shape);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(52));
        lp.topMargin=dp(12); button.setLayoutParams(lp); button.setOnClickListener(click);
        return button;
    }
    private void enter(String url) {
        started = true;
        if (welcome != null) { root.removeView(welcome); welcome = null; }
        if (!HOME.equals(url)) web.loadUrl(url);
    }
    private void appearance() {
        String[] modes={"system","light","dark"};
        String current=getPreferences(MODE_PRIVATE).getString("appearance","system");
        int selected="light".equals(current)?1:"dark".equals(current)?2:0;
        new AlertDialog.Builder(this).setTitle("Appearance")
            .setSingleChoiceItems(new String[]{"System default","Light","Dark"}, selected, (dialog, which)->{
                getPreferences(MODE_PRIVATE).edit().putString("appearance",modes[which]).apply();
                dialog.dismiss(); recreate();
            }).setNegativeButton("Cancel",null).show();
    }
    private void showWelcome() {
        if (started || isFinishing() || isDestroyed()) return;
        if (welcome != null) root.removeView(welcome);
        welcome = new LinearLayout(this);
        welcome.setOrientation(LinearLayout.VERTICAL);
        welcome.setGravity(android.view.Gravity.CENTER);
        welcome.setPadding(dp(32),dp(24),dp(32),dp(24));
        welcome.setBackgroundColor(surface);
        ImageView logo = new ImageView(this); logo.setImageResource(com.jamebouquets.app.R.drawable.app_icon);
        welcome.addView(logo,new LinearLayout.LayoutParams(dp(92),dp(92)));
        TextView title=label("Jame Bouquets",32,ink); title.setTypeface(Typeface.create("serif",Typeface.NORMAL));
        welcome.addView(title);
        TextView subtitle=label("Handmade with love.",15,muted); subtitle.setPadding(0,dp(8),0,dp(24)); welcome.addView(subtitle);
        LinearLayout buttons = new LinearLayout(this); buttons.setOrientation(LinearLayout.VERTICAL);
        welcome.addView(buttons,new LinearLayout.LayoutParams(-1,-2));
        showWelcomeActions(buttons,false,false);
        Button settings=action("Appearance",false,v->appearance()); welcome.addView(settings);
        TextView info=label("Privacy & app information",13,muted);
        info.setPadding(0,dp(22),0,dp(10)); info.setOnClickListener(v->new AlertDialog.Builder(this)
            .setTitle("Jame Bouquets · "+appVersion())
            .setMessage("This app uses the Jame Bouquets website over HTTPS. Image selection uses the Android system picker. Support: mail@jamebouquets.in.")
            .setPositiveButton("Privacy notice",(d,w)->enter(HOME+"?policy=privacy"))
            .setNeutralButton("Terms",(d,w)->enter(HOME+"?policy=terms")).setNegativeButton("Close",null).show());
        welcome.addView(info);
        Button updates=action("Check for updates",false,v->{if(updater!=null)updater.check(true);});welcome.addView(updates);
        root.addView(welcome,new FrameLayout.LayoutParams(-1,-1));
        // Verify a real session, not merely the presence of a remembered cookie.
        String cookie=CookieManager.getInstance().getCookie(HOME);
        if (!sessionCheckStarted && cookie!=null && cookie.contains("jg_customer_session=")) {
            sessionCheckStarted=true;
            showWelcomeActions(buttons,false,true);
            new Thread(()->{
                boolean authenticated=false;
                HttpURLConnection connection=null;
                try {
                    connection=(HttpURLConnection)new URL(HOME+"backend/api/customers/session").openConnection();
                    connection.setInstanceFollowRedirects(false); connection.setConnectTimeout(6000); connection.setReadTimeout(6000);
                    connection.setRequestProperty("Cookie",cookie); connection.setRequestProperty("Accept","application/json");
                    if(connection.getResponseCode()==200) {
                        try(InputStream in=connection.getInputStream(); ByteArrayOutputStream out=new ByteArrayOutputStream()){
                            byte[] buf=new byte[4096]; int n;
                            while((n=in.read(buf))!=-1){ if(out.size()+n>262144)throw new java.io.IOException("Response too large");out.write(buf,0,n); }
                            authenticated=new JSONObject(out.toString("UTF-8")).optBoolean("authenticated",false);
                        }
                    }
                } catch(Exception ignored) {} finally { if(connection!=null)connection.disconnect(); }
                final boolean verified=authenticated;
                runOnUiThread(()->{if(!isDestroyed()&&!isFinishing()&&!started&&welcome!=null)showWelcomeActions(buttons,verified,false);});
            }).start();
        }
    }
    private void showWelcomeActions(LinearLayout buttons, boolean authenticated, boolean checking) {
        buttons.removeAllViews();
        if(checking) {
            buttons.addView(label("Checking your account…",14,muted));
            buttons.addView(action("Continue to shop",true,v->enter(HOME)));
        } else if(authenticated) {
            buttons.addView(action("Let’s Go",true,v->enter(HOME)));
        } else {
            buttons.addView(action("Create new account",true,v->enter(HOME+"signup")));
            buttons.addView(action("Login",false,v->enter(HOME+"login")));
        }
    }
    private void finishImageSelection(Uri[] uris) {
        ValueCallback<Uri[]> callback=imageCallback; imageCallback=null;
        if(callback!=null)callback.onReceiveValue(uris);
    }
    private boolean isSelectedImage(Uri uri) {
        if(uri==null || !"content".equals(uri.getScheme()))return false;
        try {
            String type=getContentResolver().getType(uri);
            if(type==null || !type.startsWith("image/"))return false;
            try(InputStream stream=getContentResolver().openInputStream(uri)){return stream!=null;}
        } catch(Exception e){return false;}
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode!=PICK_IMAGE)return;
        if(resultCode!=RESULT_OK || data==null || imageCallback==null){finishImageSelection(null);return;}
        ArrayList<Uri> selected=new ArrayList<>();
        ClipData clip=data.getClipData();
        if(clip!=null)for(int i=0;i<clip.getItemCount() && selected.size()<20;i++){
            Uri uri=clip.getItemAt(i).getUri();
            if(isSelectedImage(uri)&&!selected.contains(uri))selected.add(uri);
            if(!imageMultiple&&!selected.isEmpty())break;
        }
        if(selected.isEmpty() && isSelectedImage(data.getData()))selected.add(data.getData());
        finishImageSelection(selected.isEmpty()?null:selected.toArray(new Uri[0]));
    }
    @Override public void onSaveInstanceState(Bundle out) { out.putBoolean("started",started); web.saveState(out); super.onSaveInstanceState(out); }
    @Override public void onBackPressed() {
        if (!started) { super.onBackPressed(); return; }
        if (error.getVisibility() == View.VISIBLE) { error.setVisibility(View.GONE); web.loadUrl(HOME); }
        else if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
    @Override protected void onPause() { web.onPause(); CookieManager.getInstance().flush(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { if(updater!=null)updater.close(); finishImageSelection(null); if(web!=null)web.destroy(); super.onDestroy(); }
}
