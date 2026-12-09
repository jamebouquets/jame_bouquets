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
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.NoCredentialException;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import androidx.webkit.JavaScriptReplyProxy;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.Collections;
import android.os.CancellationSignal;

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
    private CancellationSignal googleCancellation;
    private volatile boolean googleBusy;
    private Thread.UncaughtExceptionHandler previousCrashHandler;
    private Thread.UncaughtExceptionHandler googleCrashHandler;
    private int surface, ink, muted, accent;
    private WebView web;
    private LinearLayout error;
    private ProgressBar progress;
    private String retryUrl = HOME;

    private boolean trusted(Uri uri) {
        return "https".equalsIgnoreCase(uri.getScheme()) && "jamebouquets.in".equalsIgnoreCase(uri.getHost()) && (uri.getPort() == -1 || uri.getPort() == 443);
    }
    @Override public void onCreate(Bundle saved) {
        String mode = getPreferences(MODE_PRIVATE).getString("appearance", "light");
        dark = "dark".equals(mode);
        setTheme(dark ? android.R.style.Theme_Material_NoActionBar : android.R.style.Theme_Material_Light_NoActionBar);
        super.onCreate(saved);
        installGoogleCrashDiagnostics();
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
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setDomStorageEnabled(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setAllowFileAccess(false);
        // The system document picker returns scoped content:// read grants.
        // Keep file access disabled and accept only user-selected image URIs.
        s.setAllowContentAccess(true);
        if (android.os.Build.VERSION.SDK_INT >= 33) s.setAlgorithmicDarkeningAllowed(false);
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
        // Only the main frame of our exact HTTPS origin can initiate or receive credentials.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "JameGoogle", Collections.singleton("https://jamebouquets.in"),
                (view, googleMessage, origin, mainFrame, reply) -> {
                    if (!mainFrame || !trusted(origin) || !trusted(Uri.parse(view.getUrl()==null?"":view.getUrl()))) return;
                    try {
                        String clientId = new JSONObject(googleMessage.getData()).optString("clientId");
                        if (!clientId.matches("[A-Za-z0-9_-]{10,150}\\.apps\\.googleusercontent\\.com")) throw new IllegalArgumentException();
                        view.post(()->{if(!isFinishing()&&!isDestroyed()&&trusted(Uri.parse(view.getUrl()==null?"":view.getUrl())))requestGoogle(clientId,reply);});
                    } catch (Exception e) { googleReply(reply, null, "Google sign-in is unavailable. Please try email sign-in."); }
                });
        }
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
                if ("jbtheme".equals(uri.getScheme())) {
                    String current=web.getUrl();
                    String requested=uri.getHost();
                    if(current!=null&&trusted(Uri.parse(current))&&("dark".equals(requested)||"light".equals(requested)))applyChromeTheme("dark".equals(requested));
                    return true;
                }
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
            @Override public void onPageFinished(WebView v,String url) {
                if(trusted(Uri.parse(url)))syncWebAppearance();
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) error.setVisibility(View.VISIBLE);
            }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) {
                if (r.isForMainFrame() && e.getStatusCode() >= 500) error.setVisibility(View.VISIBLE);
            }
        });
        // Do not preload the storefront under the native welcome screen.
        if (started) { if (saved == null || web.restoreState(saved) == null) web.loadUrl(HOME); }
        else showWelcome();
        updater=new AppUpdater(this);
        updater.check(false);
        showPreviousGoogleCrash();
    }
    // Only exception types and a few code locations; never log tokens, email or exception messages.
    private void installGoogleCrashDiagnostics(){
        previousCrashHandler=Thread.getDefaultUncaughtExceptionHandler();
        googleCrashHandler=(thread,failure)->{
            if(googleBusy){try{
                StringBuilder report=new StringBuilder("App "+appVersion()+" | Android "+android.os.Build.VERSION.SDK_INT);
                Throwable cause=failure;
                for(int depth=0;cause!=null&&depth<3;depth++,cause=cause.getCause()){
                    report.append("\n").append(cause.getClass().getName());
                    StackTraceElement[] frames=cause.getStackTrace();
                    for(int i=0;i<Math.min(frames.length,10);i++)report.append("\n  ").append(frames[i].getClassName()).append(".").append(frames[i].getMethodName()).append(":").append(frames[i].getLineNumber());
                }
                getSharedPreferences("jb-google-diagnostics",MODE_PRIVATE).edit().putString("crash",report.toString()).commit();
            }catch(Exception ignored){}}
            if(previousCrashHandler!=null)previousCrashHandler.uncaughtException(thread,failure);else android.os.Process.killProcess(android.os.Process.myPid());
        };
        Thread.setDefaultUncaughtExceptionHandler(googleCrashHandler);
    }
    private void showPreviousGoogleCrash(){
        android.content.SharedPreferences prefs=getSharedPreferences("jb-google-diagnostics",MODE_PRIVATE);
        String report=prefs.getString("crash",null);if(report==null)return;
        new AlertDialog.Builder(this).setTitle("Google sign-in diagnostic").setMessage(report).setPositiveButton("Copy report",(d,w)->{android.content.ClipboardManager clipboard=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);if(clipboard!=null)clipboard.setPrimaryClip(ClipData.newPlainText("Google sign-in diagnostic",report));prefs.edit().remove("crash").apply();}).setNegativeButton("Dismiss",(d,w)->prefs.edit().remove("crash").apply()).show();
    }
    private void googleReply(JavaScriptReplyProxy reply, String token, String errorMessage) {
        if (isDestroyed() || isFinishing()) return;
        try {
            JSONObject result=new JSONObject();
            if(token!=null)result.put("credential",token);else result.put("error",errorMessage);
            reply.postMessage(result.toString());
        } catch(Exception ignored) { }
    }
    private void requestGoogle(String clientId, JavaScriptReplyProxy reply) {
        if (googleBusy) { googleReply(reply,null,"Google sign-in is already open."); return; }
        googleBusy=true;googleCancellation=new CancellationSignal();
        launchGoogle(clientId,reply,false);
    }
    private void launchGoogle(String clientId,JavaScriptReplyProxy reply,boolean fallback) {
        try {
            GetCredentialRequest.Builder builder=new GetCredentialRequest.Builder();
            if(fallback)builder.addCredentialOption(new GetGoogleIdOption.Builder().setServerClientId(clientId).setFilterByAuthorizedAccounts(false).setAutoSelectEnabled(false).build());
            else builder.addCredentialOption(new GetSignInWithGoogleOption.Builder(clientId).build());
            GetCredentialRequest request=builder.build();
            CredentialManager.create(this).getCredentialAsync(this,request,googleCancellation,command->runOnUiThread(command),
                new CredentialManagerCallback<GetCredentialResponse,GetCredentialException>() {
                    @Override public void onResult(GetCredentialResponse result) {
                        googleBusy=false;
                        try {
                            Credential credential=result.getCredential();
                            if (!(credential instanceof CustomCredential) || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) throw new IllegalArgumentException();
                            String token=GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
                            googleReply(reply,token,null);
                        }catch(Exception e){googleReply(reply,null,"Could not read your Google account. Try email sign-in.");}
                    }
                    @Override public void onError(GetCredentialException e) {
                        if(!fallback&&e instanceof NoCredentialException){launchGoogle(clientId,reply,true);return;}
                        googleBusy=false;
                        if(e instanceof GetCredentialCancellationException){googleReply(reply,null,"Google sign-in was cancelled. You can try again.");return;}
                        android.util.Log.w("JameGoogle","Credential request failed: "+e.getClass().getSimpleName());
                        googleReply(reply,null,"Google sign-in could not complete ("+e.getClass().getSimpleName()+"). Try again or use email sign-in.");
                    }
                });
        } catch(Exception | LinkageError e){googleBusy=false;android.util.Log.w("JameGoogle","Credential launch failed: "+e.getClass().getSimpleName());googleReply(reply,null,"Could not open Google sign-in ("+e.getClass().getSimpleName()+").");}
    }
    private String appVersion(){try{return getPackageManager().getPackageInfo(getPackageName(),0).versionName;}catch(Exception e){return "1.3";}}
    private void applyChromeTheme(boolean night) {
        dark=night;
        getPreferences(MODE_PRIVATE).edit().putString("appearance",night?"dark":"light").apply();
        surface=Color.parseColor(night?"#1B1016":"#FFF7EF");
        ink=Color.parseColor(night?"#F8EEE9":"#492532");
        muted=Color.parseColor(night?"#C9B4BC":"#826C71");
        accent=Color.parseColor(night?"#7C3450":"#762A46");
        setTheme(night?android.R.style.Theme_Material_NoActionBar:android.R.style.Theme_Material_Light_NoActionBar);
        if(root!=null)root.setBackgroundColor(surface);
        if(web!=null)web.setBackgroundColor(surface);
        if(error!=null){error.setBackgroundColor(surface);if(error.getChildAt(0) instanceof TextView)((TextView)error.getChildAt(0)).setTextColor(ink);}
        setBars(welcome!=null?Color.parseColor("#350D1C"):surface,welcome==null&&!night);
    }
    private void setBars(int color,boolean light){
        getWindow().setStatusBarColor(color);getWindow().setNavigationBarColor(color);
        if(android.os.Build.VERSION.SDK_INT>=30){
            android.view.WindowInsetsController controller=getWindow().getInsetsController();
            if(controller!=null){
                int flags=android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(light?flags:0,flags);
            }
        }else{
            int flags=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if(android.os.Build.VERSION.SDK_INT>=26)flags|=View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            getWindow().getDecorView().setSystemUiVisibility(light?flags:0);
        }
    }
    private void syncWebAppearance(){
        if(web==null||web.getUrl()==null||!trusted(Uri.parse(web.getUrl())))return;
        String fallback=dark?"dark":"light";
        String script="(function(){var m='"+fallback+"';try{var saved=localStorage.getItem('jb.app.appearance.v1');if(saved==='light'||saved==='dark')m=saved;else localStorage.setItem('jb.app.appearance.v1',m)}catch(e){};document.documentElement.dataset.jbAppTheme=m;if(!document.getElementById('root'))document.documentElement.dataset.jbStaticPage='true';if(!document.getElementById('jb-app-appearance')){var s=document.createElement('link');s.id='jb-app-appearance';s.rel='stylesheet';s.href='/app-appearance.css';document.head.appendChild(s)}return m})()";
        web.evaluateJavascript(script,result->{if(!isFinishing()&&!isDestroyed()&&("\"dark\"".equals(result)||"\"light\"".equals(result)))applyChromeTheme("\"dark\"".equals(result));});
    }
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private TextView label(String text, int size, int color) {
        TextView view = new TextView(this);
        view.setText(text); view.setTextSize(size); view.setTextColor(color); view.setGravity(android.view.Gravity.CENTER);
        return view;
    }
    private Button action(String title, boolean primary, View.OnClickListener click) {
        Button button = new Button(this);
        button.setText(title);button.setAllCaps(false);button.setTextSize(16);
        button.setTypeface(Typeface.create("sans-serif",primary?Typeface.BOLD:Typeface.NORMAL));
        button.setTextColor(Color.parseColor(primary?"#4C1023":"#FFF3E7"));
        GradientDrawable shape=new GradientDrawable();
        shape.setCornerRadius(dp(999));shape.setColor(Color.parseColor(primary?"#FFF5E8":"#603443"));
        if(!primary)shape.setStroke(dp(1),Color.parseColor("#A06D7F"));
        android.content.res.ColorStateList ripple=android.content.res.ColorStateList.valueOf(Color.parseColor(primary?"#20A35976":"#33FFF5E8"));
        button.setBackground(new android.graphics.drawable.RippleDrawable(ripple,shape,null));
        button.setStateListAnimator(null);button.setMinHeight(dp(52));
        button.setPadding(dp(12),dp(9),dp(12),dp(9));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);
        lp.topMargin=dp(12);button.setLayoutParams(lp);button.setOnClickListener(click);
        return button;
    }
    private void enter(String url) {
        started=true;
        if(welcome!=null){root.removeView(welcome);welcome=null;}
        applyChromeTheme(dark);
        web.loadUrl(url);
    }
    private void showWelcome() {
        if(started||isFinishing()||isDestroyed())return;
        if(welcome!=null)root.removeView(welcome);
        welcome=new LinearLayout(this);
        welcome.setOrientation(LinearLayout.VERTICAL);
        welcome.setBackgroundColor(Color.parseColor("#350D1C"));
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setVerticalScrollBarEnabled(false);
        LinearLayout content=new LinearLayout(this);content.setOrientation(LinearLayout.VERTICAL);
        content.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{Color.parseColor("#350D1C"),Color.parseColor("#411527"),Color.parseColor("#2F0B18")}));
        FrameLayout hero=new FrameLayout(this);
        int width=getResources().getDisplayMetrics().widthPixels;
        int heroHeight=Math.round(width*1.30f);
        ImageView photo=new ImageView(this);photo.setImageResource(R.drawable.welcome_hd);
        photo.setScaleType(ImageView.ScaleType.CENTER_CROP);if(photo.getDrawable() instanceof android.graphics.drawable.BitmapDrawable)((android.graphics.drawable.BitmapDrawable)photo.getDrawable()).setFilterBitmap(true);photo.setContentDescription("Jame Bouquets, woman holding a handmade bouquet");
        hero.addView(photo,new FrameLayout.LayoutParams(-1,-1));
        TextView brand=label("Jame Bouquets",13,Color.parseColor("#FFF5E8"));
        brand.setLetterSpacing(.10f);brand.setPadding(dp(15),dp(6),dp(15),dp(6));
        GradientDrawable pill=new GradientDrawable();pill.setColor(Color.parseColor("#804C2030"));pill.setCornerRadius(dp(50));pill.setStroke(dp(1),Color.parseColor("#A06D7F"));brand.setBackground(pill);
        FrameLayout.LayoutParams brandLp=new FrameLayout.LayoutParams(-2,-2,android.view.Gravity.TOP|android.view.Gravity.CENTER_HORIZONTAL);brandLp.topMargin=dp(25);hero.addView(brand,brandLp);
        ImageView mark=new ImageView(this);mark.setImageResource(R.drawable.jb_brand_logo);mark.setScaleType(ImageView.ScaleType.CENTER_CROP);
        GradientDrawable markBackground=new GradientDrawable();markBackground.setShape(GradientDrawable.OVAL);markBackground.setColor(Color.parseColor("#350D1C"));
        mark.setBackground(markBackground);mark.setClipToOutline(true);mark.setElevation(dp(1));
        if(mark.getDrawable() instanceof android.graphics.drawable.BitmapDrawable)((android.graphics.drawable.BitmapDrawable)mark.getDrawable()).setFilterBitmap(true);
        mark.setContentDescription("Jame Bouquets logo");
        FrameLayout.LayoutParams markLp=new FrameLayout.LayoutParams(dp(46),dp(46),android.view.Gravity.TOP|android.view.Gravity.END);markLp.topMargin=dp(14);markLp.rightMargin=dp(14);hero.addView(mark,markLp);
        View fade=new View(this);fade.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,new int[]{Color.TRANSPARENT,Color.parseColor("#350D1C")}));
        hero.addView(fade,new FrameLayout.LayoutParams(-1,dp(70),android.view.Gravity.BOTTOM));
        content.addView(hero,new LinearLayout.LayoutParams(-1,heroHeight));
        LinearLayout copy=new LinearLayout(this);copy.setOrientation(LinearLayout.VERTICAL);
        copy.setPadding(dp(22),0,dp(22),dp(24));
        TextView title=label("Handmade\nBouquets",38,Color.parseColor("#FFF5E8"));
        title.setGravity(android.view.Gravity.START);title.setTypeface(Typeface.create("sans-serif",Typeface.BOLD));
        title.setLineSpacing(0,0.94f);title.setIncludeFontPadding(false);
        copy.addView(title,new LinearLayout.LayoutParams(-1,-2));
        TextView subtitle=label("Thoughtful gifts for couples, anniversaries, birthdays, and all your special moments.",15,Color.parseColor("#E8D4D7"));
        subtitle.setGravity(android.view.Gravity.START);subtitle.setLineSpacing(dp(2),1f);subtitle.setPadding(0,dp(14),0,dp(18));
        copy.addView(subtitle,new LinearLayout.LayoutParams(-1,-2));
        LinearLayout buttons=new LinearLayout(this);buttons.setOrientation(LinearLayout.VERTICAL);
        copy.addView(buttons,new LinearLayout.LayoutParams(-1,-2));showWelcomeActions(buttons,false,false);
        content.addView(copy,new LinearLayout.LayoutParams(-1,-2));
        scroll.addView(content,new ScrollView.LayoutParams(-1,-2));welcome.addView(scroll,new LinearLayout.LayoutParams(-1,-1));
        root.addView(welcome,new FrameLayout.LayoutParams(-1,-1));setBars(Color.parseColor("#350D1C"),false);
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
        if(authenticated) {
            buttons.addView(action("Let’s Go",true,v->enter(HOME)));
        } else {
            buttons.addView(action("Create a new account",true,v->enter(HOME+"signup")));
            buttons.addView(action("Login to existing account",false,v->enter(HOME+"login")));
        }
        TextView updates=new TextView(this);
        updates.setText("Check for updates");
        updates.setTextSize(12);
        updates.setTextColor(Color.parseColor("#E8C9D2"));
        updates.setGravity(android.view.Gravity.CENTER);
        updates.setPadding(dp(8),dp(8),dp(8),dp(8));
        updates.setMinHeight(dp(48));
        updates.setOnClickListener(v->{if(updater!=null)updater.check(true);});
        buttons.addView(updates,new LinearLayout.LayoutParams(-1,-2));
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
    @Override protected void onDestroy() { if(updater!=null)updater.close(); if(googleCancellation!=null)googleCancellation.cancel(); finishImageSelection(null); if(web!=null)web.destroy(); if(Thread.getDefaultUncaughtExceptionHandler()==googleCrashHandler)Thread.setDefaultUncaughtExceptionHandler(previousCrashHandler); super.onDestroy(); }
}
