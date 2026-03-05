package com.soloconsole.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.soloconsole.app.ai.AiPlugin;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(AiPlugin.class);
    super.onCreate(savedInstanceState);
  }
}
