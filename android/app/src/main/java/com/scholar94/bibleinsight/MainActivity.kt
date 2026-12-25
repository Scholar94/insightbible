package com.scholar94.bibleinsight

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import androidx.activity.ComponentActivity
import androidx.core.app.ActivityCompat
import org.json.JSONObject
import java.io.ByteArrayInputStream

class MainActivity : ComponentActivity() {
 private lateinit var web: WebView
 private lateinit var assetLoader: WebViewAssetLoader
 private val trustedHost = "appassets.androidplatform.net"

 override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  if (Build.VERSION.SDK_INT >= 26) getSystemService(NotificationManager::class.java).createNotificationChannel(
   NotificationChannel("bible_audio","BIBLE INSIGHT Audio",NotificationManager.IMPORTANCE_LOW).apply { description="Background Bible reading controls" })
  if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
   ActivityCompat.requestPermissions(this,arrayOf(Manifest.permission.POST_NOTIFICATIONS),1001)

  assetLoader=WebViewAssetLoader.Builder().addPathHandler("/",WebViewAssetLoader.AssetsPathHandler(this)).build()
  web=WebView(this)
  web.settings.javaScriptEnabled=true
  web.settings.domStorageEnabled=true
  web.settings.mediaPlaybackRequiresUserGesture=false
  web.settings.allowFileAccess=false
  web.settings.allowContentAccess=false
  web.settings.javaScriptCanOpenWindowsAutomatically=false
  web.settings.setSupportMultipleWindows(false)
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
   web.settings.mixedContentMode=android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
  }
  web.webChromeClient=WebChromeClient()
  web.webViewClient=object:WebViewClient(){
   override fun shouldInterceptRequest(view:WebView?,request:WebResourceRequest?):WebResourceResponse? {
    val uri=request?.url ?: return blockedResponse()
    if (uri.scheme=="https" && uri.host==trustedHost) return assetLoader.shouldInterceptRequest(uri)
    return blockedResponse()
   }
   override fun shouldOverrideUrlLoading(view:WebView?,request:WebResourceRequest?):Boolean {
    val uri=request?.url ?: return true
    if (uri.scheme=="https" && uri.host==trustedHost) return false
    if (uri.scheme=="https" || uri.scheme=="http") {
     try { startActivity(Intent(Intent.ACTION_VIEW,uri)) } catch (_:Exception) { /* no browser available */ }
    }
    return true
   }
  }
  web.addJavascriptInterface(NativeAudioBridge(this),"BibleInsightNativeAudio")
  setContentView(web)
  web.loadUrl("https://$trustedHost/index.html")
 }

 private fun blockedResponse() = WebResourceResponse(
  "text/plain","UTF-8",403,"Blocked by BIBLE INSIGHT WebView policy",
  mapOf("Cache-Control" to "no-store"),ByteArrayInputStream(ByteArray(0))
 )

 override fun onBackPressed() {
  if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
 }
}

class NativeAudioBridge(private val ctx: Context) {
 private fun send(action:String, extras:Intent.()->Unit={}) {
  val i=Intent(ctx,BibleAudioService::class.java).setAction(action).apply(extras)
  if (Build.VERSION.SDK_INT>=26 && action==BibleAudioService.PLAY) ctx.startForegroundService(i) else ctx.startService(i)
 }
 @JavascriptInterface fun playQueue(json:String,start:Int,repeat:String,rate:Float,pause:Int,voiceUri:String) = send(BibleAudioService.PLAY) {
  putExtra("queue",json); putExtra("start",start); putExtra("repeat",repeat); putExtra("rate",rate); putExtra("pause",pause); putExtra("voiceUri",voiceUri)
 }
 @JavascriptInterface fun setVoice(voiceUri:String,voiceName:String)=send(BibleAudioService.SET_VOICE) {
  putExtra("voiceUri",voiceUri); putExtra("voiceName",voiceName)
 }
 @JavascriptInterface fun getVoices():String {
  // This method is called synchronously from the WebView UI thread. Never start
  // Android services or initialize TextToSpeech here: doing so can block the
  // entire Audio Bible screen while the voice engine starts. The catalogue is
  // published by BibleAudioService when playback first starts and is read here
  // without side effects. The UI can safely poll this lightweight preference.
  return ctx.getSharedPreferences("native_audio",Context.MODE_PRIVATE).getString("voices","[]") ?: "[]"
 }
 @JavascriptInterface fun pause()=send(BibleAudioService.PAUSE)
 @JavascriptInterface fun resume()=send(BibleAudioService.RESUME)
 @JavascriptInterface fun stop()=send(BibleAudioService.STOP)
 @JavascriptInterface fun next()=send(BibleAudioService.NEXT)
 @JavascriptInterface fun previous()=send(BibleAudioService.PREV)
 @JavascriptInterface fun getSnapshot():String {
  val p=ctx.getSharedPreferences("native_audio",Context.MODE_PRIVATE)
  return JSONObject().apply {
   put("state",p.getString("state","idle")); put("index",p.getInt("index",0)); put("total",p.getInt("total",0))
   put("bookId",p.getString("bookId","")); put("chapter",p.getInt("chapter",0)); put("verse",p.getInt("verse",0))
  }.toString()
 }
}
