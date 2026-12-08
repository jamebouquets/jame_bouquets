package com.jamebouquets.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;
import org.json.*;

/** Reads published stable releases, verifies bytes and signer, then asks Android to install. */
final class AppUpdater {
    private static final String API="https://api.github.com/repos/jamebouquets/jamebouquets_app/releases/latest";
    private static final String RELEASE_PREFIX="/jamebouquets/jamebouquets_app/releases/download/";
    private static final long LIMIT=100L*1024*1024;
    private final Activity activity;
    private boolean checking, downloading, closed;
    private AlertDialog dialog;
    private Release available;
    private String skipped;
    private static final class Release {
        String tag, version, url, digest;
        long size;
        UpdatePolicy.Kind kind;
    }
    AppUpdater(Activity activity){this.activity=activity;}
    private boolean alive(){return !closed&&!activity.isFinishing()&&!activity.isDestroyed();}
    private PackageInfo installed() throws Exception {
        return activity.getPackageManager().getPackageInfo(activity.getPackageName(),PackageManager.GET_SIGNATURES);
    }
    private static boolean allowed(URL u,boolean api){
        if(!"https".equalsIgnoreCase(u.getProtocol())||u.getUserInfo()!=null||(u.getPort()!=-1&&u.getPort()!=443))return false;
        String h=u.getHost().toLowerCase(Locale.ROOT);
        return api?h.equals("api.github.com"):
            h.equals("github.com")||h.equals("release-assets.githubusercontent.com")||h.equals("objects.githubusercontent.com");
    }
    private static HttpURLConnection connect(String address,boolean api) throws Exception{
        URL u=new URL(address);
        for(int n=0;n<5;n++){
            if(!allowed(u,api))throw new IOException("Untrusted download host");
            HttpURLConnection c=(HttpURLConnection)u.openConnection();
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(7000);c.setReadTimeout(12000);
            c.setRequestProperty("User-Agent","JameBouquetsAndroid-Updater");
            c.setRequestProperty("Accept",api?"application/vnd.github+json":"application/octet-stream");
            c.setUseCaches(false);
            int status=c.getResponseCode();
            if(status>=300&&status<400){
                String loc=c.getHeaderField("Location");c.disconnect();
                if(loc==null)throw new IOException("Missing redirect");
                u=new URL(u,loc);continue;
            }
            if(status!=200){c.disconnect();throw new IOException("HTTP "+status);}
            return c;
        }
        throw new IOException("Too many redirects");
    }
    private Release latest() throws Exception{
        HttpURLConnection c=connect(API,true);
        try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] b=new byte[8192];int n;
            while((n=in.read(b))!=-1){if(out.size()+n>524288)throw new IOException("Release response too large");out.write(b,0,n);}
            JSONObject json=new JSONObject(out.toString("UTF-8"));
            if(json.optBoolean("draft")||json.optBoolean("prerelease"))return null;
            Release r=new Release();r.tag=json.optString("tag_name");r.version=UpdatePolicy.normalized(r.tag);
            r.kind=UpdatePolicy.classify(installed().versionName,r.tag);
            if(r.kind==UpdatePolicy.Kind.NONE)return null;
            JSONArray assets=json.getJSONArray("assets");JSONObject asset=null;
            for(int i=0;i<assets.length();i++){
                JSONObject a=assets.getJSONObject(i);String name=a.optString("name");
                if(!name.endsWith(".apk")||!"uploaded".equals(a.optString("state")))continue;
                if("JameBouquets.apk".equals(name)){asset=a;break;}
                if(asset!=null)throw new IOException("Ambiguous APK release");
                asset=a;
            }
            if(asset==null)return null;
            r.url=asset.optString("browser_download_url");r.digest=asset.optString("digest");r.size=asset.optLong("size");
            URL url=new URL(r.url);
            if(!allowed(url,false)||!"github.com".equalsIgnoreCase(url.getHost())||
               !url.getPath().startsWith(RELEASE_PREFIX+r.tag+"/")||!url.getPath().endsWith(".apk")||
               !r.digest.matches("sha256:[a-fA-F0-9]{64}")||r.size<=0||r.size>LIMIT)
                throw new IOException("Invalid official APK metadata");
            return r;
        }finally{c.disconnect();}
    }
    void check(boolean manual){
        if(checking||downloading||!alive()||dialog!=null&&dialog.isShowing())return;
        checking=true;
        if(available==null)available=readRequired();
        // Startup checks run silently so the onboarding remains uncluttered.
        if(manual){dialog=new AlertDialog.Builder(activity).setTitle("Checking for updates").setMessage("Connecting to the official release server…").setCancelable(false).create();dialog.show();}
        new Thread(()->{
            Release r=null;boolean failed=false;
            try{r=latest();}catch(Exception e){failed=true;}
            final Release found=r;final boolean unavailable=failed;
            activity.runOnUiThread(()->{
                checking=false;if(!alive())return;
                dismiss();
                if(found!=null){
                    available=found;
                    rememberRequired(found);
                    if(manual||found.kind==UpdatePolicy.Kind.REQUIRED||!found.version.equals(skipped))prompt(found,null);
                }else if(available!=null&&available.kind==UpdatePolicy.Kind.REQUIRED&&unavailable){
                    prompt(available,"Unable to refresh release information. Try updating again.");
                }else{
                    available=null;
                    rememberRequired(null);
                    if(manual)Toast.makeText(activity,unavailable?"Unable to check for updates. Try again.":"You are using the latest version.",Toast.LENGTH_LONG).show();
                }
            });
        },"jb-update-check").start();
    }
    // Keep a previously confirmed mandatory release active if the network is down.
    // A successful check can clear it if the owner withdraws the release.
    private void rememberRequired(Release r){
        try{
            android.content.SharedPreferences.Editor p=activity.getSharedPreferences("jb-updates",0).edit();
            if(r==null||r.kind!=UpdatePolicy.Kind.REQUIRED){p.remove("required");}
            else{JSONObject o=new JSONObject();o.put("tag",r.tag);o.put("url",r.url);o.put("digest",r.digest);o.put("size",r.size);p.putString("required",o.toString());}
            p.apply();
        }catch(Exception ignored){}
    }
    private Release readRequired(){
        try{
            String raw=activity.getSharedPreferences("jb-updates",0).getString("required",null);
            if(raw==null)return null;
            JSONObject o=new JSONObject(raw);Release r=new Release();
            r.tag=o.getString("tag");r.version=UpdatePolicy.normalized(r.tag);
            r.kind=UpdatePolicy.classify(installed().versionName,r.tag);
            r.url=o.getString("url");r.digest=o.getString("digest");r.size=o.getLong("size");
            URL url=new URL(r.url);
            if(r.kind!=UpdatePolicy.Kind.REQUIRED||!allowed(url,false)||!"github.com".equalsIgnoreCase(url.getHost())||
               !url.getPath().startsWith(RELEASE_PREFIX+r.tag+"/")||!url.getPath().endsWith(".apk")||
               !r.digest.matches("sha256:[a-fA-F0-9]{64}")||r.size<=0||r.size>LIMIT)return null;
            return r;
        }catch(Exception e){return null;}
    }
    private void dismiss(){if(dialog!=null){dialog.dismiss();dialog=null;}}
    private void prompt(Release r,String message){
        if(!alive())return;dismiss();
        boolean mandatory=r.kind==UpdatePolicy.Kind.REQUIRED;
        AlertDialog.Builder builder=new AlertDialog.Builder(activity)
            .setTitle(mandatory?"Update required":"Update available")
            .setMessage((message==null?"Version "+r.version+" is available. "+(mandatory?"Update to continue using Jame Bouquets.":"You can update now or continue shopping."):message))
            .setCancelable(!mandatory)
            .setPositiveButton("Update now",null);
        if(!mandatory)builder.setNegativeButton("Later",(d,w)->{skipped=r.version;dialog=null;});
        else {builder.setNegativeButton("Exit app",(d,w)->activity.finish());builder.setNeutralButton("Check again",(d,w)->{dialog=null;check(false);});}
        dialog=builder.create();
        if(!mandatory)dialog.setOnCancelListener(d->{skipped=r.version;dialog=null;});
        dialog.show();dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->download(r));
    }
    private File verifiedFile(){return new File(new File(activity.getCacheDir(),"updates"),"verified.apk");}
    private static String hex(byte[] data){StringBuilder b=new StringBuilder();for(byte x:data)b.append(String.format(Locale.ROOT,"%02x",x&255));return b.toString();}
    private static Set<String> signatures(PackageInfo p)throws Exception{
        Set<String> result=new HashSet<>();
        if(p.signatures!=null)for(Signature s:p.signatures)result.add(hex(MessageDigest.getInstance("SHA-256").digest(s.toByteArray())));
        return result;
    }
    private long code(PackageInfo p){return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;}
    private void validate(File file,Release r)throws Exception{
        PackageInfo old=installed();
        PackageInfo next=activity.getPackageManager().getPackageArchiveInfo(file.getAbsolutePath(),PackageManager.GET_SIGNATURES);
        if(next==null||!activity.getPackageName().equals(next.packageName)||
            !r.version.equals(UpdatePolicy.normalized(next.versionName))||code(next)<=code(old)||
            signatures(old).isEmpty()||!signatures(old).equals(signatures(next)))
            throw new SecurityException("APK signature, package or version does not match the installed app.");
    }
    private void download(Release r){
        if(downloading||!alive())return;
        downloading=true;dismiss();
        dialog=new AlertDialog.Builder(activity).setTitle("Downloading update")
            .setMessage("Downloading and verifying the official APK…").setCancelable(false).create();dialog.show();
        new Thread(()->{
            File out=verifiedFile(),tmp=new File(out.getParentFile(),"download-"+UUID.randomUUID()+".apk");
            String error=null;
            try{
                if(!out.getParentFile().isDirectory()&&!out.getParentFile().mkdirs())throw new IOException("Cannot prepare download");
                if(out.exists()&&!out.delete())throw new IOException("Cannot clear old download");
                MessageDigest md=MessageDigest.getInstance("SHA-256");long count=0;
                HttpURLConnection c=connect(r.url,false);
                try(InputStream in=c.getInputStream();OutputStream dest=new FileOutputStream(tmp)){
                    byte[] buffer=new byte[32768];int n;
                    while((n=in.read(buffer))!=-1){count+=n;if(count>r.size||count>LIMIT)throw new IOException("Invalid download size");md.update(buffer,0,n);dest.write(buffer,0,n);}
                }finally{c.disconnect();}
                if(count!=r.size||!r.digest.equalsIgnoreCase("sha256:"+hex(md.digest())))throw new SecurityException("APK checksum mismatch.");
                validate(tmp,r);
                if(!tmp.renameTo(out))throw new IOException("Cannot save verified update");
            }catch(SecurityException e){error=e.getMessage();}
             catch(Exception e){error="Download could not be completed. Check your connection and try again.";}
            finally{if(tmp.exists())tmp.delete();}
            final String issue=error;
            activity.runOnUiThread(()->{downloading=false;if(!alive())return;dismiss();if(issue!=null)prompt(r,issue);else ready(r);});
        },"jb-update-download").start();
    }
    private void ready(Release r){
        if(!alive())return;dismiss();
        boolean required=r.kind==UpdatePolicy.Kind.REQUIRED;
        AlertDialog.Builder b=new AlertDialog.Builder(activity).setTitle("Update ready")
            .setMessage("The APK signature and checksum match. Install the update to keep your existing app data.")
            .setCancelable(!required).setPositiveButton("Install update",null);
        if(required)b.setNegativeButton("Exit app",(d,w)->activity.finish());
        else b.setNegativeButton("Later",(d,w)->{skipped=r.version;dialog=null;});
        dialog=b.create();dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->install(r));
    }
    private void install(Release r){
        try{
            if(Build.VERSION.SDK_INT>=26&&!activity.getPackageManager().canRequestPackageInstalls()){
                activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.getPackageName())));
                Toast.makeText(activity,"Allow installation for Jame Bouquets, return, then tap Install update.",Toast.LENGTH_LONG).show();
                return;
            }
            File file=verifiedFile();validate(file,r);
            Uri uri=Uri.parse("content://"+activity.getPackageName()+".updates/verified.apk");
            Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivity(intent);
        }catch(Exception e){prompt(r,"Installation could not start. Try again or contact support.");}
    }
    void close(){closed=true;dismiss();}
}
