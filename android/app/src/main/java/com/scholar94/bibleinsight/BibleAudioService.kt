package com.scholar94.bibleinsight

import android.app.*
import android.content.Intent
import android.os.*
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

class BibleAudioService:Service(),TextToSpeech.OnInitListener {
 companion object {
  const val PLAY="audio.PLAY"; const val PAUSE="audio.PAUSE"; const val RESUME="audio.RESUME"
  const val STOP="audio.STOP"; const val NEXT="audio.NEXT"; const val PREV="audio.PREV"; const val SET_VOICE="audio.SET_VOICE"; const val LOAD_VOICES="audio.LOAD_VOICES"
  const val ID=4107
 }
 private var tts:TextToSpeech?=null
 private var ready=false
 private var pending=false
 private var paused=false
 private var queue=JSONArray()
 private var index=0
 private var repeat="none"
 private var rate=1f
 private var pauseMs=800
 private var voiceUri=""
 private var currentItemRepeat=1
 private val handler=Handler(Looper.getMainLooper())
 override fun onCreate() {
  super.onCreate()
  tts=TextToSpeech(this,this)
  tts?.setOnUtteranceProgressListener(object:UtteranceProgressListener(){
   override fun onStart(id:String?){}
   override fun onError(id:String?){ persist("error"); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }
   override fun onDone(id:String?){
    if(paused || queue.length()==0) return
    val item=queue.optJSONObject(index)
    val required=(item?.optInt("repeatCount",1)?:1).coerceIn(1,100)
    if(currentItemRepeat<required) { currentItemRepeat++; handler.postDelayed({speak()},pauseMs.toLong()); return }
    currentItemRepeat=1
    when {
     repeat=="repeat_one" -> handler.postDelayed({speak()},pauseMs.toLong())
     index<queue.length()-1 -> { index++; currentItemRepeat=1; handler.postDelayed({speak()},180) }
     repeat=="repeat_selection" || repeat=="repeat_highlights" || repeat=="repeat_chapter" -> { index=0; currentItemRepeat=1; handler.postDelayed({speak()},pauseMs.toLong()) }
     else -> { persist("idle"); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }
    }
   }
  })
 }
 override fun onInit(status:Int) {
  ready=status==TextToSpeech.SUCCESS
  if(ready){
   tts?.language=Locale.getDefault()
   // Publish the native Android TTS voice IDs, not WebView voice IDs. This ensures
   // every option shown by the Android app maps to a voice the service can select.
   val available=JSONArray()
   tts?.voices?.sortedBy { it.name }?.forEach { voice ->
    available.put(JSONObject().put("name",voice.name).put("voiceURI",voice.name).put("lang",voice.locale.toLanguageTag()).put("default",voice==tts?.defaultVoice))
   }
   getSharedPreferences("native_audio",MODE_PRIVATE).edit().putString("voices",available.toString()).apply()
   if(pending)speak()
  } else {persist("error");stopSelf()}
 }
 override fun onStartCommand(i:Intent?,flags:Int,startId:Int):Int {
  when(i?.action){
   LOAD_VOICES -> { /* onInit publishes the installed Android TTS voice catalogue. */ }
   PLAY -> {
    handler.removeCallbacksAndMessages(null)
    startForeground(ID,notification())
    queue=JSONArray(i.getStringExtra("queue")?: "[]"); currentItemRepeat=1; index=i.getIntExtra("start",0).coerceIn(0,(queue.length()-1).coerceAtLeast(0))
    repeat=i.getStringExtra("repeat")?:"none"; rate=i.getFloatExtra("rate",1f).coerceIn(0.5f,2.0f); pauseMs=i.getIntExtra("pause",800).coerceAtLeast(0); voiceUri=i.getStringExtra("voiceUri")?:""
    paused=false; pending=true; tts?.stop(); if(ready)speak() else persist("playing")
   }
   PAUSE -> {handler.removeCallbacksAndMessages(null);paused=true;tts?.stop();persist("paused");refresh()}
   RESUME -> {if(queue.length()>0){paused=false;startForeground(ID,notification());speak()}}
   SET_VOICE -> {
    val item=queue.optJSONObject(index)
    if(item!=null) {
     item.put("voiceUri",i.getStringExtra("voiceUri")?: "")
     item.put("voiceName",i.getStringExtra("voiceName")?: "")
     if(!paused && ready) speak()
    }
   }
   STOP -> {handler.removeCallbacksAndMessages(null);paused=true;tts?.stop();persist("idle");stopForeground(STOP_FOREGROUND_REMOVE);stopSelf()}
   NEXT -> {handler.removeCallbacksAndMessages(null);if(queue.length()>0){index=(index+1).coerceAtMost(queue.length()-1);currentItemRepeat=1;speak()}}
   PREV -> {handler.removeCallbacksAndMessages(null);if(queue.length()>0){index=(index-1).coerceAtLeast(0);currentItemRepeat=1;speak()}}
  }
  return START_NOT_STICKY
 }
 private fun speak(){
  if(!ready||paused||queue.length()==0)return
  val item=queue.optJSONObject(index)?:return
  val text=item.optString("text")
  if(text.isBlank())return
  tts?.setSpeechRate(rate)
  // Match the selected WebView voice to an installed Android TTS voice when possible.
  val itemVoiceUri=item.optString("voiceUri").ifBlank { voiceUri }
  val itemVoiceName=item.optString("voiceName")
  if(itemVoiceUri.isNotBlank() || itemVoiceName.isNotBlank()) {
   val voices=tts?.voices.orEmpty()
   val wanted=(itemVoiceName.ifBlank { itemVoiceUri }).trim()
   val normalized=wanted.lowercase(Locale.ROOT).replace(Regex("[^a-z0-9]+"),"")
   val selected=voices.firstOrNull { it.name.equals(wanted,true) }
    ?: voices.firstOrNull { it.name.lowercase(Locale.ROOT).replace(Regex("[^a-z0-9]+"),"")==normalized }
    ?: voices.firstOrNull { it.name.contains(wanted,true) || wanted.contains(it.name,true) }
    ?: voices.firstOrNull { it.locale.toLanguageTag().equals(itemVoiceUri,true) }
   if(selected!=null) tts?.voice=selected
  }
  persist("playing",item);refresh()
  tts?.speak(text,TextToSpeech.QUEUE_FLUSH,null,"verse-${index}-${System.currentTimeMillis()}")
 }
 private fun persist(state:String,item:JSONObject?=queue.optJSONObject(index)){
  getSharedPreferences("native_audio",MODE_PRIVATE).edit().putString("state",state).putInt("index",index).putInt("total",queue.length())
   .putString("bookId",item?.optString("bookId","")?:"").putInt("chapter",item?.optInt("chapter",0)?:0).putInt("verse",item?.optInt("verse",0)?:0).apply()
 }
 private fun notification():Notification {
  val item=queue.optJSONObject(index)
  val label=if(item==null)"Bible reading" else "${item.optString("bookId")} ${item.optInt("chapter")}:${item.optInt("verse")}"
  val open=PendingIntent.getActivity(this,1,Intent(this,MainActivity::class.java),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  val pause=PendingIntent.getService(this,2,Intent(this,BibleAudioService::class.java).setAction(PAUSE),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  val stop=PendingIntent.getService(this,3,Intent(this,BibleAudioService::class.java).setAction(STOP),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  val previous=PendingIntent.getService(this,4,Intent(this,BibleAudioService::class.java).setAction(PREV),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  val next=PendingIntent.getService(this,5,Intent(this,BibleAudioService::class.java).setAction(NEXT),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  return NotificationCompat.Builder(this,"bible_audio").setSmallIcon(android.R.drawable.ic_media_play).setContentTitle("BIBLE INSIGHT").setContentText(label).setContentIntent(open).setOngoing(true)
   .addAction(android.R.drawable.ic_media_previous,"Previous",previous).addAction(android.R.drawable.ic_media_pause,"Pause",pause)
   .addAction(android.R.drawable.ic_media_next,"Next",next).addAction(android.R.drawable.ic_menu_close_clear_cancel,"Stop",stop).build()
 }
 private fun refresh(){(getSystemService(NOTIFICATION_SERVICE) as NotificationManager).notify(ID,notification())}
 override fun onDestroy(){handler.removeCallbacksAndMessages(null);tts?.stop();tts?.shutdown();super.onDestroy()}
 override fun onBind(intent:Intent?):IBinder?=null
}
