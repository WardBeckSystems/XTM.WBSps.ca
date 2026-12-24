/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
var e=1,t=8,n=40,r=`wbs.m460Router.consoleState.v1`,i=[{identifier:`program`,shortLabel:`PGM`,fullName:`Program Stereo Bus`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-program`},{identifier:`subgroup-1`,shortLabel:`SUB 1`,fullName:`Subgroup Bus 1`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-bus`},{identifier:`subgroup-2`,shortLabel:`SUB 2`,fullName:`Subgroup Bus 2`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-bus`},{identifier:`subgroup-3`,shortLabel:`SUB 3`,fullName:`Subgroup Bus 3`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-bus`},{identifier:`subgroup-4`,shortLabel:`SUB 4`,fullName:`Subgroup Bus 4`,group:`bus`,defaultBeforeFader:!1,accentClass:`m460-accent-bus`},{identifier:`auxiliary-1`,shortLabel:`AUX 1`,fullName:`Auxiliary Send 1`,group:`auxiliary`,defaultBeforeFader:!1,accentClass:`m460-accent-auxiliary`},{identifier:`auxiliary-2`,shortLabel:`AUX 2`,fullName:`Auxiliary Send 2`,group:`auxiliary`,defaultBeforeFader:!1,accentClass:`m460-accent-auxiliary`},{identifier:`auxiliary-3`,shortLabel:`AUX 3`,fullName:`Auxiliary Send 3`,group:`auxiliary`,defaultBeforeFader:!0,accentClass:`m460-accent-auxiliary`},{identifier:`auxiliary-4`,shortLabel:`AUX 4`,fullName:`Auxiliary Send 4`,group:`auxiliary`,defaultBeforeFader:!0,accentClass:`m460-accent-auxiliary`},{identifier:`foldback-1`,shortLabel:`FB 1`,fullName:`Foldback Studio 1`,group:`foldback`,defaultBeforeFader:!0,accentClass:`m460-accent-foldback`},{identifier:`foldback-2`,shortLabel:`FB 2`,fullName:`Foldback Studio 2`,group:`foldback`,defaultBeforeFader:!0,accentClass:`m460-accent-foldback`},{identifier:`interruptible-1`,shortLabel:`IFB 1`,fullName:`Interruptible Foldback 1`,group:`interruptible`,defaultBeforeFader:!0,accentClass:`m460-accent-interruptible`},{identifier:`interruptible-2`,shortLabel:`IFB 2`,fullName:`Interruptible Foldback 2`,group:`interruptible`,defaultBeforeFader:!0,accentClass:`m460-accent-interruptible`}],a=i.filter(e=>e.group!==`bus`),o=i.filter(e=>e.group===`bus`),s=[{variant:`M460M`,label:`HOST 1`,sourceKind:`voice-pulse`,inputMode:`MIC`},{variant:`M460M`,label:`HOST 2`,sourceKind:`silent`,inputMode:`MIC`},{variant:`M460A`,label:`GUEST A`,sourceKind:`tone-400`,inputMode:`MIC`},{variant:`M460A`,label:`GUEST B`,sourceKind:`silent`,inputMode:`MIC`},{variant:`M460`,label:`REMOTE 1`,sourceKind:`tone-1000`,inputMode:`LINE`},{variant:`M460`,label:`REMOTE 2`,sourceKind:`silent`,inputMode:`LINE`},{variant:`M460A`,label:`PLAYBACK`,sourceKind:`pink-noise`,inputMode:`LINE`},{variant:`M460M`,label:`STINGERS`,sourceKind:`silent`,inputMode:`LINE`}];function c(e,t,n){return Number.isFinite(e)?Math.min(n,Math.max(t,e)):t}function l(e){return e<=-90?0:10**(e/20)}function u(e){let t=c(e,0,1);return t<=.005?-96:t>=.75?(t-.75)/.25*10:-60*(1-t/.75)**1.85}function d(e){if(e<=-85)return`-INF`;let t=Math.round(e*10)/10;return`${t>0?`+`:``}${t.toFixed(1)} dB`}function f(){let e={};for(let t of i)e[t.identifier]=!1;return e}function p(){let e={};for(let t of i)e[t.identifier]={assigned:!1,level:.75,beforeFader:t.defaultBeforeFader};return e}function m(e){let t=s[e]??{variant:`M460`,label:`CH ${e+1}`,sourceKind:`silent`,inputMode:`LINE`},n=f(),r=p();return n.program=e<6||e===6,e<2?(n[`subgroup-1`]=!0,n[`foldback-1`]=!0,n[`interruptible-1`]=!0,r[`foldback-1`]={assigned:!0,level:.72,beforeFader:!0},r[`interruptible-1`]={assigned:!0,level:.78,beforeFader:!0}):e<4?(n[`subgroup-2`]=!0,n[`foldback-2`]=!0,n[`interruptible-2`]=!0,r[`foldback-2`]={assigned:!0,level:.72,beforeFader:!0},r[`interruptible-2`]={assigned:!0,level:.78,beforeFader:!0}):e<6?(n[`subgroup-3`]=!0,n[`auxiliary-1`]=!0,r[`auxiliary-1`]={assigned:!0,level:.68,beforeFader:!1}):(n[`subgroup-4`]=!0,n[`auxiliary-2`]=!0,r[`auxiliary-2`]={assigned:!0,level:.65,beforeFader:!1}),{channelNumber:e+1,variant:t.variant,label:t.label,sourceKind:t.sourceKind,tapFlowIdentifier:``,inputMode:t.inputMode,gainDecibels:0,phaseInverted:!1,highPassEnabled:e<4,highPassHertz:80,equaliser:{enabled:t.variant!==`M460`,lowDecibels:0,lowMidDecibels:0,highMidDecibels:0,highDecibels:0},soundReinforcementDirectOut:!1,panEnabled:!0,panPosition:0,faderLevel:.75,channelOn:e===0||e===2||e===4||e===6,beforeFaderListen:!1,soloActive:!1,busAssignments:n,sendControls:r}}function h(){return i.map((e,t)=>({identifier:e.identifier,shortLabel:e.shortLabel,fullName:e.fullName,group:e.group,level:.78,muted:!1,afterFaderListen:!1,tapRouterOutput:t<12?t+1:0,interruptActive:!1,interruptDimDecibels:-18,programFeedEnabled:e.group===`interruptible`}))}function g(){return{version:1,viewMode:`split`,audioRunning:!1,monitorLevel:.75,monitorDimmed:!1,talkbackLevel:.8,talkbackToFoldback:!1,tapBaseAddress:``,channels:Array.from({length:8},(e,t)=>m(t)),destinations:h(),snapshots:{A:null,B:null,C:null,D:null}}}function _(e,t,n,r){let i=e.channels.map((e,i)=>{if(i!==t)return e;let a=e.sendControls[n];return{...e,busAssignments:{...e.busAssignments,[n]:r},sendControls:{...e.sendControls,[n]:{...a,assigned:r}}}});return{...e,channels:i}}function v(e,t,n,r){let i=e.channels.map((e,i)=>{if(i!==t)return e;let a=e.sendControls[n],o={assigned:r.assigned??a.assigned,level:c(r.level??a.level,0,1),beforeFader:r.beforeFader??a.beforeFader};return{...e,busAssignments:{...e.busAssignments,[n]:o.assigned},sendControls:{...e.sendControls,[n]:o}}});return{...e,channels:i}}function y(e,t,n){let r=e.channels.map((e,r)=>r===t?n(e):e);return{...e,channels:r}}function b(e,t,n){let r=e.destinations.map(e=>e.identifier===t?n(e):e);return{...e,destinations:r}}function x(e,t){let n=e.channels.map((e,n)=>{let r=f(),a=p(),o=(e,t=.75)=>{r[e]=!0,a[e]={...a[e],assigned:!0,level:t}};return t===`all-program`?o(`program`,.75):t===`one-to-one`?o((i[n+1]??i[0]).identifier,.75):t===`mix-minus`?(o(`program`,.75),n!==4&&o(`interruptible-1`,.78),n!==5&&o(`interruptible-2`,.78),n>=2&&o(`foldback-1`,.7),n<2&&o(`foldback-2`,.7),n<4&&o(`auxiliary-1`,.65)):t===`broadcast`&&(o(`program`,.75),n<2?(o(`subgroup-1`,.75),o(`foldback-1`,.72),o(`interruptible-1`,.78)):n<4?(o(`subgroup-2`,.75),o(`foldback-2`,.72),o(`interruptible-2`,.78)):n<6?(o(`subgroup-3`,.75),o(`auxiliary-1`,.68)):(o(`subgroup-4`,.75),o(`auxiliary-2`,.68))),{...e,busAssignments:r,sendControls:a}});return{...e,channels:n}}function S(e,t,n){let r={slot:t,savedAt:new Date().toISOString(),label:n??`MEMORY ${t}`,channels:structuredClone(e.channels),destinations:structuredClone(e.destinations)};return{...e,snapshots:{...e.snapshots,[t]:r}}}function C(e,t){let n=e.snapshots[t];return n?{...e,channels:structuredClone(n.channels),destinations:structuredClone(n.destinations)}:e}function w(e){return e.group!==`interruptible`||!e.interruptActive?1:l(e.interruptDimDecibels)}function T(e){let t=[];for(let n of e.destinations){if(n.tapRouterOutput<1||n.tapRouterOutput>12)continue;let r=[];if(!n.muted)for(let t of e.channels)t.channelOn&&t.inputMode!==`OFF`&&t.busAssignments[n.identifier]&&t.tapFlowIdentifier&&r.push(t.tapFlowIdentifier);t.push({out:n.tapRouterOutput,inputs:r})}return t}function E(e){let t=0;for(let n of e.channels)for(let e of i)n.busAssignments[e.identifier]&&(t+=1);return t}function D(){let e=g();if(typeof localStorage>`u`)return e;try{let t=localStorage.getItem(r);if(!t)return e;let n=JSON.parse(t);return!n||n.version!==1||!Array.isArray(n.channels)||n.channels.length!==8||!Array.isArray(n.destinations)||n.destinations.length!==i.length?e:{...e,...n,audioRunning:!1}}catch{return e}}function O(e){if(typeof localStorage<`u`)try{localStorage.setItem(r,JSON.stringify({...e,audioRunning:!1}))}catch{}}var k=class{currentState;undoStack=[];listeners=new Set;constructor(e){this.currentState=e??D()}getState(){return this.currentState}canUndo(){return this.undoStack.length>0}subscribe(e){return this.listeners.add(e),()=>{this.listeners.delete(e)}}update(e,t=!0){let n=e(this.currentState);n!==this.currentState&&(t&&(this.undoStack.push(this.currentState),this.undoStack.length>40&&this.undoStack.shift()),this.currentState=n,O(n),this.emit())}undo(){let e=this.undoStack.pop();return e?(this.currentState={...e,audioRunning:this.currentState.audioRunning},O(this.currentState),this.emit(),!0):!1}setViewMode(e){this.update(t=>({...t,viewMode:e}),!1)}emit(){for(let e of this.listeners)e(this.currentState)}},A={linear:0,decibels:-96,signalPresent:!1,peakWarning:!1},j=.025;function ee(e){let t=e.sampleRate*2,n=e.createBuffer(1,t,e.sampleRate),r=n.getChannelData(0),i=0,a=0,o=0,s=0,c=0,l=0,u=0;for(let e=0;e<t;e+=1){let t=Math.random()*2-1;i=.99886*i+t*.0555179,a=.99332*a+t*.0750759,o=.969*o+t*.153852,s=.8665*s+t*.3104856,c=.55*c+t*.5329522,l=-.7616*l-t*.016898;let n=i+a+o+s+c+l+u+t*.5362;u=t*.115926,r[e]=n*.055}return n}function M(e,t){e.getFloatTimeDomainData(t);let n=0,r=0;for(let e=0;e<t.length;e+=1){let i=Math.abs(t[e]);i>r&&(r=i),n+=i*i}let i=Math.sqrt(n/t.length),a=Math.max(i*1.414,r*.65),o=a>3e-5?20*Math.log10(a):-96;return{linear:Math.min(1,a),decibels:o,signalPresent:o>-52,peakWarning:o>-3}}var N=class{audioContext=null;pinkNoiseBuffer=null;channels=[];destinations=null;talkbackOscillator=null;talkbackModulator=null;talkbackBus=null;monitorGain=null;monitorAnalyser=null;scratchBuffer=new Float32Array(new ArrayBuffer(1024));running=!1;isRunning(){return this.running}async start(e){this.audioContext||this.buildGraph(),this.audioContext&&this.audioContext.state===`suspended`&&await this.audioContext.resume(),this.running=!0,this.applyState(e)}async stop(){this.running=!1,this.audioContext&&this.audioContext.state===`running`&&await this.audioContext.suspend()}dispose(){this.running=!1;for(let e of this.channels)this.teardownChannelSource(e);if(this.talkbackOscillator)try{this.talkbackOscillator.stop()}catch{}if(this.talkbackModulator)try{this.talkbackModulator.stop()}catch{}this.audioContext&&=(this.audioContext.close(),null),this.channels=[],this.destinations=null}applyState(e){if(!this.audioContext||!this.destinations)return;let t=this.audioContext.currentTime,n=e.channels.some(e=>e.soloActive),r=e.channels.some(e=>e.beforeFaderListen),a=e.destinations.some(e=>e.afterFaderListen);for(let r=0;r<e.channels.length;r+=1){let a=e.channels[r],o=this.channels[r];if(!o)continue;o.sourceKind!==a.sourceKind&&this.configureChannelSource(o,a.sourceKind);let s=(a.inputMode===`OFF`?0:a.inputMode===`PAD`?l(-20):a.inputMode===`MIC`?l(6):1)*l(a.gainDecibels);o.inputGain.gain.setTargetAtTime(s,t,j),o.phaseGain.gain.setTargetAtTime(a.phaseInverted?-1:1,t,j);let c=a.highPassEnabled?Math.max(20,a.highPassHertz):10;o.highPassFilter.frequency.setTargetAtTime(c,t,j);let d=a.variant!==`M460`&&a.equaliser.enabled;o.equaliserLow.gain.setTargetAtTime(d?a.equaliser.lowDecibels:0,t,j),o.equaliserLowMid.gain.setTargetAtTime(d&&a.variant===`M460M`?a.equaliser.lowMidDecibels:0,t,j),o.equaliserHighMid.gain.setTargetAtTime(d?a.equaliser.highMidDecibels:0,t,j),o.equaliserHigh.gain.setTargetAtTime(d?a.equaliser.highDecibels:0,t,j);let f=!n||a.soloActive,p=a.channelOn&&f?l(u(a.faderLevel)):0;o.channelFader.gain.setTargetAtTime(p,t,j),o.panner.pan.setTargetAtTime(a.panEnabled?a.panPosition:0,t,j),o.beforeFaderListenSend.gain.setTargetAtTime(+!!a.beforeFaderListen,t,j);for(let e of i){let n=e.identifier,r=!!a.busAssignments[n],i=a.sendControls[n];if(e.group===`bus`)o.beforeSends[n].gain.setTargetAtTime(0,t,j),o.postSends[n].gain.setTargetAtTime(+!!r,t,j);else{let e=r?l(u(i.level)):0,s=i.beforeFader;o.beforeSends[n].gain.setTargetAtTime(s&&a.inputMode!==`OFF`?e:0,t,j),o.postSends[n].gain.setTargetAtTime(s?0:e,t,j)}}}this.talkbackBus&&this.talkbackBus.gain.setTargetAtTime(e.talkbackLevel*.25,t,j);let o=r||a;for(let n of e.destinations){let r=this.destinations[n.identifier];if(!r)continue;let i=w(n);r.duckStage.gain.setTargetAtTime(i,t,j);let a=n.group===`interruptible`&&n.interruptActive||n.group===`foldback`&&e.talkbackToFoldback;r.talkbackInject.gain.setTargetAtTime(+!!a,t,j);let s=n.muted?0:l(u(n.level));r.masterGain.gain.setTargetAtTime(s,t,j),r.afterFaderListenSend.gain.setTargetAtTime(+!!n.afterFaderListen,t,j),r.programMonitorSend.gain.setTargetAtTime(+(n.identifier===`program`&&!o),t,j)}if(this.monitorGain){let n=e.monitorDimmed?l(-18):1,r=l(u(e.monitorLevel))*n*.35;this.monitorGain.gain.setTargetAtTime(r,t,j)}}readMeters(){let e={};for(let t of i)e[t.identifier]=A;if(!this.running||!this.audioContext||!this.destinations||!this.monitorAnalyser)return{channelMeters:Array.from({length:8},()=>A),destinationMeters:e,monitorMeter:A};let t=this.channels.map(e=>M(e.channelAnalyser,this.scratchBuffer)),n={};for(let e of i)n[e.identifier]=M(this.destinations[e.identifier].analyser,this.scratchBuffer);return{channelMeters:t,destinationMeters:n,monitorMeter:M(this.monitorAnalyser,this.scratchBuffer)}}buildGraph(){let e=new(window.AudioContext||window.webkitAudioContext);this.audioContext=e,this.pinkNoiseBuffer=ee(e);let t=e.createGain();t.gain.value=.25;let n=e.createAnalyser();n.fftSize=256,t.connect(n),n.connect(e.destination),this.monitorGain=t,this.monitorAnalyser=n;let r=e.createGain();r.connect(t);let a=e.createGain();a.connect(t);let o=e.createOscillator();o.type=`triangle`,o.frequency.value=520;let s=e.createOscillator();s.type=`sine`,s.frequency.value=4.5;let c=e.createGain();c.gain.value=85,s.connect(c),c.connect(o.frequency);let l=e.createGain();l.gain.value=.2,o.connect(l),o.start(),s.start(),this.talkbackOscillator=o,this.talkbackModulator=s,this.talkbackBus=l;let u={};for(let n of i){let r=e.createGain(),i=e.createGain(),o=e.createGain();o.gain.value=0;let s=e.createGain(),c=e.createAnalyser();c.fftSize=256;let d=e.createGain();d.gain.value=0;let f=e.createGain();f.gain.value=+(n.identifier===`program`),r.connect(i),i.connect(s),l.connect(o),o.connect(s),s.connect(c),s.connect(d),d.connect(a),s.connect(f),f.connect(t),u[n.identifier]={sumInput:r,duckStage:i,talkbackInject:o,masterGain:s,analyser:c,afterFaderListenSend:d,programMonitorSend:f}}this.destinations=u,this.channels=[];for(let t=0;t<8;t+=1){let t=e.createGain(),n=e.createGain(),a=e.createBiquadFilter();a.type=`highpass`,a.frequency.value=80,a.Q.value=.707;let o=e.createBiquadFilter();o.type=`lowshelf`,o.frequency.value=100;let s=e.createBiquadFilter();s.type=`peaking`,s.frequency.value=600,s.Q.value=1.2;let c=e.createBiquadFilter();c.type=`peaking`,c.frequency.value=2800,c.Q.value=1.1;let l=e.createBiquadFilter();l.type=`highshelf`,l.frequency.value=9500;let d=e.createGain(),f=e.createGain(),p=e.createStereoPanner(),m=e.createGain(),h=e.createAnalyser();h.fftSize=256;let g=e.createGain();g.gain.value=0,t.connect(n),n.connect(a),a.connect(o),o.connect(s),s.connect(c),c.connect(l),l.connect(d),d.connect(f),d.connect(g),g.connect(r),f.connect(p),p.connect(m),m.connect(h);let _={},v={};for(let t of i){let n=e.createGain();n.gain.value=0;let r=e.createGain();r.gain.value=0,d.connect(n),n.connect(u[t.identifier].sumInput),m.connect(r),r.connect(u[t.identifier].sumInput),_[t.identifier]=n,v[t.identifier]=r}this.channels.push({sourceKind:`silent`,sourceNode:null,oscillator:null,pulseOscillator:null,pulseDepth:null,microphoneStream:null,inputGain:t,phaseGain:n,highPassFilter:a,equaliserLow:o,equaliserLowMid:s,equaliserHighMid:c,equaliserHigh:l,beforeFaderTap:d,channelFader:f,panner:p,postFaderTap:m,channelAnalyser:h,beforeFaderListenSend:g,beforeSends:_,postSends:v})}}teardownChannelSource(e){if(e.sourceNode){try{e.sourceNode.disconnect()}catch{}e.sourceNode=null}if(e.oscillator){try{e.oscillator.stop()}catch{}e.oscillator=null}if(e.pulseOscillator){try{e.pulseOscillator.stop()}catch{}e.pulseOscillator=null}if(e.pulseDepth){try{e.pulseDepth.disconnect()}catch{}e.pulseDepth=null}if(e.microphoneStream){for(let t of e.microphoneStream.getTracks())t.stop();e.microphoneStream=null}}configureChannelSource(e,t){if(this.teardownChannelSource(e),e.sourceKind=t,this.audioContext&&t!==`silent`&&t!==`tap-flow`){if(t===`tone-1000`||t===`tone-400`){let n=this.audioContext.createOscillator(),r=this.audioContext.createGain();n.type=`sine`,n.frequency.value=t===`tone-1000`?1e3:400,r.gain.value=.22,n.connect(r),r.connect(e.inputGain),n.start(),e.oscillator=n,e.sourceNode=r}else if(t===`pink-noise`&&this.pinkNoiseBuffer){let t=this.audioContext.createBufferSource();t.buffer=this.pinkNoiseBuffer,t.loop=!0,t.connect(e.inputGain),t.start(),e.sourceNode=t}else if(t===`voice-pulse`){let t=this.audioContext.createOscillator();t.type=`sawtooth`,t.frequency.value=260;let n=this.audioContext.createBiquadFilter();n.type=`bandpass`,n.frequency.value=950,n.Q.value=1.4;let r=this.audioContext.createGain();r.gain.value=.16;let i=this.audioContext.createOscillator();i.type=`sine`,i.frequency.value=3.2;let a=this.audioContext.createGain();a.gain.value=.14,i.connect(a),a.connect(r.gain),t.connect(n),n.connect(r),r.connect(e.inputGain),t.start(),i.start(),e.oscillator=t,e.pulseOscillator=i,e.pulseDepth=a,e.sourceNode=r}else t===`microphone`&&navigator.mediaDevices?.getUserMedia&&navigator.mediaDevices.getUserMedia({audio:!0}).then(t=>{if(!this.audioContext||e.sourceKind!==`microphone`){for(let e of t.getTracks())e.stop();return}let n=this.audioContext.createMediaStreamSource(t);n.connect(e.inputGain),e.microphoneStream=t,e.sourceNode=n}).catch(()=>{})}}};function P(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function F(e){return-135+Math.min(1,Math.max(0,e))*270}function I(e){return e<=-54?-44:-44+(Math.min(3,Math.max(-42,e))+42)/45*88}function L(e){let t=(e.angle??F(e.normalised)).toFixed(1);return`
    <div class="${e.small?`m460-knob m460-knob-small`:`m460-knob`}" ${e.dataAttributes} role="slider" tabindex="0"
      aria-label="${P(e.label)}" aria-valuetext="${P(e.valueText)}"
      title="${P(e.label)}: ${P(e.valueText)} (drag up/down or scroll)">
      <div class="m460-knob-dial">
        <svg viewBox="-24 -24 48 48" class="m460-knob-svg" aria-hidden="true">
          <circle cx="0" cy="0" r="20" class="m460-knob-skirt" />
          <g class="m460-knob-rotor" style="transform: rotate(${t}deg)">
            <circle cx="0" cy="0" r="15" class="m460-knob-body" />
            <circle cx="0" cy="0" r="9.5" class="m460-knob-cap m460-cap-${e.capTone}" />
            <line x1="0" y1="-4" x2="0" y2="-16.5" class="m460-knob-pointer" />
          </g>
        </svg>
      </div>
      <div class="m460-knob-label">${P(e.label)}</div>
      <div class="m460-knob-readout">${P(e.valueText)}</div>
    </div>`}function R(e,t,n=!1){return`
    <div class="m460-vu${n?` m460-vu-compact`:``}" data-meter-id="${P(e)}">
      <svg viewBox="0 0 110 64" class="m460-vu-svg" aria-label="${P(t)}">
        <rect x="1.5" y="1.5" width="107" height="61" rx="3" class="m460-vu-bezel" />
        <rect x="5" y="5" width="100" height="54" rx="2" class="m460-vu-face" />
        <path d="M 16 44 A 46 46 0 0 1 73 18" class="m460-vu-scale" fill="none" />
        <path d="M 73 18 A 46 46 0 0 1 94 44" class="m460-vu-scale-red" fill="none" />
        <text x="16" y="34" class="m460-vu-tick">-20</text>
        <text x="34" y="23" class="m460-vu-tick">-10</text>
        <text x="53" y="18" class="m460-vu-tick">-3</text>
        <text x="72" y="18" class="m460-vu-tick-red">0</text>
        <text x="87" y="29" class="m460-vu-tick-red">+3</text>
        <text x="55" y="42" text-anchor="middle" class="m460-vu-caption">${P(t)}</text>
        <g class="m460-vu-needle-group" style="transform: rotate(-44deg)">
          <line x1="55" y1="58" x2="55" y2="12" class="m460-vu-needle" />
        </g>
        <circle cx="55" cy="58" r="5" class="m460-vu-pivot" />
      </svg>
      <span class="m460-vu-peak-lamp" aria-hidden="true"></span>
    </div>`}function z(e,t){if(!e)return;let n=e.querySelector(`.m460-vu-needle-group`);if(n){let e=I(t.decibels);n.style.transform=`rotate(${e.toFixed(1)}deg)`}let r=e.querySelector(`.m460-vu-peak-lamp`);r&&r.classList.toggle(`lit`,t.peakWarning)}function B(e,t){let n=null,r=0;e.addEventListener(`pointerdown`,e=>{let i=e.target?.closest(`.m460-knob`);i&&(e.detail===2?t(i,0,!0):(n=i,r=e.clientY,i.setPointerCapture(e.pointerId),e.preventDefault()))}),e.addEventListener(`pointermove`,e=>{if(!n)return;let i=r-e.clientY;if(r=e.clientY,i===0)return;let a=e.shiftKey?.002:.0065;t(n,i*a,!1)});let i=()=>{n=null};e.addEventListener(`pointerup`,i),e.addEventListener(`pointercancel`,i),e.addEventListener(`wheel`,e=>{let n=e.target?.closest(`.m460-knob`);if(!n)return;e.preventDefault();let r=e.shiftKey?.015:.04;t(n,(e.deltaY<0?1:-1)*r,!1)},{passive:!1}),e.addEventListener(`keydown`,e=>{let n=e.target?.closest(`.m460-knob`);n&&(e.key===`ArrowUp`||e.key===`ArrowRight`?(e.preventDefault(),t(n,.04,!1)):e.key===`ArrowDown`||e.key===`ArrowLeft`?(e.preventDefault(),t(n,-.04,!1)):(e.key===`Home`||e.key===`0`)&&(e.preventDefault(),t(n,0,!0)))})}var V=[`M460`,`M460A`,`M460M`],H=[`OFF`,`MIC`,`PAD`,`LINE`],U=[{value:`silent`,label:`SILENT`},{value:`voice-pulse`,label:`VOICE PULSE`},{value:`tone-1000`,label:`1 KHZ TONE`},{value:`tone-400`,label:`400 HZ TONE`},{value:`pink-noise`,label:`PINK NOISE`},{value:`microphone`,label:`MIC INPUT`},{value:`tap-flow`,label:`TAP MXL FLOW`}];function W(e,t){let n=o.map(n=>{let r=e.busAssignments[n.identifier];return`
      <button type="button"
        class="m460-rect-key m460-rect-white${r?` lit`:``}"
        data-action="toggle-crosspoint"
        data-channel="${t}"
        data-destination="${n.identifier}"
        aria-pressed="${r?`true`:`false`}"
        title="Route CH ${e.channelNumber} (${P(e.label)}) to ${P(n.fullName)}">
        <span>${P(n.shortLabel)}</span>
      </button>`}).join(``),r=a.map(n=>{let r=e.busAssignments[n.identifier];return`
      <button type="button"
        class="m460-rect-key m460-rect-yellow${r?` lit`:``}"
        data-action="toggle-crosspoint"
        data-channel="${t}"
        data-destination="${n.identifier}"
        aria-pressed="${r?`true`:`false`}"
        title="Route CH ${e.channelNumber} (${P(e.label)}) to ${P(n.fullName)}">
        <span>${P(n.shortLabel)}</span>
      </button>`}).join(``);return`
    <div class="m460-assign-bank">
      <div class="m460-module-head">
        <span>WBS</span>
        <i class="m460-screw" aria-hidden="true"></i>
        <span>CH ${e.channelNumber}</span>
      </div>
      <div class="m460-bank-section-label">BUS ASSIGN</div>
      <div class="m460-rect-grid m460-rect-grid-bus">${n}</div>
      <div class="m460-bank-section-label">AUX / FB / IFB</div>
      <div class="m460-rect-grid m460-rect-grid-send">${r}</div>
    </div>`}function G(e,t){if(e.variant===`M460`)return`
      <div class="m460-strip-block m460-eq-slot m460-eq-blank">
        <div class="m460-block-title">PREAMP ONLY</div>
        <div class="m460-block-note">4-110 TRANSFORMER STAGE</div>
      </div>`;let n=e.equaliser,r=n.enabled?``:` m460-dimmed`,i=L({label:`LF`,valueText:d(n.lowDecibels),normalised:(n.lowDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-low" data-channel="${t}"`}),a=e.variant===`M460M`?L({label:`LMF`,valueText:d(n.lowMidDecibels),normalised:(n.lowMidDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-low-mid" data-channel="${t}"`}):``,o=L({label:e.variant===`M460M`?`HMF`:`MF`,valueText:d(n.highMidDecibels),normalised:(n.highMidDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-high-mid" data-channel="${t}"`}),s=L({label:`HF`,valueText:d(n.highDecibels),normalised:(n.highDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-high" data-channel="${t}"`}),c=e.variant===`M460M`?`<button type="button" class="m460-round-key${e.soundReinforcementDirectOut?` lit-amber`:``}"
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
    </div>`}function K(e,t){return`
    <div class="m460-strip-block">
      <div class="m460-block-title">SEND LEVELS</div>
      <div class="m460-send-grid">${a.map(n=>{let r=e.sendControls[n.identifier],i=u(r.level),a=n.group===`interruptible`?`amber`:n.group===`foldback`?`blue`:`grey`,o=r.level<=0?`off`:r.beforeFader?`pre`:`post`,s=o===`off`?0:(r.beforeFader?-1:1)*r.level;return`
      <div class="m460-send-row${r.assigned?` active`:` m460-dimmed`}" data-tap="${o}">
        <div class="m460-send-knob">
          <svg class="m460-send-scale" viewBox="-24 -24 48 48" aria-hidden="true"><path class="m460-send-pre" d="M-8 20.5A22 22 0 0 1 -14.7 -16.4"/><path class="m460-send-post" d="M8 20.5A22 22 0 0 0 14.7 -16.4"/></svg>
          ${L({label:n.shortLabel,valueText:!r.assigned||o===`off`?`OFF`:`${o.toUpperCase()} ${d(i)}`,normalised:r.level,angle:180-s*150,capTone:a,small:!0,dataAttributes:`data-knob="send-level" data-channel="${t}" data-destination="${n.identifier}"`})}
          <button type="button" class="m460-send-push"
            data-action="toggle-crosspoint" data-channel="${t}" data-destination="${n.identifier}"
            aria-pressed="${r.assigned?`true`:`false`}"
            title="Push: ${P(n.fullName)} off or on. Turn left PRE, right POST; double-click: the other tap"></button>
        </div>
      </div>`}).join(``)}</div>
    </div>`}function q(e,t,n){let r=V.map(n=>`
      <button type="button" class="m460-variant-key${e.variant===n?` active`:``}"
        data-action="set-variant" data-channel="${t}" data-variant="${n}"
        aria-pressed="${e.variant===n?`true`:`false`}">${n}</button>`).join(``),i=H.map(n=>`
      <button type="button" class="m460-mode-key${e.inputMode===n?` active`:``}"
        data-action="set-input-mode" data-channel="${t}" data-mode="${n}"
        aria-pressed="${e.inputMode===n?`true`:`false`}">${n}</button>`).join(``),a=U.map(t=>`<option value="${t.value}"${e.sourceKind===t.value?` selected`:``}>${t.label}</option>`).join(``),o=e.sourceKind===`tap-flow`?`<select class="m460-dot-select" data-action="set-tap-flow" data-channel="${t}" aria-label="Audio Tap flow for channel ${e.channelNumber}">
          <option value="">PICK TAP FLOW</option>
          ${n.map(t=>`<option value="${P(t.flowIdentifier)}"${e.tapFlowIdentifier===t.flowIdentifier?` selected`:``}>${P(t.label)}</option>`).join(``)}
        </select>`:``,s=L({label:`SENS`,valueText:d(e.gainDecibels),normalised:(e.gainDecibels+20)/50,capTone:`red`,dataAttributes:`data-knob="gain" data-channel="${t}"`}),l=L({label:`HPF`,valueText:e.highPassEnabled?`${Math.round(e.highPassHertz)} Hz`:`OFF`,normalised:(e.highPassHertz-40)/210,capTone:`grey`,small:!0,dataAttributes:`data-knob="hpf" data-channel="${t}"`}),f=Math.abs(e.panPosition)<.04?`CENTER`:e.panPosition<0?`L ${Math.round(Math.abs(e.panPosition)*100)}`:`R ${Math.round(e.panPosition*100)}`,p=L({label:`PAN`,valueText:e.panEnabled?f:`BYP`,normalised:(e.panPosition+1)/2,capTone:`white`,small:!0,dataAttributes:`data-knob="pan" data-channel="${t}"`}),m=u(e.faderLevel),h=c(e.faderLevel,0,1)*100;return`
    <section class="m460-strip" data-channel-strip="${t}" data-variant="${e.variant}">
      ${W(e,t)}
      <div class="m460-aluminium-rail" aria-hidden="true"></div>
      <div class="m460-input-module">
        <div class="m460-module-head">
          <span>WBS</span>
          <i class="m460-screw" aria-hidden="true"></i>
          <span class="m460-model-tag">${e.variant}</span>
        </div>

        <div class="m460-variant-bar" role="group" aria-label="Module variant">${r}</div>

        <div class="m460-strip-block">
          <div class="m460-block-title">SOURCE &amp; PREAMP</div>
          <select class="m460-dot-select" data-action="set-source" data-channel="${t}" aria-label="Audio source for channel ${e.channelNumber}">
            ${a}
          </select>
          ${o}
          <div class="m460-mode-bar" role="group" aria-label="Input selector">${i}</div>
          <div class="m460-preamp-row">
            ${s}
            <div class="m460-preamp-side">
              ${l}
              <div class="m460-round-cluster">
                <button type="button" class="m460-round-key${e.phaseInverted?` lit-amber`:``}"
                  data-action="toggle-phase" data-channel="${t}"
                  aria-pressed="${e.phaseInverted?`true`:`false`}"
                  title="Polarity Invert (180 degrees)">&Oslash;</button>
                <button type="button" class="m460-round-key${e.highPassEnabled?` lit-green`:``}"
                  data-action="toggle-hpf" data-channel="${t}"
                  aria-pressed="${e.highPassEnabled?`true`:`false`}"
                  title="High-Pass Filter SW17">HP</button>
              </div>
            </div>
          </div>
        </div>

        ${G(e,t)}
        ${K(e,t)}

        <div class="m460-strip-block">
          <div class="m460-pan-row">
            ${p}
            <button type="button" class="m460-round-key${e.panEnabled?` lit-green`:``}"
              data-action="toggle-pan" data-channel="${t}"
              aria-pressed="${e.panEnabled?`true`:`false`}"
              title="Pan Pot Insert">PAN</button>
          </div>
        </div>

        <div class="m460-meter-slot">
          ${R(`channel-${t}`,`CH ${e.channelNumber}`,!0)}
        </div>

        <div class="m460-fader-stage">
          <div class="m460-fader-scale" aria-hidden="true">
            <span>+10</span><span>0</span><span>-10</span><span>-20</span><span>-40</span><span>&infin;</span>
          </div>
          <div class="m460-fader-track-wrap">
            <input type="range" class="m460-fader-input" min="0" max="1" step="0.005"
              value="${e.faderLevel.toFixed(3)}"
              data-action="set-fader" data-channel="${t}"
              aria-label="Channel ${e.channelNumber} fader"
              style="--fader-fill:${h.toFixed(1)}%" />
            <div class="m460-fader-readout">${P(d(m))}</div>
          </div>
        </div>

        <div class="m460-transport-keys">
          <button type="button" class="m460-cue-key${e.beforeFaderListen?` lit-amber`:``}"
            data-action="toggle-pfl" data-channel="${t}"
            aria-pressed="${e.beforeFaderListen?`true`:`false`}"
            title="Pre-Fader Listen to monitor bus">PFL</button>
          <button type="button" class="m460-cue-key${e.soloActive?` lit-blue`:``}"
            data-action="toggle-solo" data-channel="${t}"
            aria-pressed="${e.soloActive?`true`:`false`}"
            title="Solo in place">SOLO</button>
        </div>

        <button type="button" class="m460-chon-key${e.channelOn?` lit`:``}"
          data-action="toggle-channel-on" data-channel="${t}"
          aria-pressed="${e.channelOn?`true`:`false`}">
          ${e.channelOn?`CH ON`:`OFF`}
        </button>

        <input type="text" class="m460-scribble-tape" maxlength="10"
          value="${P(e.label)}"
          data-action="set-label" data-channel="${t}"
          aria-label="Channel ${e.channelNumber} scribble strip name" />

        <div class="m460-module-foot">
          <span>${e.variant}</span>
          <i class="m460-screw" aria-hidden="true"></i>
        </div>
      </div>
    </section>`}function J(e,t,n,r,i){if(t===`gain`){let t=r?0:c(e.gainDecibels+n*50,-20,30);return{...e,gainDecibels:Math.round(t*2)/2}}if(t===`hpf`){let t=r?80:c(e.highPassHertz+n*210,40,250);return{...e,highPassEnabled:!0,highPassHertz:Math.round(t)}}if(t===`pan`){let t=r?0:c(e.panPosition+n*2,-1,1);return{...e,panPosition:Math.round(t*100)/100}}if(t.startsWith(`eq-`)){let i=e=>r?0:Math.round(c(e+n*24,-12,12)*2)/2,a={...e.equaliser,enabled:!0};return t===`eq-low`&&(a.lowDecibels=i(a.lowDecibels)),t===`eq-low-mid`&&(a.lowMidDecibels=i(a.lowMidDecibels)),t===`eq-high-mid`&&(a.highMidDecibels=i(a.highMidDecibels)),t===`eq-high`&&(a.highDecibels=i(a.highDecibels)),{...e,equaliser:a}}if(t===`send-level`&&i){let t=e.sendControls[i],a=(t.beforeFader?-1:1)*t.level,o=a===0?n:c(a+n,-1,1),s=Math.abs(o)<.01?0:o,l=r?t.level:Math.abs(s),u=r?!t.beforeFader:s===0?t.beforeFader:s<0;return{...e,busAssignments:{...e.busAssignments,[i]:!0},sendControls:{...e.sendControls,[i]:{...t,assigned:!0,level:Math.round(l*1e3)/1e3,beforeFader:u}}}}return e}var Y=[{group:`bus`,heading:`PROGRAM & SUBGROUP BUSES`},{group:`auxiliary`,heading:`AUXILIARY SENDS (AUX 1-4)`},{group:`foldback`,heading:`STUDIO FOLDBACK (FB 1-2)`},{group:`interruptible`,heading:`INTERRUPTIBLE FOLDBACK (IFB 1-2)`}],te=[{decibels:-12,label:`-12`},{decibels:-18,label:`-18`},{decibels:-24,label:`-24`},{decibels:-96,label:`CUT`}];function ne(e,t){let n=u(e.level),r=e.identifier===`program`?`red`:e.group===`interruptible`?`amber`:e.group===`foldback`?`blue`:`white`,i=L({label:`LEVEL`,valueText:e.muted?`MUTED`:d(n),normalised:e.level,capTone:r,small:!0,dataAttributes:`data-knob="master-level" data-destination="${e.identifier}"`}),a=Array.from({length:13},(t,n)=>{let r=n===0?`LOCAL`:`RTR ${n}`;return`<option value="${n}"${e.tapRouterOutput===n?` selected`:``}>${r}</option>`}).join(``),o=e.group===`interruptible`?`
        <div class="m460-ifb-box">
          <button type="button" class="m460-talk-key${e.interruptActive?` lit`:``}"
            data-action="toggle-ifb-interrupt" data-destination="${e.identifier}"
            aria-pressed="${e.interruptActive?`true`:`false`}"
            title="Interrupt ${P(e.shortLabel)}: duck programme feed and inject producer talkback">
            ${e.interruptActive?`TALKING`:`INTERRUPT`}
          </button>
          <div class="m460-dim-bar" role="group" aria-label="IFB dim depth">
            ${te.map(t=>`
                <button type="button" class="m460-mini-pill${e.interruptDimDecibels===t.decibels?` lit`:``}"
                  data-action="set-ifb-dim" data-destination="${e.identifier}" data-decibels="${t.decibels}">${t.label}</button>`).join(``)}
          </div>
        </div>`:``;return`
    <div class="m460-dest-card m460-group-${e.group}${e.muted?` is-muted`:``}${e.interruptActive?` is-interrupt`:``}">
      <div class="m460-dest-head">
        <span class="m460-dest-name">${P(e.shortLabel)}</span>
        <span class="m460-dest-count">${t} IN</span>
      </div>
      ${R(`destination-${e.identifier}`,e.shortLabel,!0)}
      <div class="m460-dest-controls">
        ${i}
        <div class="m460-dest-buttons">
          <button type="button" class="m460-cue-key${e.afterFaderListen?` lit-amber`:``}"
            data-action="toggle-afl" data-destination="${e.identifier}"
            aria-pressed="${e.afterFaderListen?`true`:`false`}"
            title="After-Fader Listen on monitor bus">AFL</button>
          <button type="button" class="m460-cue-key${e.muted?` lit-red`:``}"
            data-action="toggle-dest-mute" data-destination="${e.identifier}"
            aria-pressed="${e.muted?`true`:`false`}"
            title="Mute destination output">MUTE</button>
          <select class="m460-rtr-select" data-action="set-tap-output" data-destination="${e.identifier}"
            aria-label="Audio Tap router output for ${P(e.shortLabel)}">
            ${a}
          </select>
        </div>
      </div>
      ${o}
    </div>`}function X(e){let t=Y.map(t=>{let n=e.destinations.filter(e=>e.group===t.group).map(t=>{let n=e.channels.filter(e=>e.busAssignments[t.identifier]).length;return ne(t,n)}).join(``);return`
      <div class="m460-dest-group">
        <div class="m460-group-heading">${t.heading}</div>
        <div class="m460-dest-grid">${n}</div>
      </div>`}).join(``),n=L({label:`MON LVL`,valueText:e.monitorDimmed?`DIM -18`:d(u(e.monitorLevel)),normalised:e.monitorLevel,capTone:`white`,small:!0,dataAttributes:`data-knob="monitor-level"`}),r=L({label:`TB LVL`,valueText:`${Math.round(e.talkbackLevel*100)}%`,normalised:e.talkbackLevel,capTone:`amber`,small:!0,dataAttributes:`data-knob="talkback-level"`}),i=(()=>{let t=e.channels.find(e=>e.beforeFaderListen);if(t)return`PFL: CH ${t.channelNumber} (${t.label})`;let n=e.destinations.find(e=>e.afterFaderListen);return n?`AFL: ${n.shortLabel}`:`MONITOR: PGM STEREO`})();return`
    <section class="m460-panel m460-master-module" aria-label="M460-BUS Master Outputs and IFB Control">
      <div class="m460-module-head">
        <span>WBS</span>
        <i class="m460-screw" aria-hidden="true"></i>
        <span>M460-BUS MASTER / AUX / FB / IFB</span>
      </div>

      <div class="m460-control-room-bar">
        <div class="m460-cr-meter-box">
          ${R(`monitor-bus`,`CONTROL ROOM`,!1)}
          <div class="m460-cr-status">${P(i)}</div>
        </div>
        <div class="m460-cr-knobs">
          ${n}
          ${r}
        </div>
        <div class="m460-cr-keys">
          <button type="button" class="m460-toolbar-key${e.monitorDimmed?` lit-amber`:``}"
            data-action="toggle-monitor-dim" aria-pressed="${e.monitorDimmed?`true`:`false`}">DIM -18</button>
          <button type="button" class="m460-toolbar-key${e.talkbackToFoldback?` lit-red`:``}"
            data-action="toggle-tb-foldback" aria-pressed="${e.talkbackToFoldback?`true`:`false`}">TB &rarr; FB 1/2</button>
          <button type="button" class="m460-toolbar-key" data-action="clear-listen">CLEAR PFL/AFL</button>
        </div>
      </div>

      <div class="m460-dest-sections">${t}</div>

      <div class="m460-module-foot">
        <span>MASTER BUSES, SENDS &amp; INTERRUPTIBLE FOLDBACK</span>
        <i class="m460-screw" aria-hidden="true"></i>
      </div>
    </section>`}function Z(e,t,n,r=.78){return n?r:Math.round(c(e+t,0,1)*1e3)/1e3}var re=[{preset:`broadcast`,label:`BROADCAST`},{preset:`mix-minus`,label:`MIX-MINUS`},{preset:`one-to-one`,label:`1:1 DIRECT`},{preset:`all-program`,label:`ALL PGM`},{preset:`clear`,label:`CLEAR`}],ie=[`A`,`B`,`C`,`D`];function Q(e,t){let n=E(e),r=i.map(t=>{let n=e.destinations.find(e=>e.identifier===t.identifier),r=n?.muted?` is-muted`:``,i=n?.interruptActive?` is-interrupt`:``;return`
      <th scope="col" class="m460-mx-colhead ${t.accentClass}${r}${i}">
        <div class="m460-mx-col-short">${P(t.shortLabel)}</div>
        <div class="m460-mx-col-group">${P(t.group.toUpperCase())}</div>
      </th>`}).join(``),a=e.channels.map((e,t)=>{let n=i.map(n=>{let r=e.busAssignments[n.identifier],i=e.sendControls[n.identifier],a=n.group===`bus`?`m460-xpt-white`:`m460-xpt-yellow`,o=n.group===`bus`?``:i.beforeFader?`P`:`F`;return`
          <td class="m460-mx-cell">
            <button type="button"
              class="m460-xpt-key ${a}${r?` lit`:``}"
              data-action="toggle-crosspoint"
              data-channel="${t}"
              data-destination="${n.identifier}"
              aria-pressed="${r?`true`:`false`}"
              title="CH ${e.channelNumber} (${P(e.label)}) -> ${P(n.fullName)}">
              <span class="m460-xpt-led" aria-hidden="true"></span>
              <span class="m460-xpt-tag">${r?o||`ON`:``}</span>
            </button>
          </td>`}).join(``);return`
        <tr class="m460-mx-row${e.channelOn?` is-live`:``}">
          <th scope="row" class="m460-mx-rowhead">
            <span class="m460-mx-signal-led" data-row-signal="${t}" aria-hidden="true"></span>
            <span class="m460-mx-chnum">CH ${e.channelNumber}</span>
            <span class="m460-mx-chname">${P(e.label)}</span>
            <span class="m460-mx-chvar">${e.variant}</span>
          </th>
          ${n}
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
          ${ie.map(t=>{let n=!!e.snapshots[t];return`
      <div class="m460-snap-pair">
        <button type="button" class="m460-toolbar-key${n?` lit-amber`:``}"
          data-action="recall-snapshot" data-slot="${t}"
          title="${n?`Recall memory ${t}`:`Memory ${t} is empty`}">MEM ${t}</button>
        <button type="button" class="m460-toolbar-mini"
          data-action="save-snapshot" data-slot="${t}"
          title="Store current console and router state into memory ${t}">STO</button>
      </div>`}).join(``)}
        </div>
        <div class="m460-toolbar-group">
          <button type="button" class="m460-toolbar-key" data-action="undo"${t?``:` disabled`} title="Undo last routing change (Ctrl+Z)">UNDO</button>
          <span class="m460-dot-counter">${n} XPT</span>
        </div>
      </div>

      <div class="m460-matrix-wrap">
        <table class="m460-mx-table">
          <thead>
            <tr>
              <th scope="col" class="m460-mx-corner">INPUT &rarr; DEST</th>
              ${r}
            </tr>
          </thead>
          <tbody>${a}</tbody>
        </table>
      </div>

      <div class="m460-module-foot">
        <span>8 &times; 13 BUS / AUX / FB / IFB MATRIX</span>
        <i class="m460-screw" aria-hidden="true"></i>
      </div>
    </section>`}var ae=class{online=!1;baseAddress=``;flows=[];lastSyncText=`STANDALONE`;lastSentPayloads=new Map;listeners=new Set;pollTimer=null;getSnapshot(){return{online:this.online,baseAddress:this.baseAddress,flows:this.flows,lastSyncText:this.lastSyncText}}subscribe(e){return this.listeners.add(e),()=>{this.listeners.delete(e)}}configure(e){let t=e.trim().replace(/\/+$/,``);this.baseAddress=t,this.lastSentPayloads.clear(),this.pollTimer!==null&&(window.clearInterval(this.pollTimer),this.pollTimer=null),t?(this.probeOnce(),this.pollTimer=window.setInterval(()=>{this.probeOnce()},5e3)):(this.online=!1,this.flows=[],this.lastSyncText=`STANDALONE`,this.emit())}dispose(){this.pollTimer!==null&&(window.clearInterval(this.pollTimer),this.pollTimer=null)}async probeOnce(){if(this.baseAddress)try{let e=await fetch(`${this.baseAddress}/api/mxl?fields=flow_id,id,label,format,media_type,active`,{cache:`no-store`});if(!e.ok){this.markOffline(`HTTP ${e.status}`);return}let t=await e.json(),n=Array.isArray(t)?t:Array.isArray(t.flows)?t.flows:[];this.flows=n.map(e=>{let t=String(e.flow_id??e.id??``).trim();return{flowIdentifier:t,label:String(e.label??t).trim(),mediaType:String(e.media_type??`audio`),active:!!(e.active??!0)}}).filter(e=>e.flowIdentifier.length>0),this.online=!0,this.lastSyncText=`TAP ONLINE (${this.flows.length} FLOWS)`,this.emit()}catch{this.markOffline(`STANDALONE (NO TAP)`)}}async syncRouting(e){if(!this.online||!this.baseAddress)return;let t=T(e);for(let e of t){let t=JSON.stringify(e);if(this.lastSentPayloads.get(e.out)!==t){this.lastSentPayloads.set(e.out,t);try{await fetch(`${this.baseAddress}/api/router`,{method:`POST`,headers:{"Content-Type":`application/json`},body:t})}catch{this.markOffline(`TAP LINK LOST`);return}}}}markOffline(e){let t=this.online||this.lastSyncText!==e;this.online=!1,this.lastSyncText=e,t&&this.emit()}emit(){let e=this.getSnapshot();for(let t of this.listeners)t(e)}},oe={M460:`M460 INPUT`,M460A:`M460A INPUT`,M460M:`M460M INPUT/EQ`},$=(e,t,n,r,i=``)=>`<section class="wbs-mod m460-rack-mod ${i}" data-rack-units="${t}" style="--rack-units:${t}" aria-label="${P(`${e} ${n}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${P(e)}</span></div>
    ${r}
    <div class="wbs-mod-does">${P(n)}</div>
  </section>`;function se(e,t={}){let n=new k,r=new N,a=new ae,o=t.rack,s=o?o.tapBase:n.getState().tapBaseAddress;o&&n.update(e=>({...e,channels:e.channels.map(e=>({...e,sourceKind:`tap-flow`}))}),!1),s&&a.configure(s);let c=null,l=()=>{let t=n.getState(),r=a.getSnapshot(),i=t.channels.map((e,t)=>q(e,t,r.flows)).join(``);e.innerHTML=o?`<div class="wbs-bay m460-rack-bay" data-view="split">${t.channels.map((e,t)=>$(e.variant,2,oe[e.variant]??`INPUT`,q(e,t,r.flows),`m460-rack-strip`)).join(``)}${$(`M460-MX`,5,`ROUTER MATRIX`,Q(t,n.canUndo()),`m460-rack-matrix`)}${$(`M460-BUS`,5,`BUS & IFB MASTER`,X(t),`m460-rack-master`)}</div>`:`
      <div class="m460-shell" data-view="${t.viewMode}">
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
              <button type="button" data-action="set-view" data-view="split" class="${t.viewMode===`split`?`active`:``}">Split</button>
              <button type="button" data-action="set-view" data-view="console" class="${t.viewMode===`console`?`active`:``}">M460 Strips</button>
              <button type="button" data-action="set-view" data-view="router" class="${t.viewMode===`router`?`active`:``}">Router &amp; Buses</button>
            </div>
            <button type="button" class="m460-power-btn${t.audioRunning?` lit`:``}" data-action="toggle-audio">
              ${t.audioRunning?`AUDIO LIVE`:`START AUDIO`}
            </button>
            <input type="text" class="m460-tap-input" data-action="set-tap-address"
              value="${P(t.tapBaseAddress)}"
              placeholder="Tap URL (optional)"
              aria-label="Optional Audio Tap server address" />
            <span class="m460-tap-pill${r.online?` online`:``}">${P(r.lastSyncText)}</span>
            <button type="button" class="m460-toolbar-key" data-action="export-json" title="Download console state file">EXPORT</button>
          </div>
        </header>

        <main class="m460-workspace">
          <div class="m460-console-bay" aria-label="M460 Input Channels">${i}</div>
          <div class="m460-router-bay">
            ${Q(t,n.canUndo())}
            ${X(t)}
          </div>
        </main>
      </div>`},u=n.subscribe(()=>{let e=n.getState();o||r.applyState(e),a.syncRouting(e),l()}),d=a.subscribe(()=>{l(),a.syncRouting(n.getState())}),f=e=>{let t=e.target?.closest(`[data-action]`);if(!t)return;let i=t.dataset.action??``,a=Number(t.dataset.channel??-1),o=t.dataset.destination;if(i===`set-view`){let e=t.dataset.view??`split`;n.setViewMode(e)}else if(i===`toggle-audio`)n.getState().audioRunning?r.stop().then(()=>{n.update(e=>({...e,audioRunning:!1}),!1)}):r.start(n.getState()).then(()=>{n.update(e=>({...e,audioRunning:!0}),!1)});else if(i===`export-json`){let e=new Blob([JSON.stringify(n.getState(),null,2)],{type:`application/json`}),t=URL.createObjectURL(e),r=document.createElement(`a`);r.href=t,r.download=`m460-router-console.json`,r.click(),URL.revokeObjectURL(t)}else if(i===`toggle-crosspoint`&&a>=0&&o)n.update(e=>{let t=e.channels[a]?.busAssignments[o]??!1;return _(e,a,o,!t)});else if(i===`set-variant`&&a>=0){let e=t.dataset.variant??`M460`;n.update(t=>y(t,a,t=>({...t,variant:e,equaliser:{...t.equaliser,enabled:e!==`M460`}})))}else if(i===`set-input-mode`&&a>=0){let e=t.dataset.mode??`LINE`;n.update(t=>y(t,a,t=>({...t,inputMode:e})))}else if(i===`toggle-phase`&&a>=0)n.update(e=>y(e,a,e=>({...e,phaseInverted:!e.phaseInverted})));else if(i===`toggle-hpf`&&a>=0)n.update(e=>y(e,a,e=>({...e,highPassEnabled:!e.highPassEnabled})));else if(i===`toggle-eq`&&a>=0)n.update(e=>y(e,a,e=>({...e,equaliser:{...e.equaliser,enabled:!e.equaliser.enabled}})));else if(i===`toggle-direct-out`&&a>=0)n.update(e=>y(e,a,e=>({...e,soundReinforcementDirectOut:!e.soundReinforcementDirectOut})));else if(i===`toggle-pan`&&a>=0)n.update(e=>y(e,a,e=>({...e,panEnabled:!e.panEnabled})));else if(i===`toggle-pfl`&&a>=0)n.update(e=>y(e,a,e=>({...e,beforeFaderListen:!e.beforeFaderListen})));else if(i===`toggle-solo`&&a>=0)n.update(e=>y(e,a,e=>({...e,soloActive:!e.soloActive})));else if(i===`toggle-channel-on`&&a>=0)n.update(e=>y(e,a,e=>({...e,channelOn:!e.channelOn})));else if(i===`apply-preset`){let e=t.dataset.preset??`broadcast`;n.update(t=>x(t,e))}else if(i===`save-snapshot`){let e=t.dataset.slot??`A`;n.update(t=>S(t,e),!1)}else if(i===`recall-snapshot`){let e=t.dataset.slot??`A`;n.update(t=>C(t,e))}else if(i===`undo`)n.undo();else if(i===`toggle-afl`&&o)n.update(e=>b(e,o,e=>({...e,afterFaderListen:!e.afterFaderListen})));else if(i===`toggle-dest-mute`&&o)n.update(e=>b(e,o,e=>({...e,muted:!e.muted})));else if(i===`toggle-ifb-interrupt`&&o)n.update(e=>b(e,o,e=>({...e,interruptActive:!e.interruptActive})));else if(i===`set-ifb-dim`&&o){let e=Number(t.dataset.decibels??-18);n.update(t=>b(t,o,t=>({...t,interruptDimDecibels:e})))}else i===`toggle-monitor-dim`?n.update(e=>({...e,monitorDimmed:!e.monitorDimmed}),!1):i===`toggle-tb-foldback`?n.update(e=>({...e,talkbackToFoldback:!e.talkbackToFoldback}),!1):i===`clear-listen`&&n.update(e=>({...e,channels:e.channels.map(e=>({...e,beforeFaderListen:!1,soloActive:!1})),destinations:e.destinations.map(e=>({...e,afterFaderListen:!1}))}))},p=e=>{let t=e.target;if(!t||!t.dataset.action)return;let r=t.dataset.action,i=Number(t.dataset.channel??-1),o=t.dataset.destination;if(r===`set-source`&&i>=0){let e=t.value;n.update(t=>y(t,i,t=>({...t,sourceKind:e})))}else if(r===`set-tap-flow`&&i>=0){let e=t.value;n.update(t=>y(t,i,t=>({...t,tapFlowIdentifier:e})))}else if(r===`set-label`&&i>=0){let e=t.value.trim().toUpperCase()||`CH ${i+1}`;n.update(t=>y(t,i,t=>({...t,label:e})))}else if(r===`set-tap-output`&&o){let e=Number(t.value);n.update(t=>b(t,o,t=>({...t,tapRouterOutput:Number.isFinite(e)?e:0})))}else if(r===`set-tap-address`){let e=t.value.trim();n.update(t=>({...t,tapBaseAddress:e}),!1),a.configure(e)}},m=e=>{let t=e.target;if(!t||t.dataset.action!==`set-fader`)return;let r=Number(t.dataset.channel??-1),i=Number(t.value);r<0||!Number.isFinite(i)||n.update(e=>y(e,r,e=>({...e,faderLevel:i})),!1)},h=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()===`z`){let t=document.activeElement?.tagName??``;if(t===`INPUT`||t===`TEXTAREA`)return;e.preventDefault(),n.undo()}};e.addEventListener(`click`,f),e.addEventListener(`change`,p),e.addEventListener(`input`,m),window.addEventListener(`keydown`,h),B(e,(e,t,r)=>{let i=e.dataset.knob??``,a=Number(e.dataset.channel??-1),o=e.dataset.destination;i===`master-level`&&o?n.update(e=>b(e,o,e=>({...e,level:Z(e.level,t,r)})),!1):i===`monitor-level`?n.update(e=>({...e,monitorLevel:Z(e.monitorLevel,t,r,.75)}),!1):i===`talkback-level`?n.update(e=>({...e,talkbackLevel:Z(e.talkbackLevel,t,r,.8)}),!1):a>=0&&n.update(e=>y(e,a,e=>J(e,i,t,r,o)),!1)});let g=()=>{let t=r.readMeters();for(let n=0;n<t.channelMeters.length;n+=1){let r=t.channelMeters[n];z(e.querySelector(`[data-meter-id="channel-${n}"]`),r);let i=e.querySelector(`[data-row-signal="${n}"]`);i&&i.classList.toggle(`lit`,r.signalPresent)}for(let n of i)z(e.querySelector(`[data-meter-id="destination-${n.identifier}"]`),t.destinationMeters[n.identifier]);z(e.querySelector(`[data-meter-id="monitor-bus"]`),t.monitorMeter),c=window.requestAnimationFrame(g)};return l(),o||(c=window.requestAnimationFrame(g)),{store:n,audioEngine:r,tapBridge:a,dispose:()=>{c!==null&&window.cancelAnimationFrame(c),e.removeEventListener(`click`,f),e.removeEventListener(`change`,p),e.removeEventListener(`input`,m),window.removeEventListener(`keydown`,h),u(),d(),a.dispose(),r.dispose()}}}export{o as BUS_DESTINATIONS,t as CHANNEL_COUNT,k as ConsoleStore,i as DESTINATIONS,n as MAXIMUM_UNDO_STEPS,a as SEND_DESTINATIONS,e as STATE_SCHEMA_VERSION,r as STORAGE_KEY,x as applyRoutingPreset,T as buildTapRouterCommands,c as clampNumber,w as computeInterruptibleDuckGain,E as countActiveCrosspoints,m as createDefaultChannel,h as createDefaultDestinations,g as createInitialState,l as decibelsToLinear,u as faderPositionToDecibels,d as formatDecibels,D as loadPersistedState,se as mountM460Router,O as persistState,C as recallSnapshot,S as saveSnapshot,_ as setCrosspointAssignment,v as updateChannelSend,y as updateChannelStrip,b as updateDestinationMaster};