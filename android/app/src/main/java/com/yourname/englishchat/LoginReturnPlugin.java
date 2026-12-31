package com.yourname.englishchat;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 로그인 브라우저를 다녀오는 사이 앱이 꺼졌다가 새로 열린 경우의 돌아온 주소(src/lib/account/client.ts).
 * 앱이 켜져 있으면 소셜 로그인 플러그인이 바로 받는다. 화면은 이 플러그인이 있는지로 로그인 버튼을 띄울지도 정한다.
 */
@CapacitorPlugin(name = "LoginReturn")
public class LoginReturnPlugin extends Plugin {

    private static String pendingUrl;

    /** MainActivity가 새로 만들어질 때 부른다. */
    static void deliverLink(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        Uri uri = intent.getData();
        if (uri == null || !"languagebank".equals(uri.getScheme()) || !"login".equals(uri.getHost())) return;
        pendingUrl = uri.toString();
    }

    @PluginMethod
    public void takePending(PluginCall call) {
        JSObject data = new JSObject();
        if (pendingUrl != null) data.put("url", pendingUrl);
        pendingUrl = null;
        call.resolve(data);
    }
}
