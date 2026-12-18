package org.scholar94.bibleinsight;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BibleAudioPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
