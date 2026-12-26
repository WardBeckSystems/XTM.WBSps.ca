/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{C as e}from"./looks-C1m70QVR.js";var t=1,n=8,r=40,i=`wbs.m460Router.consoleState.v1`,a=[{identifier:`program`,shortLabel:`PGM`,fullName:`Program Stereo Bus`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-program`},{identifier:`subgroup-1`,shortLabel:`SUB 1`,fullName:`Subgroup Bus 1`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-bus`},{identifier:`subgroup-2`,shortLabel:`SUB 2`,fullName:`Subgroup Bus 2`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-bus`},{identifier:`subgroup-3`,shortLabel:`SUB 3`,fullName:`Subgroup Bus 3`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-bus`},{identifier:`subgroup-4`,shortLabel:`SUB 4`,fullName:`Subgroup Bus 4`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-bus`},{identifier:`auxiliary-1`,shortLabel:`AUX 1`,fullName:`Auxiliary Send 1`,group:`auxiliary`,defaultBeforeFader:!1,accentClass:`m460-accent-auxiliary`},{identifier:`auxiliary-2`,shortLabel:`AUX 2`,fullName:`Auxiliary Send 2`,group:`auxiliary`,defaultBeforeFader:!1,accentClass:`m460-accent-auxiliary`},{identifier:`auxiliary-3`,shortLabel:`AUX 3`,fullName:`Auxiliary Send 3`,group:`auxiliary`,defaultBeforeFader:!0,accentClass:`m460-accent-auxiliary`},{identifier:`auxiliary-4`,shortLabel:`AUX 4`,fullName:`Auxiliary Send 4`,group:`auxiliary`,defaultBeforeFader:!0,accentClass:`m460-accent-auxiliary`},{identifier:`foldback-1`,shortLabel:`FB 1`,fullName:`Foldback Studio 1`,group:`foldback`,defaultBeforeFader:!0,accentClass:`m460-accent-foldback`},{identifier:`foldback-2`,shortLabel:`FB 2`,fullName:`Foldback Studio 2`,group:`foldback`,defaultBeforeFader:!0,accentClass:`m460-accent-foldback`},{identifier:`interruptible-1`,shortLabel:`IFB 1`,fullName:`Interruptible Foldback 1`,group:`interruptible`,defaultBeforeFader:!0,accentClass:`m460-accent-interruptible`},{identifier:`interruptible-2`,shortLabel:`IFB 2`,fullName:`Interruptible Foldback 2`,group:`interruptible`,defaultBeforeFader:!0,accentClass:`m460-accent-interruptible`}],o=a.filter(e=>e.group!==`bus`),s=a.filter(e=>e.group===`bus`),c=[{variant:`M460M`,label:`HOST 1`,sourceKind:`voice-pulse`,inputMode:`MIC`},{variant:`M460M`,label:`HOST 2`,sourceKind:`silent`,inputMode:`MIC`},{variant:`M460A`,label:`GUEST A`,sourceKind:`tone-400`,inputMode:`MIC`},{variant:`M460A`,label:`GUEST B`,sourceKind:`silent`,inputMode:`MIC`},{variant:`M460`,label:`REMOTE 1`,sourceKind:`tone-1000`,inputMode:`LINE`},{variant:`M460`,label:`REMOTE 2`,sourceKind:`silent`,inputMode:`LINE`},{variant:`M460A`,label:`PLAYBACK`,sourceKind:`pink-noise`,inputMode:`LINE`},{variant:`M460M`,label:`STINGERS`,sourceKind:`silent`,inputMode:`LINE`}];function l(e,t,n){return Number.isFinite(e)?Math.min(n,Math.max(t,e)):t}function u(e){return e<=-90?0:10**(e/20)}function d(e){let t=l(e,0,1);return t<=.005?-96:t>=.75?(t-.75)/.25*10:-60*(1-t/.75)**1.85}function f(e){if(e<=-85)return`-INF`;let t=Math.round(e*10)/10;return`${t>0?`+`:``}${t.toFixed(1)} dB`}function p(){let e={};for(let t of a)e[t.identifier]=!1;return e}function m(){let e={};for(let t of a)e[t.identifier]={assigned:!1,level:.75,beforeFader:t.defaultBeforeFader};return e}function h(e){let t=c[e]??{variant:`M460`,label:`CH ${e+1}`,sourceKind:`silent`,inputMode:`LINE`},n=p(),r=m();return n.program=e<6||e===6,e<2?(n[`subgroup-1`]=!0,n[`foldback-1`]=!0,n[`interruptible-1`]=!0,r[`foldback-1`]={assigned:!0,level:.72,beforeFader:!0},r[`interruptible-1`]={assigned:!0,level:.78,beforeFader:!0}):e<4?(n[`subgroup-2`]=!0,n[`foldback-2`]=!0,n[`interruptible-2`]=!0,r[`foldback-2`]={assigned:!0,level:.72,beforeFader:!0},r[`interruptible-2`]={assigned:!0,level:.78,beforeFader:!0}):e<6?(n[`subgroup-3`]=!0,n[`auxiliary-1`]=!0,r[`auxiliary-1`]={assigned:!0,level:.68,beforeFader:!1}):(n[`subgroup-4`]=!0,n[`auxiliary-2`]=!0,r[`auxiliary-2`]={assigned:!0,level:.65,beforeFader:!1}),{channelNumber:e+1,variant:t.variant,label:t.label,sourceKind:t.sourceKind,tapFlowIdentifier:``,inputMode:t.inputMode,gainDecibels:0,phaseInverted:!1,highPassEnabled:e<4,highPassHertz:80,equaliser:{enabled:t.variant!==`M460`,lowDecibels:0,lowMidDecibels:0,highMidDecibels:0,highDecibels:0},soundReinforcementDirectOut:!1,panEnabled:!0,panPosition:0,faderLevel:.75,channelOn:e===0||e===2||e===4||e===6,beforeFaderListen:!1,soloActive:!1,busAssignments:n,sendControls:r}}function g(){return a.map((e,t)=>({identifier:e.identifier,shortLabel:e.shortLabel,fullName:e.fullName,group:e.group,level:.78,muted:!1,afterFaderListen:!1,tapRouterOutput:t<12?t+1:0,interruptActive:!1,interruptDimDecibels:-18,programFeedEnabled:e.group===`interruptible`}))}function _(){return{version:1,viewMode:`split`,audioRunning:!1,monitorLevel:.75,monitorDimmed:!1,talkbackLevel:.8,talkbackToFoldback:!1,tapBaseAddress:``,channels:Array.from({length:8},(e,t)=>h(t)),destinations:g(),snapshots:{A:null,B:null,C:null,D:null}}}function v(e,t,n,r){let i=e.channels.map((e,i)=>{if(i!==t)return e;let a=e.sendControls[n];return{...e,busAssignments:{...e.busAssignments,[n]:r},sendControls:{...e.sendControls,[n]:{...a,assigned:r}}}});return{...e,channels:i}}function y(e,t,n,r){let i=e.channels.map((e,i)=>{if(i!==t)return e;let a=e.sendControls[n],o={assigned:r.assigned??a.assigned,level:l(r.level??a.level,0,1),beforeFader:r.beforeFader??a.beforeFader};return{...e,busAssignments:{...e.busAssignments,[n]:o.assigned},sendControls:{...e.sendControls,[n]:o}}});return{...e,channels:i}}function b(e,t,n){let r=e.channels.map((e,r)=>r===t?n(e):e);return{...e,channels:r}}function x(e,t,n){let r=e.destinations.map(e=>e.identifier===t?n(e):e);return{...e,destinations:r}}function S(e,t){let n=e.channels.map((e,n)=>{let r=p(),i=m(),o=(e,t=.75)=>{r[e]=!0,i[e]={...i[e],assigned:!0,level:t}};return t===`all-program`?o(`program`,.75):t===`one-to-one`?o((a[n+1]??a[0]).identifier,.75):t===`mix-minus`?(o(`program`,.75),n!==4&&o(`interruptible-1`,.78),n!==5&&o(`interruptible-2`,.78),n>=2&&o(`foldback-1`,.7),n<2&&o(`foldback-2`,.7),n<4&&o(`auxiliary-1`,.65)):t===`broadcast`&&(o(`program`,.75),n<2?(o(`subgroup-1`,.75),o(`foldback-1`,.72),o(`interruptible-1`,.78)):n<4?(o(`subgroup-2`,.75),o(`foldback-2`,.72),o(`interruptible-2`,.78)):n<6?(o(`subgroup-3`,.75),o(`auxiliary-1`,.68)):(o(`subgroup-4`,.75),o(`auxiliary-2`,.68))),{...e,busAssignments:r,sendControls:i}});return{...e,channels:n}}function C(e,t,n){let r={slot:t,savedAt:new Date().toISOString(),label:n??`MEMORY ${t}`,channels:structuredClone(e.channels),destinations:structuredClone(e.destinations)};return{...e,snapshots:{...e.snapshots,[t]:r}}}function w(e,t){let n=e.snapshots[t];return n?{...e,channels:structuredClone(n.channels),destinations:structuredClone(n.destinations)}:e}function T(e){return e.group!==`interruptible`||!e.interruptActive?1:u(e.interruptDimDecibels)}function E(e){let t=[];for(let n of e.destinations){if(n.tapRouterOutput<1||n.tapRouterOutput>12)continue;let r=[];if(!n.muted)for(let t of e.channels)t.channelOn&&t.inputMode!==`OFF`&&t.busAssignments[n.identifier]&&t.tapFlowIdentifier&&r.push(t.tapFlowIdentifier);t.push({out:n.tapRouterOutput,inputs:r})}return t}function D(e){let t=0;for(let n of e.channels)for(let e of a)n.busAssignments[e.identifier]&&(t+=1);return t}function O(){let e=_();if(typeof localStorage>`u`)return e;try{let t=localStorage.getItem(i);if(!t)return e;let n=JSON.parse(t);return!n||n.version!==1||!Array.isArray(n.channels)||n.channels.length!==8||!Array.isArray(n.destinations)||n.destinations.length!==a.length?e:{...e,...n,audioRunning:!1}}catch{return e}}function k(e){if(typeof localStorage<`u`)try{localStorage.setItem(i,JSON.stringify({...e,audioRunning:!1}))}catch{}}var A=class{currentState;undoStack=[];listeners=new Set;constructor(e){this.currentState=e??O()}getState(){return this.currentState}canUndo(){return this.undoStack.length>0}subscribe(e){return this.listeners.add(e),()=>{this.listeners.delete(e)}}update(e,t=!0){let n=e(this.currentState);n!==this.currentState&&(t&&(this.undoStack.push(this.currentState),this.undoStack.length>40&&this.undoStack.shift()),this.currentState=n,k(n),this.emit())}undo(){let e=this.undoStack.pop();return e?(this.currentState={...e,audioRunning:this.currentState.audioRunning},k(this.currentState),this.emit(),!0):!1}setViewMode(e){this.update(t=>({...t,viewMode:e}),!1)}emit(){for(let e of this.listeners)e(this.currentState)}},j={linear:0,decibels:-96,signalPresent:!1,peakWarning:!1},M=.025;function N(e){let t=e.sampleRate*2,n=e.createBuffer(1,t,e.sampleRate),r=n.getChannelData(0),i=0,a=0,o=0,s=0,c=0,l=0,u=0;for(let e=0;e<t;e+=1){let t=Math.random()*2-1;i=.99886*i+t*.0555179,a=.99332*a+t*.0750759,o=.969*o+t*.153852,s=.8665*s+t*.3104856,c=.55*c+t*.5329522,l=-.7616*l-t*.016898;let n=i+a+o+s+c+l+u+t*.5362;u=t*.115926,r[e]=n*.055}return n}function P(e,t){e.getFloatTimeDomainData(t);let n=0,r=0;for(let e=0;e<t.length;e+=1){let i=Math.abs(t[e]);i>r&&(r=i),n+=i*i}let i=Math.sqrt(n/t.length),a=Math.max(i*1.414,r*.65),o=a>3e-5?20*Math.log10(a):-96;return{linear:Math.min(1,a),decibels:o,signalPresent:o>-52,peakWarning:o>-3}}var F=class{audioContext=null;pinkNoiseBuffer=null;channels=[];destinations=null;talkbackOscillator=null;talkbackModulator=null;talkbackBus=null;monitorGain=null;monitorAnalyser=null;scratchBuffer=new Float32Array(new ArrayBuffer(1024));running=!1;isRunning(){return this.running}async start(e){this.audioContext||this.buildGraph(),this.audioContext&&this.audioContext.state===`suspended`&&await this.audioContext.resume(),this.running=!0,this.applyState(e)}async stop(){this.running=!1,this.audioContext&&this.audioContext.state===`running`&&await this.audioContext.suspend()}dispose(){this.running=!1;for(let e of this.channels)this.teardownChannelSource(e);if(this.talkbackOscillator)try{this.talkbackOscillator.stop()}catch{}if(this.talkbackModulator)try{this.talkbackModulator.stop()}catch{}this.audioContext&&=(this.audioContext.close(),null),this.channels=[],this.destinations=null}applyState(e){if(!this.audioContext||!this.destinations)return;let t=this.audioContext.currentTime,n=e.channels.some(e=>e.soloActive),r=e.channels.some(e=>e.beforeFaderListen),i=e.destinations.some(e=>e.afterFaderListen);for(let r=0;r<e.channels.length;r+=1){let i=e.channels[r],o=this.channels[r];if(!o)continue;o.sourceKind!==i.sourceKind&&this.configureChannelSource(o,i.sourceKind);let s=(i.inputMode===`OFF`?0:i.inputMode===`PAD`?u(-20):i.inputMode===`MIC`?u(6):1)*u(i.gainDecibels);o.inputGain.gain.setTargetAtTime(s,t,M),o.phaseGain.gain.setTargetAtTime(i.phaseInverted?-1:1,t,M);let c=i.highPassEnabled?Math.max(20,i.highPassHertz):10;o.highPassFilter.frequency.setTargetAtTime(c,t,M);let l=i.variant!==`M460`&&i.equaliser.enabled;o.equaliserLow.gain.setTargetAtTime(l?i.equaliser.lowDecibels:0,t,M),o.equaliserLowMid.gain.setTargetAtTime(l&&i.variant===`M460M`?i.equaliser.lowMidDecibels:0,t,M),o.equaliserHighMid.gain.setTargetAtTime(l?i.equaliser.highMidDecibels:0,t,M),o.equaliserHigh.gain.setTargetAtTime(l?i.equaliser.highDecibels:0,t,M);let f=!n||i.soloActive,p=i.channelOn&&f?u(d(i.faderLevel)):0;o.channelFader.gain.setTargetAtTime(p,t,M),o.panner.pan.setTargetAtTime(i.panEnabled?i.panPosition:0,t,M),o.beforeFaderListenSend.gain.setTargetAtTime(+!!i.beforeFaderListen,t,M);for(let e of a){let n=e.identifier,r=!!i.busAssignments[n],a=i.sendControls[n];if(e.group===`bus`)o.beforeSends[n].gain.setTargetAtTime(0,t,M),o.postSends[n].gain.setTargetAtTime(+!!r,t,M);else{let e=r?u(d(a.level)):0,s=a.beforeFader;o.beforeSends[n].gain.setTargetAtTime(s&&i.inputMode!==`OFF`?e:0,t,M),o.postSends[n].gain.setTargetAtTime(s?0:e,t,M)}}}this.talkbackBus&&this.talkbackBus.gain.setTargetAtTime(e.talkbackLevel*.25,t,M);let o=r||i;for(let n of e.destinations){let r=this.destinations[n.identifier];if(!r)continue;let i=T(n);r.duckStage.gain.setTargetAtTime(i,t,M);let a=n.group===`interruptible`&&n.interruptActive||n.group===`foldback`&&e.talkbackToFoldback;r.talkbackInject.gain.setTargetAtTime(+!!a,t,M);let s=n.muted?0:u(d(n.level));r.masterGain.gain.setTargetAtTime(s,t,M),r.afterFaderListenSend.gain.setTargetAtTime(+!!n.afterFaderListen,t,M),r.programMonitorSend.gain.setTargetAtTime(+(n.identifier===`program`&&!o),t,M)}if(this.monitorGain){let n=e.monitorDimmed?u(-18):1,r=u(d(e.monitorLevel))*n*.35;this.monitorGain.gain.setTargetAtTime(r,t,M)}}readMeters(){let e={};for(let t of a)e[t.identifier]=j;if(!this.running||!this.audioContext||!this.destinations||!this.monitorAnalyser)return{channelMeters:Array.from({length:8},()=>j),destinationMeters:e,monitorMeter:j};let t=this.channels.map(e=>P(e.channelAnalyser,this.scratchBuffer)),n={};for(let e of a)n[e.identifier]=P(this.destinations[e.identifier].analyser,this.scratchBuffer);return{channelMeters:t,destinationMeters:n,monitorMeter:P(this.monitorAnalyser,this.scratchBuffer)}}buildGraph(){let e=new(window.AudioContext||window.webkitAudioContext);this.audioContext=e,this.pinkNoiseBuffer=N(e);let t=e.createGain();t.gain.value=.25;let n=e.createAnalyser();n.fftSize=256,t.connect(n),n.connect(e.destination),this.monitorGain=t,this.monitorAnalyser=n;let r=e.createGain();r.connect(t);let i=e.createGain();i.connect(t);let o=e.createOscillator();o.type=`triangle`,o.frequency.value=520;let s=e.createOscillator();s.type=`sine`,s.frequency.value=4.5;let c=e.createGain();c.gain.value=85,s.connect(c),c.connect(o.frequency);let l=e.createGain();l.gain.value=.2,o.connect(l),o.start(),s.start(),this.talkbackOscillator=o,this.talkbackModulator=s,this.talkbackBus=l;let u={};for(let n of a){let r=e.createGain(),a=e.createGain(),o=e.createGain();o.gain.value=0;let s=e.createGain(),c=e.createAnalyser();c.fftSize=256;let d=e.createGain();d.gain.value=0;let f=e.createGain();f.gain.value=+(n.identifier===`program`),r.connect(a),a.connect(s),l.connect(o),o.connect(s),s.connect(c),s.connect(d),d.connect(i),s.connect(f),f.connect(t),u[n.identifier]={sumInput:r,duckStage:a,talkbackInject:o,masterGain:s,analyser:c,afterFaderListenSend:d,programMonitorSend:f}}this.destinations=u,this.channels=[];for(let t=0;t<8;t+=1){let t=e.createGain(),n=e.createGain(),i=e.createBiquadFilter();i.type=`highpass`,i.frequency.value=80,i.Q.value=.707;let o=e.createBiquadFilter();o.type=`lowshelf`,o.frequency.value=100;let s=e.createBiquadFilter();s.type=`peaking`,s.frequency.value=600,s.Q.value=1.2;let c=e.createBiquadFilter();c.type=`peaking`,c.frequency.value=2800,c.Q.value=1.1;let l=e.createBiquadFilter();l.type=`highshelf`,l.frequency.value=9500;let d=e.createGain(),f=e.createGain(),p=e.createStereoPanner(),m=e.createGain(),h=e.createAnalyser();h.fftSize=256;let g=e.createGain();g.gain.value=0,t.connect(n),n.connect(i),i.connect(o),o.connect(s),s.connect(c),c.connect(l),l.connect(d),d.connect(f),d.connect(g),g.connect(r),f.connect(p),p.connect(m),m.connect(h);let _={},v={};for(let t of a){let n=e.createGain();n.gain.value=0;let r=e.createGain();r.gain.value=0,d.connect(n),n.connect(u[t.identifier].sumInput),m.connect(r),r.connect(u[t.identifier].sumInput),_[t.identifier]=n,v[t.identifier]=r}this.channels.push({sourceKind:`silent`,sourceNode:null,oscillator:null,pulseOscillator:null,pulseDepth:null,microphoneStream:null,inputGain:t,phaseGain:n,highPassFilter:i,equaliserLow:o,equaliserLowMid:s,equaliserHighMid:c,equaliserHigh:l,beforeFaderTap:d,channelFader:f,panner:p,postFaderTap:m,channelAnalyser:h,beforeFaderListenSend:g,beforeSends:_,postSends:v})}}teardownChannelSource(e){if(e.sourceNode){try{e.sourceNode.disconnect()}catch{}e.sourceNode=null}if(e.oscillator){try{e.oscillator.stop()}catch{}e.oscillator=null}if(e.pulseOscillator){try{e.pulseOscillator.stop()}catch{}e.pulseOscillator=null}if(e.pulseDepth){try{e.pulseDepth.disconnect()}catch{}e.pulseDepth=null}if(e.microphoneStream){for(let t of e.microphoneStream.getTracks())t.stop();e.microphoneStream=null}}configureChannelSource(e,t){if(this.teardownChannelSource(e),e.sourceKind=t,this.audioContext&&t!==`silent`&&t!==`tap-flow`){if(t===`tone-1000`||t===`tone-400`){let n=this.audioContext.createOscillator(),r=this.audioContext.createGain();n.type=`sine`,n.frequency.value=t===`tone-1000`?1e3:400,r.gain.value=.22,n.connect(r),r.connect(e.inputGain),n.start(),e.oscillator=n,e.sourceNode=r}else if(t===`pink-noise`&&this.pinkNoiseBuffer){let t=this.audioContext.createBufferSource();t.buffer=this.pinkNoiseBuffer,t.loop=!0,t.connect(e.inputGain),t.start(),e.sourceNode=t}else if(t===`voice-pulse`){let t=this.audioContext.createOscillator();t.type=`sawtooth`,t.frequency.value=260;let n=this.audioContext.createBiquadFilter();n.type=`bandpass`,n.frequency.value=950,n.Q.value=1.4;let r=this.audioContext.createGain();r.gain.value=.16;let i=this.audioContext.createOscillator();i.type=`sine`,i.frequency.value=3.2;let a=this.audioContext.createGain();a.gain.value=.14,i.connect(a),a.connect(r.gain),t.connect(n),n.connect(r),r.connect(e.inputGain),t.start(),i.start(),e.oscillator=t,e.pulseOscillator=i,e.pulseDepth=a,e.sourceNode=r}else t===`microphone`&&navigator.mediaDevices?.getUserMedia&&navigator.mediaDevices.getUserMedia({audio:!0}).then(t=>{if(!this.audioContext||e.sourceKind!==`microphone`){for(let e of t.getTracks())e.stop();return}let n=this.audioContext.createMediaStreamSource(t);n.connect(e.inputGain),e.microphoneStream=t,e.sourceNode=n}).catch(()=>{})}}};function I(e){return-135+Math.min(1,Math.max(0,e))*270}function L(e){return e<=-54?-44:-44+(Math.min(3,Math.max(-42,e))+42)/45*88}function R(t){let n=(t.angle??I(t.normalised)).toFixed(1);return`
    <div class="${t.small?`m460-knob m460-knob-small`:`m460-knob`}" ${t.dataAttributes} role="slider" tabindex="0"
      aria-label="${e(t.label)}" aria-valuetext="${e(t.valueText)}"
      title="${e(t.label)}: ${e(t.valueText)} (drag up/down or scroll)">
      <div class="m460-knob-dial">
        <svg viewBox="-24 -24 48 48" class="m460-knob-svg" aria-hidden="true">
          <circle cx="0" cy="0" r="20" class="m460-knob-skirt" />
          <g class="m460-knob-rotor" style="transform: rotate(${n}deg)">
            <circle cx="0" cy="0" r="15" class="m460-knob-body" />
            <circle cx="0" cy="0" r="9.5" class="m460-knob-cap m460-cap-${t.capTone}" />
            <line x1="0" y1="-4" x2="0" y2="-16.5" class="m460-knob-pointer" />
          </g>
        </svg>
      </div>
      <div class="m460-knob-label">${e(t.label)}</div>
      <div class="m460-knob-readout">${e(t.valueText)}</div>
    </div>`}function z(t,n,r=!1){return`
    <div class="m460-vu${r?` m460-vu-compact`:``}" data-meter-id="${e(t)}">
      <svg viewBox="0 0 110 64" class="m460-vu-svg" aria-label="${e(n)}">
        <rect x="1.5" y="1.5" width="107" height="61" rx="3" class="m460-vu-bezel" />
        <rect x="5" y="5" width="100" height="54" rx="2" class="m460-vu-face" />
        <path d="M 16 44 A 46 46 0 0 1 73 18" class="m460-vu-scale" fill="none" />
        <path d="M 73 18 A 46 46 0 0 1 94 44" class="m460-vu-scale-red" fill="none" />
        <text x="16" y="34" class="m460-vu-tick">-20</text>
        <text x="34" y="23" class="m460-vu-tick">-10</text>
        <text x="53" y="18" class="m460-vu-tick">-3</text>
        <text x="72" y="18" class="m460-vu-tick-red">0</text>
        <text x="87" y="29" class="m460-vu-tick-red">+3</text>
        <text x="55" y="42" text-anchor="middle" class="m460-vu-caption">${e(n)}</text>
        <g class="m460-vu-needle-group" style="transform: rotate(-44deg)">
          <line x1="55" y1="58" x2="55" y2="12" class="m460-vu-needle" />
        </g>
        <circle cx="55" cy="58" r="5" class="m460-vu-pivot" />
      </svg>
      <span class="m460-vu-peak-lamp" aria-hidden="true"></span>
    </div>`}function B(e,t){if(!e)return;let n=e.querySelector(`.m460-vu-needle-group`);if(n){let e=L(t.decibels);n.style.transform=`rotate(${e.toFixed(1)}deg)`}let r=e.querySelector(`.m460-vu-peak-lamp`);r&&r.classList.toggle(`lit`,t.peakWarning)}function V(e,t){let n=null,r=0,i=0;e.addEventListener(`pointerdown`,e=>{let a=e.target?.closest(`.m460-knob`);a&&(e.detail===2?t(a,0,!0):(n=a,r=e.clientY,i=e.clientX,a.setPointerCapture(e.pointerId),e.preventDefault()))}),e.addEventListener(`pointermove`,e=>{if(!n)return;let a=r-e.clientY+(e.clientX-i);if(r=e.clientY,i=e.clientX,a===0)return;let o=e.shiftKey?.002:.0065;t(n,a*o,!1)});let a=()=>{n=null};e.addEventListener(`pointerup`,a),e.addEventListener(`pointercancel`,a),e.addEventListener(`wheel`,e=>{let n=e.target?.closest(`.m460-knob`);if(!n)return;e.preventDefault();let r=e.shiftKey?.015:.04;t(n,(e.deltaY<0?1:-1)*r,!1)},{passive:!1}),e.addEventListener(`keydown`,e=>{let n=e.target?.closest(`.m460-knob`);n&&(e.key===`ArrowUp`||e.key===`ArrowRight`?(e.preventDefault(),t(n,.04,!1)):e.key===`ArrowDown`||e.key===`ArrowLeft`?(e.preventDefault(),t(n,-.04,!1)):(e.key===`Home`||e.key===`0`)&&(e.preventDefault(),t(n,0,!0)))})}var H=[`M460`,`M460A`,`M460M`],U=[`OFF`,`MIC`,`PAD`,`LINE`],W=[{value:`silent`,label:`SILENT`},{value:`voice-pulse`,label:`VOICE PULSE`},{value:`tone-1000`,label:`1 KHZ TONE`},{value:`tone-400`,label:`400 HZ TONE`},{value:`pink-noise`,label:`PINK NOISE`},{value:`microphone`,label:`MIC INPUT`},{value:`tap-flow`,label:`TAP MXL FLOW`}];function G(t,n){let r=s.map(r=>{let i=t.busAssignments[r.identifier];return`
      <button type="button"
        class="m460-rect-key m460-rect-white${i?` lit`:``}"
        data-action="toggle-crosspoint"
        data-channel="${n}"
        data-destination="${r.identifier}"
        aria-pressed="${i?`true`:`false`}"
        title="Route CH ${t.channelNumber} (${e(t.label)}) to ${e(r.fullName)}">
        <span>${e(r.shortLabel)}</span>
      </button>`}).join(``),i=o.map(r=>{let i=t.busAssignments[r.identifier];return`
      <button type="button"
        class="m460-rect-key m460-rect-yellow${i?` lit`:``}"
        data-action="toggle-crosspoint"
        data-channel="${n}"
        data-destination="${r.identifier}"
        aria-pressed="${i?`true`:`false`}"
        title="Route CH ${t.channelNumber} (${e(t.label)}) to ${e(r.fullName)}">
        <span>${e(r.shortLabel)}</span>
      </button>`}).join(``);return`
    <div class="m460-assign-bank">
      <div class="m460-module-head">
        <span>WBS</span>
        <i class="m460-screw" aria-hidden="true"></i>
        <span>CH ${t.channelNumber}</span>
      </div>
      <div class="m460-bank-section-label">BUS ASSIGN</div>
      <div class="m460-rect-grid m460-rect-grid-bus">${r}</div>
      <div class="m460-bank-section-label">AUX / FB / IFB</div>
      <div class="m460-rect-grid m460-rect-grid-send">${i}</div>
    </div>`}function K(e,t){if(e.variant===`M460`)return`
      <div class="m460-strip-block m460-eq-slot m460-eq-blank">
        <div class="m460-block-title">PREAMP ONLY</div>
        <div class="m460-block-note">4-110 TRANSFORMER STAGE</div>
      </div>`;let n=e.equaliser,r=n.enabled?``:` m460-dimmed`,i=R({label:`LF`,valueText:f(n.lowDecibels),normalised:(n.lowDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-low" data-channel="${t}"`}),a=e.variant===`M460M`?R({label:`LMF`,valueText:f(n.lowMidDecibels),normalised:(n.lowMidDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-low-mid" data-channel="${t}"`}):``,o=R({label:e.variant===`M460M`?`HMF`:`MF`,valueText:f(n.highMidDecibels),normalised:(n.highMidDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-high-mid" data-channel="${t}"`}),s=R({label:`HF`,valueText:f(n.highDecibels),normalised:(n.highDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-high" data-channel="${t}"`}),c=e.variant===`M460M`?`<button type="button" class="m460-round-key${e.soundReinforcementDirectOut?` lit-amber`:``}"
            data-action="toggle-direct-out" data-channel="${t}"
            aria-pressed="${e.soundReinforcementDirectOut?`true`:`false`}"
            title="5A14-054 Sound Reinforcement Direct Output">SR</button>`:``;return`
    <div class="m460-strip-block m460-eq-slot">
      <div class="m460-block-row">
        <span class="m460-block-title">${e.variant===`M460M`?`4-126 EQ`:`3-BAND EQ`}</span>
        <div class="m460-round-cluster">
          <button type="button" class="m460-round-key${n.enabled?` lit-green`:``}"
            data-action="toggle-eq" data-channel="${t}"
            aria-pressed="${n.enabled?`true`:`false`}"
            title="Equalizer Insert">IN</button>
          ${c}
        </div>
      </div>
      <div class="m460-knob-grid${r}">
        ${i}${a}${o}${s}
      </div>
    </div>`}function q(t,n){return`
    <div class="m460-strip-block">
      <div class="m460-block-title">SEND LEVELS</div>
      <div class="m460-send-grid">${o.map(r=>{let i=t.sendControls[r.identifier],a=d(i.level),o=r.group===`interruptible`?`amber`:r.group===`foldback`?`blue`:`grey`,s=i.level<=0?`off`:i.beforeFader?`pre`:`post`,c=s===`off`?0:(i.beforeFader?-1:1)*i.level;return`
      <div class="m460-send-row${i.assigned?` active`:` m460-dimmed`}" data-tap="${s}">
        <div class="m460-send-knob">
          <svg class="m460-send-scale" viewBox="-24 -24 48 48" aria-hidden="true"><path class="m460-send-pre" d="M-8 20.5A22 22 0 0 1 -14.7 -16.4"/><path class="m460-send-post" d="M8 20.5A22 22 0 0 0 14.7 -16.4"/></svg>
          ${R({label:r.shortLabel,valueText:!i.assigned||s===`off`?`OFF`:`${s.toUpperCase()} ${f(a)}`,normalised:i.level,angle:180-c*150,capTone:o,small:!0,dataAttributes:`data-knob="send-level" data-channel="${n}" data-destination="${r.identifier}"`})}
          <button type="button" class="m460-send-push"
            data-action="toggle-crosspoint" data-channel="${n}" data-destination="${r.identifier}"
            aria-pressed="${i.assigned?`true`:`false`}"
            title="Push: ${e(r.fullName)} off or on. Turn left PRE, right POST; double-click: the other tap"></button>
        </div>
      </div>`}).join(``)}</div>
    </div>`}function J(t,n,r){let i=H.map(e=>`
      <button type="button" class="m460-variant-key${t.variant===e?` active`:``}"
        data-action="set-variant" data-channel="${n}" data-variant="${e}"
        aria-pressed="${t.variant===e?`true`:`false`}">${e}</button>`).join(``),a=U.map(e=>`
      <button type="button" class="m460-mode-key${t.inputMode===e?` active`:``}"
        data-action="set-input-mode" data-channel="${n}" data-mode="${e}"
        aria-pressed="${t.inputMode===e?`true`:`false`}">${e}</button>`).join(``),o=W.map(e=>`<option value="${e.value}"${t.sourceKind===e.value?` selected`:``}>${e.label}</option>`).join(``),s=t.sourceKind===`tap-flow`?`<select class="m460-dot-select" data-action="set-tap-flow" data-channel="${n}" aria-label="Audio Tap flow for channel ${t.channelNumber}">
          <option value="">PICK TAP FLOW</option>
          ${r.map(n=>`<option value="${e(n.flowIdentifier)}"${t.tapFlowIdentifier===n.flowIdentifier?` selected`:``}>${e(n.label)}</option>`).join(``)}
        </select>`:``,c=R({label:`SENS`,valueText:f(t.gainDecibels),normalised:(t.gainDecibels+20)/50,capTone:`red`,dataAttributes:`data-knob="gain" data-channel="${n}"`}),u=R({label:`HPF`,valueText:t.highPassEnabled?`${Math.round(t.highPassHertz)} Hz`:`OFF`,normalised:(t.highPassHertz-40)/210,capTone:`grey`,small:!0,dataAttributes:`data-knob="hpf" data-channel="${n}"`}),p=Math.abs(t.panPosition)<.04?`CENTER`:t.panPosition<0?`L ${Math.round(Math.abs(t.panPosition)*100)}`:`R ${Math.round(t.panPosition*100)}`,m=R({label:`PAN`,valueText:t.panEnabled?p:`BYP`,normalised:(t.panPosition+1)/2,capTone:`white`,small:!0,dataAttributes:`data-knob="pan" data-channel="${n}"`}),h=d(t.faderLevel),g=l(t.faderLevel,0,1)*100;return`
    <section class="m460-strip" data-channel-strip="${n}" data-variant="${t.variant}">
      ${G(t,n)}
      <div class="m460-aluminium-rail" aria-hidden="true"></div>
      <div class="m460-input-module">
        <div class="m460-module-head">
          <span>WBS</span>
          <i class="m460-screw" aria-hidden="true"></i>
          <span class="m460-model-tag">${t.variant}</span>
        </div>

        <div class="m460-variant-bar" role="group" aria-label="Module variant">${i}</div>

        <div class="m460-strip-block">
          <div class="m460-block-title">SOURCE &amp; PREAMP</div>
          <select class="m460-dot-select" data-action="set-source" data-channel="${n}" aria-label="Audio source for channel ${t.channelNumber}">
            ${o}
          </select>
          ${s}
          <div class="m460-mode-bar" role="group" aria-label="Input selector">${a}</div>
          <div class="m460-preamp-row">
            ${c}
            <div class="m460-preamp-side">
              ${u}
              <div class="m460-round-cluster">
                <button type="button" class="m460-round-key${t.phaseInverted?` lit-amber`:``}"
                  data-action="toggle-phase" data-channel="${n}"
                  aria-pressed="${t.phaseInverted?`true`:`false`}"
                  title="Polarity Invert (180 degrees)">&Oslash;</button>
                <button type="button" class="m460-round-key${t.highPassEnabled?` lit-green`:``}"
                  data-action="toggle-hpf" data-channel="${n}"
                  aria-pressed="${t.highPassEnabled?`true`:`false`}"
                  title="High-Pass Filter SW17">HP</button>
              </div>
            </div>
          </div>
        </div>

        ${K(t,n)}
        ${q(t,n)}

        <div class="m460-strip-block">
          <div class="m460-pan-row">
            ${m}
            <button type="button" class="m460-round-key${t.panEnabled?` lit-green`:``}"
              data-action="toggle-pan" data-channel="${n}"
              aria-pressed="${t.panEnabled?`true`:`false`}"
              title="Pan Pot Insert">PAN</button>
          </div>
        </div>

        <div class="m460-meter-slot">
          ${z(`channel-${n}`,`CH ${t.channelNumber}`,!0)}
        </div>

        <div class="m460-fader-stage">
          <div class="m460-fader-scale" aria-hidden="true">
            <span>+10</span><span>0</span><span>-10</span><span>-20</span><span>-40</span><span>&infin;</span>
          </div>
          <div class="m460-fader-track-wrap">
            <input type="range" class="m460-fader-input" min="0" max="1" step="0.005"
              value="${t.faderLevel.toFixed(3)}"
              data-action="set-fader" data-channel="${n}"
              aria-label="Channel ${t.channelNumber} fader"
              style="--fader-fill:${g.toFixed(1)}%" />
            <div class="m460-fader-readout">${e(f(h))}</div>
          </div>
        </div>

        <div class="m460-transport-keys">
          <button type="button" class="m460-cue-key${t.beforeFaderListen?` lit-amber`:``}"
            data-action="toggle-pfl" data-channel="${n}"
            aria-pressed="${t.beforeFaderListen?`true`:`false`}"
            title="Pre-Fader Listen to monitor bus">PFL</button>
          <button type="button" class="m460-cue-key${t.soloActive?` lit-blue`:``}"
            data-action="toggle-solo" data-channel="${n}"
            aria-pressed="${t.soloActive?`true`:`false`}"
            title="Solo in place">SOLO</button>
        </div>

        <button type="button" class="m460-chon-key${t.channelOn?` lit`:``}"
          data-action="toggle-channel-on" data-channel="${n}"
          aria-pressed="${t.channelOn?`true`:`false`}">
          ${t.channelOn?`CH ON`:`OFF`}
        </button>

        <input type="text" class="m460-scribble-tape" maxlength="10"
          value="${e(t.label)}"
          data-action="set-label" data-channel="${n}"
          aria-label="Channel ${t.channelNumber} scribble strip name" />

        <div class="m460-module-foot">
          <span>${t.variant}</span>
          <i class="m460-screw" aria-hidden="true"></i>
        </div>
      </div>
    </section>`}function Y(e,t,n,r,i){if(t===`gain`){let t=r?0:l(e.gainDecibels+n*50,-20,30);return{...e,gainDecibels:Math.round(t*2)/2}}if(t===`hpf`){let t=r?80:l(e.highPassHertz+n*210,40,250);return{...e,highPassEnabled:!0,highPassHertz:Math.round(t)}}if(t===`pan`){let t=r?0:l(e.panPosition+n*2,-1,1);return{...e,panPosition:Math.round(t*100)/100}}if(t.startsWith(`eq-`)){let i=e=>r?0:Math.round(l(e+n*24,-12,12)*2)/2,a={...e.equaliser,enabled:!0};return t===`eq-low`&&(a.lowDecibels=i(a.lowDecibels)),t===`eq-low-mid`&&(a.lowMidDecibels=i(a.lowMidDecibels)),t===`eq-high-mid`&&(a.highMidDecibels=i(a.highMidDecibels)),t===`eq-high`&&(a.highDecibels=i(a.highDecibels)),{...e,equaliser:a}}if(t===`send-level`&&i){let t=e.sendControls[i],a=(t.beforeFader?-1:1)*t.level,o=a===0?n:l(a+n,-1,1),s=Math.abs(o)<.01?0:o,c=r?t.level:Math.abs(s),u=r?!t.beforeFader:s===0?t.beforeFader:s<0;return{...e,busAssignments:{...e.busAssignments,[i]:!0},sendControls:{...e.sendControls,[i]:{...t,assigned:!0,level:Math.round(c*1e3)/1e3,beforeFader:u}}}}return e}var ee=[{group:`bus`,heading:`PROGRAM & SUBGROUP BUSES`},{group:`auxiliary`,heading:`AUXILIARY SENDS (AUX 1-4)`},{group:`foldback`,heading:`STUDIO FOLDBACK (FB 1-2)`},{group:`interruptible`,heading:`INTERRUPTIBLE FOLDBACK (IFB 1-2)`}],te=[{decibels:-12,label:`-12`},{decibels:-18,label:`-18`},{decibels:-24,label:`-24`},{decibels:-96,label:`CUT`}];function ne(t,n){let r=d(t.level),i=t.identifier===`program`?`red`:t.group===`interruptible`?`amber`:t.group===`foldback`?`blue`:`white`,a=R({label:`LEVEL`,valueText:t.muted?`MUTED`:f(r),normalised:t.level,capTone:i,small:!0,dataAttributes:`data-knob="master-level" data-destination="${t.identifier}"`}),o=Array.from({length:13},(e,n)=>{let r=n===0?`LOCAL`:`RTR ${n}`;return`<option value="${n}"${t.tapRouterOutput===n?` selected`:``}>${r}</option>`}).join(``),s=t.group===`interruptible`?`
        <div class="m460-ifb-box">
          <button type="button" class="m460-talk-key${t.interruptActive?` lit`:``}"
            data-action="toggle-ifb-interrupt" data-destination="${t.identifier}"
            aria-pressed="${t.interruptActive?`true`:`false`}"
            title="Interrupt ${e(t.shortLabel)}: duck programme feed and inject producer talkback">
            ${t.interruptActive?`TALKING`:`INTERRUPT`}
          </button>
          <div class="m460-dim-bar" role="group" aria-label="IFB dim depth">
            ${te.map(e=>`
                <button type="button" class="m460-mini-pill${t.interruptDimDecibels===e.decibels?` lit`:``}"
                  data-action="set-ifb-dim" data-destination="${t.identifier}" data-decibels="${e.decibels}">${e.label}</button>`).join(``)}
          </div>
        </div>`:``;return`
    <div class="m460-dest-card m460-group-${t.group}${t.muted?` is-muted`:``}${t.interruptActive?` is-interrupt`:``}">
      <div class="m460-dest-head">
        <span class="m460-dest-name">${e(t.shortLabel)}</span>
        <span class="m460-dest-count">${n} IN</span>
      </div>
      ${z(`destination-${t.identifier}`,t.shortLabel,!0)}
      <div class="m460-dest-controls">
        ${a}
        <div class="m460-dest-buttons">
          <button type="button" class="m460-cue-key${t.afterFaderListen?` lit-amber`:``}"
            data-action="toggle-afl" data-destination="${t.identifier}"
            aria-pressed="${t.afterFaderListen?`true`:`false`}"
            title="After-Fader Listen on monitor bus">AFL</button>
          <button type="button" class="m460-cue-key${t.muted?` lit-red`:``}"
            data-action="toggle-dest-mute" data-destination="${t.identifier}"
            aria-pressed="${t.muted?`true`:`false`}"
            title="Mute destination output">MUTE</button>
          <select class="m460-rtr-select" data-action="set-tap-output" data-destination="${t.identifier}"
            aria-label="Audio Tap router output for ${e(t.shortLabel)}">
            ${o}
          </select>
        </div>
      </div>
      ${s}
    </div>`}function X(t){let n=ee.map(e=>{let n=t.destinations.filter(t=>t.group===e.group).map(e=>{let n=t.channels.filter(t=>t.busAssignments[e.identifier]).length;return ne(e,n)}).join(``);return`
      <div class="m460-dest-group">
        <div class="m460-group-heading">${e.heading}</div>
        <div class="m460-dest-grid">${n}</div>
      </div>`}).join(``),r=R({label:`MON LVL`,valueText:t.monitorDimmed?`DIM -18`:f(d(t.monitorLevel)),normalised:t.monitorLevel,capTone:`white`,small:!0,dataAttributes:`data-knob="monitor-level"`}),i=R({label:`TB LVL`,valueText:`${Math.round(t.talkbackLevel*100)}%`,normalised:t.talkbackLevel,capTone:`amber`,small:!0,dataAttributes:`data-knob="talkback-level"`}),a=(()=>{let e=t.channels.find(e=>e.beforeFaderListen);if(e)return`PFL: CH ${e.channelNumber} (${e.label})`;let n=t.destinations.find(e=>e.afterFaderListen);return n?`AFL: ${n.shortLabel}`:`MONITOR: PGM STEREO`})();return`
    <section class="m460-panel m460-master-module" aria-label="M460-BUS Master Outputs and IFB Control">
      <div class="m460-module-head">
        <span>WBS</span>
        <i class="m460-screw" aria-hidden="true"></i>
        <span>M460-BUS MASTER / AUX / FB / IFB</span>
      </div>

      <div class="m460-control-room-bar">
        <div class="m460-cr-meter-box">
          ${z(`monitor-bus`,`CONTROL ROOM`,!1)}
          <div class="m460-cr-status">${e(a)}</div>
        </div>
        <div class="m460-cr-knobs">
          ${r}
          ${i}
        </div>
        <div class="m460-cr-keys">
          <button type="button" class="m460-toolbar-key${t.monitorDimmed?` lit-amber`:``}"
            data-action="toggle-monitor-dim" aria-pressed="${t.monitorDimmed?`true`:`false`}">DIM -18</button>
          <button type="button" class="m460-toolbar-key${t.talkbackToFoldback?` lit-red`:``}"
            data-action="toggle-tb-foldback" aria-pressed="${t.talkbackToFoldback?`true`:`false`}">TB &rarr; FB 1/2</button>
          <button type="button" class="m460-toolbar-key" data-action="clear-listen">CLEAR PFL/AFL</button>
        </div>
      </div>

      <div class="m460-dest-sections">${n}</div>

      <div class="m460-module-foot">
        <span>MASTER BUSES, SENDS &amp; INTERRUPTIBLE FOLDBACK</span>
        <i class="m460-screw" aria-hidden="true"></i>
      </div>
    </section>`}function Z(e,t,n,r=.78){return n?r:Math.round(l(e+t,0,1)*1e3)/1e3}var re=[{preset:`broadcast`,label:`BROADCAST`},{preset:`mix-minus`,label:`MIX-MINUS`},{preset:`one-to-one`,label:`1:1 DIRECT`},{preset:`all-program`,label:`ALL PGM`},{preset:`clear`,label:`CLEAR`}],ie=[`A`,`B`,`C`,`D`];function Q(t,n){let r=D(t),i=a.map(n=>{let r=t.destinations.find(e=>e.identifier===n.identifier),i=r?.muted?` is-muted`:``,a=r?.interruptActive?` is-interrupt`:``;return`
      <th scope="col" class="m460-mx-colhead ${n.accentClass}${i}${a}">
        <div class="m460-mx-col-short">${e(n.shortLabel)}</div>
        <div class="m460-mx-col-group">${e(n.group.toUpperCase())}</div>
      </th>`}).join(``),o=t.channels.map((t,n)=>{let r=a.map(r=>{let i=t.busAssignments[r.identifier],a=t.sendControls[r.identifier],o=r.group===`bus`?`m460-xpt-white`:`m460-xpt-yellow`,s=r.group===`bus`?``:a.beforeFader?`P`:`F`;return`
          <td class="m460-mx-cell">
            <button type="button"
              class="m460-xpt-key ${o}${i?` lit`:``}"
              data-action="toggle-crosspoint"
              data-channel="${n}"
              data-destination="${r.identifier}"
              aria-pressed="${i?`true`:`false`}"
              title="CH ${t.channelNumber} (${e(t.label)}) -> ${e(r.fullName)}">
              <span class="m460-xpt-led" aria-hidden="true"></span>
              <span class="m460-xpt-tag">${i?s||`ON`:``}</span>
            </button>
          </td>`}).join(``);return`
        <tr class="m460-mx-row${t.channelOn?` is-live`:``}">
          <th scope="row" class="m460-mx-rowhead">
            <span class="m460-mx-signal-led" data-row-signal="${n}" aria-hidden="true"></span>
            <span class="m460-mx-chnum">CH ${t.channelNumber}</span>
            <span class="m460-mx-chname">${e(t.label)}</span>
            <span class="m460-mx-chvar">${t.variant}</span>
          </th>
          ${r}
        </tr>`}).join(``);return`
    <section class="m460-panel m460-matrix-module" aria-label="M460-MX Crosspoint Router Matrix">
      <div class="m460-module-head">
        <span>WBS</span>
        <i class="m460-screw" aria-hidden="true"></i>
        <span>M460-MX CROSSPOINT ROUTER</span>
      </div>

      <div class="m460-matrix-toolbar">
        <div class="m460-toolbar-group">
          <span class="m460-toolbar-label">PRESETS</span>
          ${re.map(e=>`
      <button type="button" class="m460-toolbar-key"
        data-action="apply-preset" data-preset="${e.preset}">${e.label}</button>`).join(``)}
        </div>
        <div class="m460-toolbar-group">
          <span class="m460-toolbar-label">SNAPSHOTS</span>
          ${ie.map(e=>{let n=!!t.snapshots[e];return`
      <div class="m460-snap-pair">
        <button type="button" class="m460-toolbar-key${n?` lit-amber`:``}"
          data-action="recall-snapshot" data-slot="${e}"
          title="${n?`Recall memory ${e}`:`Memory ${e} is empty`}">MEM ${e}</button>
        <button type="button" class="m460-toolbar-mini"
          data-action="save-snapshot" data-slot="${e}"
          title="Store current console and router state into memory ${e}">STO</button>
      </div>`}).join(``)}
        </div>
        <div class="m460-toolbar-group">
          <button type="button" class="m460-toolbar-key" data-action="undo"${n?``:` disabled`} title="Undo last routing change (Ctrl+Z)">UNDO</button>
          <span class="m460-dot-counter">${r} XPT</span>
        </div>
      </div>

      <div class="m460-matrix-wrap">
        <table class="m460-mx-table">
          <thead>
            <tr>
              <th scope="col" class="m460-mx-corner">INPUT &rarr; DEST</th>
              ${i}
            </tr>
          </thead>
          <tbody>${o}</tbody>
        </table>
      </div>

      <div class="m460-module-foot">
        <span>8 &times; 13 BUS / AUX / FB / IFB MATRIX</span>
        <i class="m460-screw" aria-hidden="true"></i>
      </div>
    </section>`}var ae=class{online=!1;baseAddress=``;flows=[];lastSyncText=`STANDALONE`;lastSentPayloads=new Map;listeners=new Set;pollTimer=null;getSnapshot(){return{online:this.online,baseAddress:this.baseAddress,flows:this.flows,lastSyncText:this.lastSyncText}}subscribe(e){return this.listeners.add(e),()=>{this.listeners.delete(e)}}configure(e){let t=e.trim().replace(/\/+$/,``);this.baseAddress=t,this.lastSentPayloads.clear(),this.pollTimer!==null&&(window.clearInterval(this.pollTimer),this.pollTimer=null),t?(this.probeOnce(),this.pollTimer=window.setInterval(()=>{this.probeOnce()},5e3)):(this.online=!1,this.flows=[],this.lastSyncText=`STANDALONE`,this.emit())}dispose(){this.pollTimer!==null&&(window.clearInterval(this.pollTimer),this.pollTimer=null)}async probeOnce(){if(this.baseAddress)try{let e=await fetch(`${this.baseAddress}/api/mxl?fields=flow_id,id,label,format,media_type,active`,{cache:`no-store`});if(!e.ok){this.markOffline(`HTTP ${e.status}`);return}let t=await e.json(),n=Array.isArray(t)?t:Array.isArray(t.flows)?t.flows:[];this.flows=n.map(e=>{let t=String(e.flow_id??e.id??``).trim();return{flowIdentifier:t,label:String(e.label??t).trim(),mediaType:String(e.media_type??`audio`),active:!!(e.active??!0)}}).filter(e=>e.flowIdentifier.length>0),this.online=!0,this.lastSyncText=`TAP ONLINE (${this.flows.length} FLOWS)`,this.emit()}catch{this.markOffline(`STANDALONE (NO TAP)`)}}async syncRouting(e){if(!this.online||!this.baseAddress)return;let t=E(e);for(let e of t){let t=JSON.stringify(e);if(this.lastSentPayloads.get(e.out)!==t){this.lastSentPayloads.set(e.out,t);try{await fetch(`${this.baseAddress}/api/router`,{method:`POST`,headers:{"Content-Type":`application/json`},body:t})}catch{this.markOffline(`TAP LINK LOST`);return}}}}markOffline(e){let t=this.online||this.lastSyncText!==e;this.online=!1,this.lastSyncText=e,t&&this.emit()}emit(){let e=this.getSnapshot();for(let t of this.listeners)t(e)}},oe={M460:`M460 INPUT`,M460A:`M460A INPUT`,M460M:`M460M INPUT/EQ`},$=(t,n,r,i,a=``)=>`<section class="wbs-mod m460-rack-mod ${a}" data-rack-units="${n}" style="--rack-units:${n}" aria-label="${e(`${t} ${r}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${e(t)}</span></div>
    ${i}
    <div class="wbs-mod-does">${e(r)}</div>
  </section>`;function se(t,n={}){let r=new A,i=new F,o=new ae,s=n.rack,c=s?s.tapBase:r.getState().tapBaseAddress;s&&r.update(e=>({...e,channels:e.channels.map(e=>({...e,sourceKind:`tap-flow`}))}),!1),c&&o.configure(c);let l=null,u=()=>{let n=r.getState(),i=o.getSnapshot(),a=n.channels.map((e,t)=>J(e,t,i.flows)).join(``);t.innerHTML=s?`<div class="wbs-bay m460-rack-bay" data-view="split">${n.channels.map((e,t)=>$(e.variant,2,oe[e.variant]??`INPUT`,J(e,t,i.flows),`m460-rack-strip`)).join(``)}${$(`M460-MX`,5,`ROUTER MATRIX`,Q(n,r.canUndo()),`m460-rack-matrix`)}${$(`M460-BUS`,5,`BUS & IFB MASTER`,X(n),`m460-rack-master`)}</div>`:`
      <div class="m460-shell" data-view="${n.viewMode}">
        <header class="m460-topbar">
          <div class="m460-brand-block">
            <div class="m460-logo-badge">WBS</div>
            <div>
              <div class="m460-brand-title">M460 Console &amp; Crosspoint Router</div>
              <div class="m460-brand-sub">Standalone M460 / M460A / M460M Strips &middot; Buses, Auxes, Foldback &amp; IFB</div>
            </div>
          </div>
          <div class="m460-topbar-controls">
            <div class="m460-segmented" role="group" aria-label="Workspace view">
              <button type="button" data-action="set-view" data-view="split" class="${n.viewMode===`split`?`active`:``}">Split</button>
              <button type="button" data-action="set-view" data-view="console" class="${n.viewMode===`console`?`active`:``}">M460 Strips</button>
              <button type="button" data-action="set-view" data-view="router" class="${n.viewMode===`router`?`active`:``}">Router &amp; Buses</button>
            </div>
            <button type="button" class="m460-power-btn${n.audioRunning?` lit`:``}" data-action="toggle-audio">
              ${n.audioRunning?`AUDIO LIVE`:`START AUDIO`}
            </button>
            <input type="text" class="m460-tap-input" data-action="set-tap-address"
              value="${e(n.tapBaseAddress)}"
              placeholder="Tap URL (optional)"
              aria-label="Optional Audio Tap server address" />
            <span class="m460-tap-pill${i.online?` online`:``}">${e(i.lastSyncText)}</span>
            <button type="button" class="m460-toolbar-key" data-action="export-json" title="Download console state file">EXPORT</button>
          </div>
        </header>

        <main class="m460-workspace">
          <div class="m460-console-bay" aria-label="M460 Input Channels">${a}</div>
          <div class="m460-router-bay">
            ${Q(n,r.canUndo())}
            ${X(n)}
          </div>
        </main>
      </div>`},d=r.subscribe(()=>{let e=r.getState();s||i.applyState(e),o.syncRouting(e),u()}),f=o.subscribe(()=>{u(),o.syncRouting(r.getState())}),p=e=>{let t=e.target?.closest(`[data-action]`);if(!t)return;let n=t.dataset.action??``,a=Number(t.dataset.channel??-1),o=t.dataset.destination;if(n===`set-view`){let e=t.dataset.view??`split`;r.setViewMode(e)}else if(n===`toggle-audio`)r.getState().audioRunning?i.stop().then(()=>{r.update(e=>({...e,audioRunning:!1}),!1)}):i.start(r.getState()).then(()=>{r.update(e=>({...e,audioRunning:!0}),!1)});else if(n===`export-json`){let e=new Blob([JSON.stringify(r.getState(),null,2)],{type:`application/json`}),t=URL.createObjectURL(e),n=document.createElement(`a`);n.href=t,n.download=`m460-router-console.json`,n.click(),URL.revokeObjectURL(t)}else if(n===`toggle-crosspoint`&&a>=0&&o)r.update(e=>{let t=e.channels[a]?.busAssignments[o]??!1;return v(e,a,o,!t)});else if(n===`set-variant`&&a>=0){let e=t.dataset.variant??`M460`;r.update(t=>b(t,a,t=>({...t,variant:e,equaliser:{...t.equaliser,enabled:e!==`M460`}})))}else if(n===`set-input-mode`&&a>=0){let e=t.dataset.mode??`LINE`;r.update(t=>b(t,a,t=>({...t,inputMode:e})))}else if(n===`toggle-phase`&&a>=0)r.update(e=>b(e,a,e=>({...e,phaseInverted:!e.phaseInverted})));else if(n===`toggle-hpf`&&a>=0)r.update(e=>b(e,a,e=>({...e,highPassEnabled:!e.highPassEnabled})));else if(n===`toggle-eq`&&a>=0)r.update(e=>b(e,a,e=>({...e,equaliser:{...e.equaliser,enabled:!e.equaliser.enabled}})));else if(n===`toggle-direct-out`&&a>=0)r.update(e=>b(e,a,e=>({...e,soundReinforcementDirectOut:!e.soundReinforcementDirectOut})));else if(n===`toggle-pan`&&a>=0)r.update(e=>b(e,a,e=>({...e,panEnabled:!e.panEnabled})));else if(n===`toggle-pfl`&&a>=0)r.update(e=>b(e,a,e=>({...e,beforeFaderListen:!e.beforeFaderListen})));else if(n===`toggle-solo`&&a>=0)r.update(e=>b(e,a,e=>({...e,soloActive:!e.soloActive})));else if(n===`toggle-channel-on`&&a>=0)r.update(e=>b(e,a,e=>({...e,channelOn:!e.channelOn})));else if(n===`apply-preset`){let e=t.dataset.preset??`broadcast`;r.update(t=>S(t,e))}else if(n===`save-snapshot`){let e=t.dataset.slot??`A`;r.update(t=>C(t,e),!1)}else if(n===`recall-snapshot`){let e=t.dataset.slot??`A`;r.update(t=>w(t,e))}else if(n===`undo`)r.undo();else if(n===`toggle-afl`&&o)r.update(e=>x(e,o,e=>({...e,afterFaderListen:!e.afterFaderListen})));else if(n===`toggle-dest-mute`&&o)r.update(e=>x(e,o,e=>({...e,muted:!e.muted})));else if(n===`toggle-ifb-interrupt`&&o)r.update(e=>x(e,o,e=>({...e,interruptActive:!e.interruptActive})));else if(n===`set-ifb-dim`&&o){let e=Number(t.dataset.decibels??-18);r.update(t=>x(t,o,t=>({...t,interruptDimDecibels:e})))}else n===`toggle-monitor-dim`?r.update(e=>({...e,monitorDimmed:!e.monitorDimmed}),!1):n===`toggle-tb-foldback`?r.update(e=>({...e,talkbackToFoldback:!e.talkbackToFoldback}),!1):n===`clear-listen`&&r.update(e=>({...e,channels:e.channels.map(e=>({...e,beforeFaderListen:!1,soloActive:!1})),destinations:e.destinations.map(e=>({...e,afterFaderListen:!1}))}))},m=e=>{let t=e.target;if(!t||!t.dataset.action)return;let n=t.dataset.action,i=Number(t.dataset.channel??-1),a=t.dataset.destination;if(n===`set-source`&&i>=0){let e=t.value;r.update(t=>b(t,i,t=>({...t,sourceKind:e})))}else if(n===`set-tap-flow`&&i>=0){let e=t.value;r.update(t=>b(t,i,t=>({...t,tapFlowIdentifier:e})))}else if(n===`set-label`&&i>=0){let e=t.value.trim().toUpperCase()||`CH ${i+1}`;r.update(t=>b(t,i,t=>({...t,label:e})))}else if(n===`set-tap-output`&&a){let e=Number(t.value);r.update(t=>x(t,a,t=>({...t,tapRouterOutput:Number.isFinite(e)?e:0})))}else if(n===`set-tap-address`){let e=t.value.trim();r.update(t=>({...t,tapBaseAddress:e}),!1),o.configure(e)}},h=e=>{let t=e.target;if(!t||t.dataset.action!==`set-fader`)return;let n=Number(t.dataset.channel??-1),i=Number(t.value);n<0||!Number.isFinite(i)||r.update(e=>b(e,n,e=>({...e,faderLevel:i})),!1)},g=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()===`z`){let t=document.activeElement?.tagName??``;if(t===`INPUT`||t===`TEXTAREA`)return;e.preventDefault(),r.undo()}};t.addEventListener(`click`,p),t.addEventListener(`change`,m),t.addEventListener(`input`,h),window.addEventListener(`keydown`,g),V(t,(e,t,n)=>{let i=e.dataset.knob??``,a=Number(e.dataset.channel??-1),o=e.dataset.destination;i===`master-level`&&o?r.update(e=>x(e,o,e=>({...e,level:Z(e.level,t,n)})),!1):i===`monitor-level`?r.update(e=>({...e,monitorLevel:Z(e.monitorLevel,t,n,.75)}),!1):i===`talkback-level`?r.update(e=>({...e,talkbackLevel:Z(e.talkbackLevel,t,n,.8)}),!1):a>=0&&r.update(e=>b(e,a,e=>Y(e,i,t,n,o)),!1)});let _=()=>{let e=i.readMeters();for(let n=0;n<e.channelMeters.length;n+=1){let r=e.channelMeters[n];B(t.querySelector(`[data-meter-id="channel-${n}"]`),r);let i=t.querySelector(`[data-row-signal="${n}"]`);i&&i.classList.toggle(`lit`,r.signalPresent)}for(let n of a)B(t.querySelector(`[data-meter-id="destination-${n.identifier}"]`),e.destinationMeters[n.identifier]);B(t.querySelector(`[data-meter-id="monitor-bus"]`),e.monitorMeter),l=window.requestAnimationFrame(_)};return u(),s||(l=window.requestAnimationFrame(_)),{store:r,audioEngine:i,tapBridge:o,dispose:()=>{l!==null&&window.cancelAnimationFrame(l),t.removeEventListener(`click`,p),t.removeEventListener(`change`,m),t.removeEventListener(`input`,h),window.removeEventListener(`keydown`,g),d(),f(),o.dispose(),i.dispose()}}}export{s as BUS_DESTINATIONS,n as CHANNEL_COUNT,A as ConsoleStore,a as DESTINATIONS,r as MAXIMUM_UNDO_STEPS,o as SEND_DESTINATIONS,t as STATE_SCHEMA_VERSION,i as STORAGE_KEY,S as applyRoutingPreset,E as buildTapRouterCommands,l as clampNumber,T as computeInterruptibleDuckGain,D as countActiveCrosspoints,h as createDefaultChannel,g as createDefaultDestinations,_ as createInitialState,u as decibelsToLinear,d as faderPositionToDecibels,f as formatDecibels,O as loadPersistedState,se as mountM460Router,k as persistState,w as recallSnapshot,C as saveSnapshot,v as setCrosspointAssignment,y as updateChannelSend,b as updateChannelStrip,x as updateDestinationMaster};