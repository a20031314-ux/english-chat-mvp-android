package com.yourname.englishchat;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * 카카오·Apple 로그인이 끝난 브라우저가 앱을 다시 여는 문(languagebank://login?…).
 *
 * MainActivity는 singleTop이라(결제 중 앱을 나갔다 와도 이어지게) 브라우저가 위에 있을 때 직접 열면 새 화면이
 * 하나 더 생긴다. 여기서 받아 CLEAR_TOP으로 넘기면 브라우저가 닫히고 열려 있던 MainActivity가 그대로 이어받는다.
 */
public class LoginReturnActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Intent next = new Intent(Intent.ACTION_VIEW, getIntent().getData(), this, MainActivity.class);
        next.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        startActivity(next);
        finish();
    }
}
