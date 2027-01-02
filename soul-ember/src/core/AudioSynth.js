/** Original procedural audio only: no samples, downloads, or copyrighted recordings. */
class SoulAudio{
 constructor(){this.ctx=null;this.masterGain=null;this.musicGain=null;this.sfxGain=null;this.ambienceGain=null;this.scene='menu';this.step=0;this.timer=null;this.drone=null;this.mix={master:.75,music:.55,sfx:.8,ambience:.5};this.last={};this.activeVoices=0;this.maxVoices=14;this.biome=0;this.ambienceTimer=null;this._unlockBound=false;this.bindTouchUnlock();}
 bindTouchUnlock(){if(this._unlockBound||typeof document==='undefined')return;this._unlockBound=true;const unlock=()=>{if(this.ctx&&this.ctx.state==='suspended'){this.ctx.resume().catch(()=>{});try{const b=this.ctx.createBuffer(1,1,22050),s=this.ctx.createBufferSource();s.buffer=b;s.connect(this.ctx.destination);s.start(0);}catch(_){}}};for(const ev of['touchstart','pointerdown','keydown'])document.addEventListener(ev,unlock,{passive:true});}
 init(){if(this.ctx)return;try{const C=window.AudioContext||window.webkitAudioContext;this.ctx=new C();const compressor=this.ctx.createDynamicsCompressor();compressor.threshold.value=-14;compressor.ratio.value=8;compressor.knee.value=6;compressor.attack.value=0.002;compressor.release.value=0.12;compressor.connect(this.ctx.destination);this.masterGain=this.ctx.createGain();this.masterGain.connect(compressor);this.musicGain=this.ctx.createGain();this.sfxGain=this.ctx.createGain();this.ambienceGain=this.ctx.createGain();for(const bus of [this.musicGain,this.sfxGain,this.ambienceGain])bus.connect(this.masterGain);this.initCathedralReverb();this.setMix(this.mix);this.startDrone();}catch(error){console.warn('Web Audio unavailable:',error);}}
 initCathedralReverb(){
  if(!this.ctx||!this.musicGain||this.reverbIn)return;
  try{
   const inNode=this.ctx.createGain(),d1=this.ctx.createDelay(1.0),d2=this.ctx.createDelay(1.0),fb1=this.ctx.createGain(),fb2=this.ctx.createGain(),lp=this.ctx.createBiquadFilter(),wet=this.ctx.createGain();
   d1.delayTime.value=0.29;d2.delayTime.value=0.43;fb1.gain.value=0.42;fb2.gain.value=0.38;lp.type='lowpass';lp.frequency.value=1600;wet.gain.value=0.38;
   inNode.connect(lp);lp.connect(d1);lp.connect(d2);d1.connect(fb1);fb1.connect(d2);d2.connect(fb2);fb2.connect(d1);d1.connect(wet);d2.connect(wet);wet.connect(this.musicGain);
   this.reverbIn=inNode;
  }catch(_){this.reverbIn=null;}
 }
 padChord(freqs,duration=2.4,gain=0.055){
  if(!this.ctx||!this.musicGain)return;
  const now=this.ctx.currentTime,bus=this.reverbIn||this.musicGain;
  const lp=this.ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(520,now);lp.frequency.linearRampToValueAtTime(980,now+duration*0.45);lp.frequency.linearRampToValueAtTime(420,now+duration);
  const env=this.ctx.createGain();env.gain.setValueAtTime(0.0005,now);env.gain.linearRampToValueAtTime(gain,now+Math.min(0.45,duration*0.25));env.gain.exponentialRampToValueAtTime(0.0008,now+duration);
  lp.connect(env);env.connect(bus);env.connect(this.musicGain);
  for(const f of freqs){
   for(const detune of [-7,7]){
    const o=this.ctx.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=detune;o.connect(lp);o.start(now);o.stop(now+duration+0.05);
   }
  }
 }
 resume(){if(this.ctx?.state==='suspended')this.ctx.resume();}
 setMix(mix={}){this.mix={...this.mix,...mix};if(!this.ctx)return;const now=this.ctx.currentTime;for(const [gain,key] of [[this.masterGain,'master'],[this.musicGain,'music'],[this.sfxGain,'sfx'],[this.ambienceGain,'ambience']])gain.gain.setTargetAtTime(this.mix[key],now,.04);}
 setMuted(muted){this.setMix({master:muted?0:(this.mix.master||.75)});}
 setScene(scene){this.scene=scene;this.init();this.resume();this.startMusic();if(this.drone){const freq=scene==='boss'?46:scene==='menu'?55:scene==='danger'?49:41.2;this.drone.frequency.setTargetAtTime(freq,this.ctx.currentTime,.4);}}
 tone(freq,duration=.14,{type='triangle',gain=.18,bus=this.sfxGain,delay=0,slide=1,pan=0}={}){if(!this.ctx||!bus)return;if(bus===this.sfxGain&&this.activeVoices>=this.maxVoices)return;const scale=bus===this.sfxGain?1/Math.sqrt(Math.max(1,this.activeVoices)):1;gain*=scale;if(bus===this.sfxGain){this.activeVoices++;setTimeout(()=>{this.activeVoices=Math.max(0,this.activeVoices-1);},Math.ceil((duration+delay)*1000)+30);}const now=this.ctx.currentTime+delay,o=this.ctx.createOscillator(),g=this.ctx.createGain(),p=this.ctx.createStereoPanner?.();o.type=type;o.frequency.setValueAtTime(Math.max(20,freq),now);o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*slide),now+duration);g.gain.setValueAtTime(Math.max(.001,gain),now);g.gain.exponentialRampToValueAtTime(.001,now+duration);o.connect(g);if(p){p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p);p.connect(bus);}else g.connect(bus);o.start(now);o.stop(now+duration+.02);}
 noise(duration=.15,{gain=.16,frequency=700,bus=this.sfxGain,pan=0}={}){if(!this.ctx||!bus)return;if(bus===this.sfxGain&&this.activeVoices>=this.maxVoices)return;const scale=bus===this.sfxGain?1/Math.sqrt(Math.max(1,this.activeVoices)):1;gain*=scale;if(bus===this.sfxGain){this.activeVoices++;setTimeout(()=>{this.activeVoices=Math.max(0,this.activeVoices-1);},Math.ceil(duration*1000)+30);}const size=Math.ceil(this.ctx.sampleRate*duration),buffer=this.ctx.createBuffer(1,size,this.ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<size;i++)data[i]=(Math.random()*2-1)*(1-i/size);const source=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter(),g=this.ctx.createGain(),p=this.ctx.createStereoPanner?.();source.buffer=buffer;filter.type='bandpass';filter.frequency.value=frequency;g.gain.value=gain;source.connect(filter);filter.connect(g);if(p){p.pan.value=pan;g.connect(p);p.connect(bus);}else g.connect(bus);source.start();}
 play(event,params={}){if(!this.ctx)return;this.resume();const now=performance.now(),limit=event==='enemyCue'?70:20;if(now-(this.last[event]||0)<limit)return;this.last[event]=now;const pan=params.pan||0;
  if(event==='uiHover')this.tone(620,.035,{gain:.045,pan});
  else if(event==='uiClick')this.tone(920,.06,{gain:.1,slide:.72,pan});
  else if(event==='shoot'){
   if(params.kind==='plasma'){this.tone(920,.18,{type:'sawtooth',gain:.26,slide:.45,pan});this.noise(.14,{gain:.18,frequency:3200,pan});}
   else if(params.kind==='cleaver'){this.tone(140,.25,{type:'sawtooth',gain:.32,slide:.3,pan});this.noise(.2,{gain:.25,frequency:450,pan});}
   else if(params.kind==='ballista'){this.tone(420,.22,{type:'triangle',gain:.28,slide:.25,pan});this.noise(.18,{gain:.22,frequency:1200,pan});}
   else if(params.kind==='monolith'){this.tone(260,.35,{type:'triangle',gain:.3,slide:.4,pan});this.tone(980,.25,{type:'sine',gain:.2,slide:.7,pan});}
   else if(params.kind==='wraithSpirit'){this.tone(380,.28,{type:'sine',gain:.22,slide:1.35,pan});this.noise(.15,{gain:.14,frequency:1800,pan});}
   else if(params.kind==='thunderbolt'){this.tone(880,.14,{type:'sawtooth',gain:.24,slide:1.6,pan});this.noise(.12,{gain:.2,frequency:2800,pan});}
   else if(params.kind==='alembic'){this.tone(280,.22,{type:'triangle',gain:.24,slide:.55,pan});this.noise(.18,{gain:.18,frequency:950,pan});}
   else if(params.kind==='doomsdayWave'){this.tone(130,.45,{type:'sawtooth',gain:.34,slide:.65,pan});this.tone(390,.38,{type:'triangle',gain:.24,delay:.05,slide:.85,pan});}
   else{
     const k=params.kind;
     const base={bolt:510,cleave:180,arrow:760,shard:680,spirit:420,chain:880,flask:230,wave:310}[k]||440;
     this.tone(base,.11,{gain:.16,slide:.42,pan});
     if(k==='cleave'){this.tone(1180,.18,{type:'sine',gain:.12,slide:.82,pan});this.noise(.09,{gain:.1,frequency:1800,pan});}
     else if(k==='flask'){this.noise(.12,{gain:.16,frequency:4400,pan});this.tone(2400,.08,{type:'triangle',gain:.09,slide:.65,pan});}
     else if(k==='chain'){this.tone(72,.18,{type:'sawtooth',gain:.18,slide:.4,pan});this.noise(.1,{gain:.14,frequency:3000,pan});}
     else if(k==='arrow'){this.tone(260,.06,{type:'triangle',gain:.14,slide:.45,pan});this.noise(.05,{gain:.09,frequency:1400,pan});}
    }
  }
  else if(event==='skill'){this.tone(params.slot?330:540,.28,{type:'sawtooth',gain:.22,slide:1.8,pan});this.noise(.12,{gain:.08,frequency:1300,pan});}
  else if(event==='hurt'){this.tone(115,.17,{type:'sawtooth',gain:.28,slide:.25});this.noise(.1,{gain:.18,frequency:240});}
  else if(event==='dash')this.noise(.18,{gain:.2,frequency:1100,pan});
  else if(event==='ultimate'){[110,220,330,440].forEach((f,i)=>this.tone(f,.65,{type:i?'triangle':'sawtooth',gain:.24,delay:i*.045,slide:.6}));}
  else if(event==='pickup')this.tone(params.kind==='gold'?1046:720,.18,{gain:.16,slide:1.3,pan});
  else if(event==='level')for(const [i,f] of [330,440,554,660].entries())this.tone(f,.3,{gain:.15,delay:i*.07});
  else if(event==='chest')for(const [i,f] of [392,523,659,784].entries())this.tone(f,.4,{gain:.17,delay:i*.06});
  else if(event==='perfectDodge'){this.tone(1320,.35,{type:'sine',gain:.22,slide:.5,pan});this.noise(.25,{gain:.15,frequency:2400,pan});}
  else if(event==='guardBreak'){this.tone(880,.2,{type:'sawtooth',gain:.25,slide:1.5,pan});this.tone(1760,.15,{type:'triangle',gain:.2,slide:.6,pan});this.noise(.12,{gain:.18,frequency:800,pan});}
  else if(event==='deathDefied'){this.tone(90,.8,{type:'sawtooth',gain:.4,slide:.4,pan});[220,330,440,660].forEach((f,i)=>this.tone(f,.6,{type:'triangle',gain:.22,delay:i*.05,slide:1.2,pan}));this.noise(.3,{gain:.25,frequency:600,pan});}
  else if(event==='thornlingSpawn'){this.tone(1150,.14,{type:'triangle',gain:.22,slide:1.6,pan});this.tone(1480,.12,{type:'sine',gain:.18,delay:.04,slide:1.4,pan});this.noise(.12,{gain:.15,frequency:2600,pan});}
  else if(event==='frostShatterSoul'){this.tone(1560,.22,{type:'sine',gain:.25,slide:.3,pan});this.tone(2080,.18,{type:'triangle',gain:.2,delay:.03,slide:.4,pan});this.noise(.16,{gain:.22,frequency:4800,pan});}
  else if(event==='stormArc'){this.tone(320,.18,{type:'sawtooth',gain:.26,slide:2.1,pan});this.tone(780,.14,{type:'sawtooth',gain:.2,delay:.02,slide:.6,pan});this.noise(.18,{gain:.24,frequency:3400,pan});}
  else if(event==='alchemistHeal'){this.tone(420,.22,{type:'sine',gain:.18,slide:1.5,pan});this.tone(630,.26,{type:'sine',gain:.16,delay:.06,slide:1.3,pan});this.noise(.1,{gain:.08,frequency:1200,pan});}
  else if(event==='bellDeflect'){this.tone(660,.35,{type:'triangle',gain:.32,slide:.75,pan});this.tone(1320,.28,{type:'sine',gain:.25,delay:.04,slide:.9,pan});this.noise(.15,{gain:.16,frequency:1800,pan});}
  else if(event==='motePickup'){const f=params.kind==='crest'?1320:params.kind==='spark'?1180:params.kind==='aegis'?940:840;this.tone(f,.25,{type:'triangle',gain:.2,slide:1.4,pan});}
  else if(event==='enemyCue'){
   const boss=params.boss,attack=params.attack||'';
   if(attack.includes('golem-slam')){
    this.tone(45,.72,{type:'sawtooth',gain:.35,slide:.42,pan});
    this.noise(.38,{gain:.26,frequency:150,pan});
   }else if(attack.includes('hulk-slam')){
    this.tone(70,.65,{type:'sawtooth',gain:.32,slide:.38,pan});
    this.noise(.42,{gain:.28,frequency:180,pan});
   }else if(attack.includes('siren-scream')){
    this.tone(880,.55,{type:'sine',gain:.26,slide:1.5,pan});
    this.tone(1320,.45,{type:'sine',gain:.18,delay:.08,slide:.85,pan});
   }else if(attack.includes('siren-bolt')){
    this.tone(680,.2,{type:'triangle',gain:.2,slide:.5,pan});
    this.noise(.15,{gain:.14,frequency:1400,pan});
   }else if(attack.includes('shifter')){
    this.tone(90,.32,{type:'sawtooth',gain:.28,slide:1.5,pan});
    this.noise(.24,{gain:.22,frequency:420,pan});
   }else if(attack.includes('weaver-web')){
    this.tone(480,.38,{type:'sine',gain:.22,slide:.75,pan});
    this.noise(.28,{gain:.16,frequency:2200,pan});
   }else if(attack.includes('weaver-spore')){
    this.tone(260,.32,{type:'triangle',gain:.2,slide:.45,pan});
    this.noise(.2,{gain:.18,frequency:850,pan});
   }else if(attack.includes('priest')){
    this.tone(523,.42,{type:'triangle',gain:.22,slide:1.25,pan});
    this.tone(784,.32,{type:'sine',gain:.18,delay:.08,slide:.95,pan});
   }else{
    const base=boss?62:attack.includes('ring')?280:attack.includes('charge')?95:170;
    this.tone(base,(boss ? .65 : .24),{type:boss?'sawtooth':'triangle',gain:(boss ? .3 : .12),slide:(boss ? .55 : 1.4),pan});
   }
  }
  else if(event==='bossPhase'){
   [73.4,98,130.8,164.8,220].forEach((f,i)=>this.tone(f,1.1,{type:'sawtooth',gain:.28,delay:i*.06,slide:.62}));
   [261.6,329.6,392].forEach((f,i)=>this.tone(f,.9,{type:'triangle',gain:.18,delay:.1+i*.05,slide:1.05}));
   this.noise(.4,{gain:.2,frequency:650});
  }
  else if(event==='victory')for(const [i,f] of [220,330,440,554,660].entries())this.tone(f,1,{gain:.2,delay:i*.12,bus:this.musicGain});
  else if(event==='defeat'){this.tone(146,1.4,{type:'sawtooth',gain:.22,slide:.3,bus:this.musicGain});}
  else if(event==='shifterUnburrow'){
   this.tone(55,.45,{type:'sawtooth',gain:.34,slide:.35,pan});
   this.noise(.35,{gain:.28,frequency:320,pan});
  }
  else if(event==='altarPact'){
   [110,82,55].forEach((f,i)=>this.tone(f,.45,{type:'sawtooth',gain:.24,delay:i*.08,slide:.65,pan}));
   this.noise(.3,{gain:.15,frequency:180,pan});
  }
  else if(event==='trialStart'){
   this.tone(180,.5,{type:'sawtooth',gain:.28,slide:1.2,pan});
   this.tone(216,.5,{type:'triangle',gain:.22,delay:.1,slide:1.1,pan});
  }
  else if(event==='trialComplete'){
   [523,659,784,1046].forEach((f,i)=>this.tone(f,.48,{type:'triangle',gain:.2,delay:i*.07,pan}));
  }
  else if(event==='campfireRest'){
   this.tone(440,.35,{type:'sine',gain:.2,slide:1.15,pan});
   this.noise(.25,{gain:.12,frequency:850,pan});
  }
   else if(event==='comboRank'){
    const r=params.rank||'C';
    if(r==='C'||r==='B')this.tone(660,.12,{type:'triangle',gain:.16,slide:1.3});
    else if(r==='A'){this.tone(660,.1,{type:'triangle',gain:.18});this.tone(880,.18,{type:'triangle',gain:.22,delay:.08,slide:1.2});}
    else if(r==='S'){[587,880,1174].forEach((f,i)=>this.tone(f,.22,{type:'triangle',gain:.22,delay:i*.07,slide:1.15}));}
    else if(r==='SS'||r==='SSS'){[659,987,1318,1760].forEach((f,i)=>this.tone(f,.28,{type:'sine',gain:.25,delay:i*.06,slide:1.2}));this.noise(.15,{gain:.08,frequency:3200});}
   }
   
   
   else if(event==='reaperSoul'){
    this.tone(840,.38,{type:'sine',gain:.25,slide:1.5,pan});
    this.noise(.24,{gain:.18,frequency:2400,pan});
   }
   else if(event==='lightningFlash'){
    this.tone(65,.35,{type:'sawtooth',gain:.36,slide:.3,pan});
    this.noise(.28,{gain:.32,frequency:3400,pan});
   }
   else if(event==='phaseBlink'){
    this.tone(1280,.28,{type:'sine',gain:.22,slide:.4,pan});
    this.noise(.15,{gain:.18,frequency:3800,pan});
   }
   else if(event==='siphonDetonate'){
    this.tone(42,.85,{type:'sawtooth',gain:.42,slide:.3,pan});
    this.noise(.45,{gain:.32,frequency:220,pan});
   }
   else if(event==='timeDilationBubble'){
    this.tone(220,.6,{type:'sine',gain:.24,slide:1.8,pan});
    this.tone(440,.5,{type:'triangle',gain:.18,delay:.06,slide:.5,pan});
   }
   else if(event==='malakorSolarFlares'){
    this.tone(520,.38,{type:'triangle',gain:.28,slide:1.4,pan});
    this.noise(.2,{gain:.18,frequency:2400,pan});
   }
   else if(event==='malakorBeamSweep'){
    this.tone(180,.65,{type:'sawtooth',gain:.35,slide:1.9,pan});
    this.noise(.4,{gain:.26,frequency:1800,pan});
   }
   else if(event==='malakorSingularity'){
    this.tone(48,.9,{type:'sawtooth',gain:.38,slide:.35,pan});
    this.noise(.5,{gain:.28,frequency:180,pan});
   }
   else if(event==='malakorSupernova'){
    this.tone(55,1.4,{type:'sawtooth',gain:.45,slide:.25,pan});
    [220,330,440,660,880].forEach((f,i)=>this.tone(f,.7,{type:'triangle',gain:.24,delay:i*.06,slide:1.2,pan}));
    this.noise(.6,{gain:.35,frequency:2400,pan});
   }
   else if(event==='malakorEclipseScythe'){
    this.tone(110,.35,{type:'sawtooth',gain:.32,slide:.45,pan});
    this.noise(.25,{gain:.24,frequency:900,pan});
   }
   else if(event==='devourerCharge'){
    this.tone(60,.8,{type:'sawtooth',gain:.38,slide:.6,pan});
    this.noise(.5,{gain:.34,frequency:350,pan});
   }
   else if(event==='alembicDetonate'){
    this.tone(280,.28,{type:'sawtooth',gain:.28,slide:.45,pan});
    this.noise(.32,{gain:.26,frequency:720,pan});
   }
   else if(event==='harmonicPulse'){
    this.tone(65,.55,{type:'sine',gain:.35,slide:.4,pan});
    this.tone(520,.45,{type:'triangle',gain:.25,delay:.04,slide:2.0,pan});
    this.noise(.3,{gain:.18,frequency:1200,pan});
   }
   else if(event==='weaponMorph'){
    this.tone(55,1.2,{type:'sawtooth',gain:.34,slide:.65});
    [220,330,440,660,880].forEach((f,i)=>{
     this.tone(f,.65,{type:'triangle',gain:.24,delay:i*.08,slide:1.08});
     this.tone(f*2,.45,{type:'sine',gain:.12,delay:i*.08+.02,slide:1.0});
    });
    this.noise(.4,{gain:.15,frequency:2800});
   }
   else if(event==='shootPlasma'){
    this.tone(920,.18,{type:'sawtooth',gain:.26,slide:.45,pan});
    this.noise(.14,{gain:.18,frequency:3200,pan});
   }
   else if(event==='faultErupt'){
    this.tone(48,.75,{type:'sawtooth',gain:.38,slide:.35,pan});
    this.noise(.55,{gain:.32,frequency:180,pan});
   }
   else if(event==='ballistaSplinter'){
    this.tone(580,.16,{type:'triangle',gain:.22,slide:.38,pan});
    this.noise(.22,{gain:.25,frequency:1600,pan});
   }
   else if(event==='monolithCascade'){
    this.tone(1480,.45,{type:'sine',gain:.25,slide:.85,pan});
    this.tone(220,.65,{type:'triangle',gain:.32,delay:.05,slide:.45,pan});
    this.noise(.35,{gain:.18,frequency:600,pan});
   }
   else if(event==='reaction'){
    if(params.kind==='combustion'){
     this.tone(85,.5,{type:'sawtooth',gain:.35,slide:.3,pan});
     this.noise(.4,{gain:.3,frequency:320,pan});
    }else if(params.kind==='superconductor'){
     this.tone(1320,.35,{type:'sine',gain:.28,slide:1.4,pan});
     this.noise(.25,{gain:.22,frequency:2800,pan});
    }else if(params.kind==='sanctifiedAegis'){
     [440,660,880].forEach((f,i)=>this.tone(f,.4,{type:'triangle',gain:.25,delay:i*.05,pan}));
     this.noise(.3,{gain:.2,frequency:1400,pan});
    }
   }
   else if(event==='relicSetBonus'){
    [330,440,554,659,880].forEach((f,i)=>this.tone(f,.5,{type:'sine',gain:.22,delay:i*.06,pan}));
    this.noise(.3,{gain:.15,frequency:2400,pan});
   }
   else if(event==='thermalShock'){
    this.tone(140,.35,{type:'sawtooth',gain:.3,slide:.5,pan});
    this.tone(880,.25,{type:'sine',gain:.22,delay:.02,slide:.2,pan});
    this.noise(.4,{gain:.28,frequency:3600,pan});
   }
   else if(event==='midasGreedTrigger'){
    [587,880,1174].forEach((f,i)=>this.tone(f,.25,{type:'triangle',gain:.2,delay:i*.04,pan}));
    this.noise(.15,{gain:.12,frequency:1800,pan});
   }
   else if(event==='companionSummon'){
    [392,523,659,784,1046].forEach((f,i)=>this.tone(f,.45,{type:'sine',gain:.2,delay:i*.05,pan}));
    this.noise(.25,{gain:.14,frequency:1600,pan});
   }
   else if(event==='companionStrike'){
    this.tone(320,.15,{type:'sawtooth',gain:.22,slide:1.5,pan});
    this.noise(.12,{gain:.18,frequency:2200,pan});
   }
   else if(event==='companionIntercept'){
    this.tone(1174,.3,{type:'triangle',gain:.28,slide:.7,pan});
    this.noise(.15,{gain:.16,frequency:3200,pan});
   }
   
    else if(event==='voidCitadelEnter'){
     [110,220,330,440,659,880,1318].forEach((f,i)=>this.tone(f,.6,{type:'triangle',gain:.22,delay:i*.07,slide:1.02}));
     this.tone(55,1.2,{type:'sine',gain:.35,slide:.95});
     this.noise(.65,{gain:.2,frequency:1200});
    }
    else if(event==='gravityWellPulse'){
     this.tone(48,.4,{type:'sawtooth',gain:.25,slide:1.6,pan});
     this.tone(196,.3,{type:'sine',gain:.2,delay:.04,pan});
     this.noise(.3,{gain:.15,frequency:800,pan});
    }
    else if(event==='bossAwaken'){
    // Procedural Cathedral Organ + Low Brass Entrance Chord Progression
    [36.7,55,73.4,110].forEach((f,i)=>this.tone(f,1.4,{type:'sawtooth',gain:.32,delay:i*.04,slide:.75}));
    [146.8,174.6,220,293.7].forEach((f,i)=>this.tone(f,1.2,{type:'triangle',gain:.16,delay:.06+i*.03,slide:.98}));
    this.noise(.85,{gain:.25,frequency:280});
    this.tone(45,1.0,{type:'sine',gain:.38,slide:.65});
    setTimeout(()=>{
     if(!this.ctx)return;
     [58.3,87.3,116.5,174.6,233].forEach((f,i)=>this.tone(f,1.3,{type:i%2?'triangle':'sawtooth',gain:.26,delay:i*.035,slide:.85}));
     this.noise(.5,{gain:.18,frequency:450});
    },480);
   }
 }
 setBiomeAmbience(biome=0){
  this.biome=biome%8;
  if(!this.ctx)return;
  const droneFreqs=[41.2,36.7,49.0,32.7,55.0,61.7,38.9,43.65];
  if(this.drone)this.drone.frequency.setTargetAtTime(droneFreqs[this.biome]||41.2,this.ctx.currentTime,.5);
  this.startAmbience();
 }
 startAmbience(){
  if(this.ambienceTimer||!this.ctx)return;
  const tick=()=>{
   if(!this.ctx){this.ambienceTimer=null;return;}
   const b=(this.biome||0)%8;
   if(b===0){this.noise(.25,{gain:.035,frequency:420,bus:this.ambienceGain});}
   else if(b===1){this.tone(1400+Math.random()*700,.14,{type:'sine',gain:.045,bus:this.ambienceGain,slide:.78,pan:(Math.random()*2-1)*.6});}
   else if(b===2){this.noise(.6,{gain:.045,frequency:680+Math.random()*300,bus:this.ambienceGain});}
   else if(b===3){this.tone(220,.8,{type:'sine',gain:.035,bus:this.ambienceGain,slide:1.08});this.tone(330,.7,{type:'triangle',gain:.025,delay:.1,bus:this.ambienceGain,slide:.96});}
   else if(b===4){this.noise(.48,{gain:.035,frequency:900+Math.random()*350,bus:this.ambienceGain});this.tone(440+Math.random()*60,.32,{type:'sine',gain:.022,delay:.08,bus:this.ambienceGain,slide:.94});}
   else if(b===5){this.tone(1820+Math.random()*420,.38,{type:'sine',gain:.028,bus:this.ambienceGain,slide:.99,pan:(Math.random()*2-1)*.7});this.tone(2420,.25,{type:'triangle',gain:.016,delay:.12,bus:this.ambienceGain,slide:.97});}
   else if(b===6){this.tone(92,.28,{type:'sawtooth',gain:.032,bus:this.ambienceGain,slide:.45});this.noise(.16,{gain:.04,frequency:310,bus:this.ambienceGain});}
   else if(b===7){this.tone(293.7,.9,{type:'sine',gain:.028,bus:this.ambienceGain,slide:1.02});this.tone(440,.85,{type:'triangle',gain:.02,delay:.15,bus:this.ambienceGain,slide:.99});}
   this.ambienceTimer=setTimeout(tick,1500+Math.random()*1300);
  };
  tick();
 }
 startDrone(){if(!this.ctx||this.drone)return;const o=this.ctx.createOscillator(),g=this.ctx.createGain(),filter=this.ctx.createBiquadFilter();o.type='sawtooth';o.frequency.value=55;filter.type='lowpass';filter.frequency.value=180;g.gain.value=.025;o.connect(filter);filter.connect(g);g.connect(this.ambienceGain);o.start();this.drone=o;}
 startMusic(){
  if(this.timer||!this.ctx)return;
  const worldScales=[
   [1,1.189,1.335,1.498,1.782,2,1.498,1.189],
   [1,1.122,1.189,1.498,1.587,1.498,1.189,1.122],
   [1,1.059,1.189,1.498,1.587,1.498,1.335,1.189],
   [1,1.059,1.414,1.498,1.888,1.414,1.059,1.498],
   [1,1.059,1.26,1.498,1.587,1.26,1.059,1.498],
   [1,1.189,1.335,1.498,1.782,2,1.782,1.498],
   [1,1.122,1.414,1.498,1.682,1.414,1.122,1.498],
   [1,1.26,1.498,1.888,2,1.888,1.498,1.26]
  ];
  const tick=()=>{
   if(!this.ctx){this.timer=null;return;}
   const scene=this.scene,b=(this.biome||0)%8;
   const bpm=scene==='boss'?142:scene==='danger'?126:scene==='menu'?74:108;
   const beatMs=(60/bpm)*250;
   const step=this.step++%32;
   const bar=Math.floor(step/8)%4;
   const roots=scene==='boss'?[55,58.27,49,51.91]:scene==='menu'?[55,65.41,61.74,49]:[55,49,43.65,51.91];
   const root=roots[bar]*(1+(b%4)*0.015);
   const scale=worldScales[b]||worldScales[0];
   const mBus=this.reverbIn||this.musicGain;

   // Lush cathedral organ/choir chord pad on every new bar
   if(step%8===0){
    const chordDur=(beatMs*8)/1000;
    const third=scene==='boss'?1.059:1.189;
    this.padChord([root*2,root*2*third,root*2*1.498,root*4],chordDur*1.08,scene==='menu'?0.036:scene==='boss'?0.048:0.034);
    // Warm cathedral bell shimmer on bar downbeat
    this.tone(root*8,chordDur*0.7,{type:'sine',gain:scene==='menu'?0.032:0.04,bus:mBus,slide:0.996,pan:bar%2?-0.35:0.35});
   }

   // Sub-bass pulse & war drums
   if(step%4===0){
    this.tone(root,0.46,{type:'sine',gain:scene==='boss'?0.19:0.13,bus:this.musicGain,slide:0.94});
    if(scene!=='menu')this.tone(108,0.12,{type:'sine',gain:scene==='boss'?0.22:0.13,bus:this.musicGain,slide:0.32});
   }
   if(scene==='boss'&&(step%4===2||step%8===7)){
    this.tone(86,0.09,{type:'sine',gain:0.14,bus:this.musicGain,slide:0.38});
    this.noise(0.06,{gain:0.075,frequency:290,bus:this.musicGain});
   }else if(scene==='danger'&&step%8===4){
    this.noise(0.07,{gain:0.06,frequency:420,bus:this.musicGain});
   }else if(scene==='exploration'&&step%8===6){
    this.noise(0.04,{gain:0.03,frequency:1200,bus:this.musicGain});
   }

   // Evolving stereo harp / lute arpeggio through cathedral reverb
   if(step%2===0){
    const idx=(step/2)%scale.length;
    const freq=root*4*scale[idx];
    const pan=Math.sin(step*0.7)*0.45;
    this.tone(freq,scene==='menu'?0.52:0.28,{type:'triangle',gain:scene==='menu'?0.042:0.068,bus:mBus,slide:0.995,pan});
    if(scene==='boss'&&(step%4===2)){
     this.tone(freq*2,0.16,{type:'sine',gain:0.036,bus:mBus,slide:0.99,pan:-pan});
    }
   }

   // Haunting high lead phrase on bars 1 & 3
   if((bar===1||bar===3)&&(step%8===3||step%8===6)){
    const leadNote=root*4*scale[(bar+step)%scale.length]*1.5;
    this.tone(leadNote,0.62,{type:'sine',gain:scene==='menu'?0.03:0.045,bus:mBus,slide:0.992,pan:bar===1?0.3:-0.3});
   }

   this.timer=setTimeout(tick,beatMs);
  };
  tick();
 }
 stopMusic(){clearTimeout(this.timer);this.timer=null;}
 heartbeat(intensity=0.5){
  if(!this.ctx)return;
  const now=performance.now();
  if(now-(this.last.heartbeat||0)<650/(1+intensity*0.8))return;
  this.last.heartbeat=now;
  this.tone(60,.12,{type:'sine',gain:Math.min(.35,.15+intensity*.2),slide:.5});
  setTimeout(()=>{
   if(this.ctx)this.tone(48,.16,{type:'sine',gain:Math.min(.28,.1+intensity*.18),slide:.6});
  },140);
 }
 panFromPlayer(ex,ez,px,pz){
  const dx=Number(ex)-Number(px);
  return Math.max(-1,Math.min(1,(dx||0)/12));
 }
}

export const AudioSys=new SoulAudio();
