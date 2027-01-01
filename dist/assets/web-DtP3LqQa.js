const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./m460-circuit-DIZ8pfnx.js","./board-parts-Can5vVtN.js","./routing-board-D6BYXe_a.js","./ask-CCqCo_kw.js","./routing-board-DO8snNhx.css","./rack-routing-BB4sq7SG.js"])))=>i.map(i=>d[i]);
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{C as e,D as t,E as n,O as r,S as i,T as a,_ as o,a as s,b as c,c as l,d as u,f as d,g as f,h as p,i as m,l as h,m as g,n as _,o as v,p as y,r as b,s as x,startRackRouting as S,t as ee,u as C,v as w,w as T,x as E,y as D}from"./rack-routing-BB4sq7SG.js";import{q as O,v as k}from"./ask-CCqCo_kw.js";import{t as A}from"./tap-or-hold-DV9KeJYJ.js";import{i as j}from"./board-parts-Can5vVtN.js";var M={linear:0,decibels:-96,signalPresent:!1,peakWarning:!1},N=.025;function te(e){let t=e.sampleRate*2,n=e.createBuffer(1,t,e.sampleRate),r=n.getChannelData(0),i=0,a=0,o=0,s=0,c=0,l=0,u=0;for(let e=0;e<t;e+=1){let t=Math.random()*2-1;i=.99886*i+t*.0555179,a=.99332*a+t*.0750759,o=.969*o+t*.153852,s=.8665*s+t*.3104856,c=.55*c+t*.5329522,l=-.7616*l-t*.016898;let n=i+a+o+s+c+l+u+t*.5362;u=t*.115926,r[e]=n*.055}return n}function P(e,t){e.getFloatTimeDomainData(t);let n=0,r=0;for(let e=0;e<t.length;e+=1){let i=Math.abs(t[e]);i>r&&(r=i),n+=i*i}let i=Math.sqrt(n/t.length),a=Math.max(i*1.414,r*.65),o=a>3e-5?20*Math.log10(a):-96;return{linear:Math.min(1,a),decibels:o,signalPresent:o>-52,peakWarning:o>-3}}var F=class{audioContext=null;pinkNoiseBuffer=null;channels=[];destinations=null;talkbackOscillator=null;talkbackModulator=null;talkbackBus=null;monitorGain=null;monitorAnalyser=null;scratchBuffer=new Float32Array(new ArrayBuffer(1024));running=!1;isRunning(){return this.running}async start(e){this.audioContext||this.buildGraph(),this.audioContext&&this.audioContext.state===`suspended`&&await this.audioContext.resume(),this.running=!0,this.applyState(e)}async stop(){this.running=!1,this.audioContext&&this.audioContext.state===`running`&&await this.audioContext.suspend()}dispose(){this.running=!1;for(let e of this.channels)this.teardownChannelSource(e);if(this.talkbackOscillator)try{this.talkbackOscillator.stop()}catch{}if(this.talkbackModulator)try{this.talkbackModulator.stop()}catch{}this.audioContext&&=(this.audioContext.close(),null),this.channels=[],this.destinations=null}applyState(e){if(!this.audioContext||!this.destinations)return;let t=this.audioContext.currentTime,n=e.channels.some(e=>e.soloActive),r=e.channels.some(e=>e.beforeFaderListen),i=e.destinations.some(e=>e.afterFaderListen)||e.channels.some(e=>e.afterFaderListen);for(let r=0;r<e.channels.length;r+=1){let i=e.channels[r],a=this.channels[r];if(!a)continue;a.sourceKind!==i.sourceKind&&this.configureChannelSource(a,i.sourceKind);let o=(i.inputMode===`OFF`?0:i.inputMode===`PAD`?w(-20):i.inputMode===`MIC`?w(6):1)*w(i.gainDecibels);a.inputGain.gain.setTargetAtTime(o,t,N),a.phaseGain.gain.setTargetAtTime(i.phaseInverted?-1:1,t,N);let c=i.highPassEnabled?Math.max(20,i.highPassHertz):10;a.highPassFilter.frequency.setTargetAtTime(c,t,N);let l=i.variant!==`M460`&&i.equaliser.enabled;a.equaliserLow.gain.setTargetAtTime(l?i.equaliser.lowDecibels:0,t,N),a.equaliserLowMid.gain.setTargetAtTime(l&&i.variant===`M460M`?i.equaliser.lowMidDecibels:0,t,N),a.equaliserHighMid.gain.setTargetAtTime(l?i.equaliser.highMidDecibels:0,t,N),a.equaliserHigh.gain.setTargetAtTime(l?i.equaliser.highDecibels:0,t,N);let u=!n||i.soloActive,d=i.channelOn&&u?w(D(i.faderLevel)):0;a.channelFader.gain.setTargetAtTime(d,t,N),a.panner.pan.setTargetAtTime(i.panEnabled?i.panPosition:0,t,N),a.beforeFaderListenSend.gain.setTargetAtTime(+!!i.beforeFaderListen,t,N),a.channelListenSend.gain.setTargetAtTime(+!!i.afterFaderListen,t,N);for(let e of s){let n=e.identifier,r=!!i.busAssignments[n],o=i.sendControls[n];if(e.group===`bus`)a.beforeSends[n].gain.setTargetAtTime(0,t,N),a.postSends[n].gain.setTargetAtTime(+!!r,t,N);else{let e=r?w(D(o.level)):0,s=o.beforeFader;a.beforeSends[n].gain.setTargetAtTime(s&&i.inputMode!==`OFF`?e:0,t,N),a.postSends[n].gain.setTargetAtTime(s?0:e,t,N)}}}this.talkbackBus&&this.talkbackBus.gain.setTargetAtTime(e.talkbackLevel*.25,t,N);let a=r||i;for(let n of e.destinations){let r=this.destinations[n.identifier];if(!r)continue;let i=y(n);r.duckStage.gain.setTargetAtTime(i,t,N);let o=n.group===`interruptible`&&n.interruptActive||n.group===`foldback`&&e.talkbackToFoldback;r.talkbackInject.gain.setTargetAtTime(+!!o,t,N);let s=n.muted?0:w(D(n.level));r.masterGain.gain.setTargetAtTime(s,t,N),r.afterFaderListenSend.gain.setTargetAtTime(+!!n.afterFaderListen,t,N),r.programMonitorSend.gain.setTargetAtTime(+(n.identifier===`program`&&!a),t,N)}if(this.monitorGain){let n=e.monitorDimmed?w(-18):1,r=w(D(e.monitorLevel))*n*.35;this.monitorGain.gain.setTargetAtTime(r,t,N)}}readMeters(){let e={};for(let t of s)e[t.identifier]=M;if(!this.running||!this.audioContext||!this.destinations||!this.monitorAnalyser)return{channelMeters:Array.from({length:8},()=>M),destinationMeters:e,monitorMeter:M};let t=this.channels.map(e=>P(e.channelAnalyser,this.scratchBuffer)),n={};for(let e of s)n[e.identifier]=P(this.destinations[e.identifier].analyser,this.scratchBuffer);return{channelMeters:t,destinationMeters:n,monitorMeter:P(this.monitorAnalyser,this.scratchBuffer)}}buildGraph(){let e=new(window.AudioContext||window.webkitAudioContext);this.audioContext=e,this.pinkNoiseBuffer=te(e);let t=e.createGain();t.gain.value=.25;let n=e.createAnalyser();n.fftSize=256,t.connect(n),n.connect(e.destination),this.monitorGain=t,this.monitorAnalyser=n;let r=e.createGain();r.connect(t);let i=e.createGain();i.connect(t);let a=e.createOscillator();a.type=`triangle`,a.frequency.value=520;let o=e.createOscillator();o.type=`sine`,o.frequency.value=4.5;let c=e.createGain();c.gain.value=85,o.connect(c),c.connect(a.frequency);let l=e.createGain();l.gain.value=.2,a.connect(l),a.start(),o.start(),this.talkbackOscillator=a,this.talkbackModulator=o,this.talkbackBus=l;let u={};for(let n of s){let r=e.createGain(),a=e.createGain(),o=e.createGain();o.gain.value=0;let s=e.createGain(),c=e.createAnalyser();c.fftSize=256;let d=e.createGain();d.gain.value=0;let f=e.createGain();f.gain.value=+(n.identifier===`program`),r.connect(a),a.connect(s),l.connect(o),o.connect(s),s.connect(c),s.connect(d),d.connect(i),s.connect(f),f.connect(t),u[n.identifier]={sumInput:r,duckStage:a,talkbackInject:o,masterGain:s,analyser:c,afterFaderListenSend:d,programMonitorSend:f}}this.destinations=u,this.channels=[];for(let t=0;t<8;t+=1){let t=e.createGain(),n=e.createGain(),a=e.createBiquadFilter();a.type=`highpass`,a.frequency.value=80,a.Q.value=.707;let o=e.createBiquadFilter();o.type=`lowshelf`,o.frequency.value=100;let c=e.createBiquadFilter();c.type=`peaking`,c.frequency.value=600,c.Q.value=1.2;let l=e.createBiquadFilter();l.type=`peaking`,l.frequency.value=2800,l.Q.value=1.1;let d=e.createBiquadFilter();d.type=`highshelf`,d.frequency.value=9500;let f=e.createGain(),p=e.createGain(),m=e.createStereoPanner(),h=e.createGain(),g=e.createAnalyser();g.fftSize=256;let _=e.createGain();_.gain.value=0;let v=e.createGain();v.gain.value=0,t.connect(n),n.connect(a),a.connect(o),o.connect(c),c.connect(l),l.connect(d),d.connect(f),f.connect(p),f.connect(_),_.connect(r),p.connect(m),m.connect(h),h.connect(g),h.connect(v),v.connect(i);let y={},b={};for(let t of s){let n=e.createGain();n.gain.value=0;let r=e.createGain();r.gain.value=0,f.connect(n),n.connect(u[t.identifier].sumInput),h.connect(r),r.connect(u[t.identifier].sumInput),y[t.identifier]=n,b[t.identifier]=r}this.channels.push({sourceKind:`silent`,sourceNode:null,oscillator:null,pulseOscillator:null,pulseDepth:null,microphoneStream:null,inputGain:t,phaseGain:n,highPassFilter:a,equaliserLow:o,equaliserLowMid:c,equaliserHighMid:l,equaliserHigh:d,beforeFaderTap:f,channelFader:p,panner:m,postFaderTap:h,channelAnalyser:g,beforeFaderListenSend:_,channelListenSend:v,beforeSends:y,postSends:b})}}teardownChannelSource(e){if(e.sourceNode){try{e.sourceNode.disconnect()}catch{}e.sourceNode=null}if(e.oscillator){try{e.oscillator.stop()}catch{}e.oscillator=null}if(e.pulseOscillator){try{e.pulseOscillator.stop()}catch{}e.pulseOscillator=null}if(e.pulseDepth){try{e.pulseDepth.disconnect()}catch{}e.pulseDepth=null}if(e.microphoneStream){for(let t of e.microphoneStream.getTracks())t.stop();e.microphoneStream=null}}configureChannelSource(e,t){if(this.teardownChannelSource(e),e.sourceKind=t,this.audioContext&&t!==`silent`&&t!==`tap-flow`){if(t===`tone-1000`||t===`tone-400`){let n=this.audioContext.createOscillator(),r=this.audioContext.createGain();n.type=`sine`,n.frequency.value=t===`tone-1000`?1e3:400,r.gain.value=.22,n.connect(r),r.connect(e.inputGain),n.start(),e.oscillator=n,e.sourceNode=r}else if(t===`pink-noise`&&this.pinkNoiseBuffer){let t=this.audioContext.createBufferSource();t.buffer=this.pinkNoiseBuffer,t.loop=!0,t.connect(e.inputGain),t.start(),e.sourceNode=t}else if(t===`voice-pulse`){let t=this.audioContext.createOscillator();t.type=`sawtooth`,t.frequency.value=260;let n=this.audioContext.createBiquadFilter();n.type=`bandpass`,n.frequency.value=950,n.Q.value=1.4;let r=this.audioContext.createGain();r.gain.value=.16;let i=this.audioContext.createOscillator();i.type=`sine`,i.frequency.value=3.2;let a=this.audioContext.createGain();a.gain.value=.14,i.connect(a),a.connect(r.gain),t.connect(n),n.connect(r),r.connect(e.inputGain),t.start(),i.start(),e.oscillator=t,e.pulseOscillator=i,e.pulseDepth=a,e.sourceNode=r}else t===`microphone`&&navigator.mediaDevices?.getUserMedia&&navigator.mediaDevices.getUserMedia({audio:!0}).then(t=>{if(!this.audioContext||e.sourceKind!==`microphone`){for(let e of t.getTracks())e.stop();return}let n=this.audioContext.createMediaStreamSource(t);n.connect(e.inputGain),e.microphoneStream=t,e.sourceNode=n}).catch(()=>{})}}};function I(e){return-135+Math.min(1,Math.max(0,e))*270}function L(e){return e<=-54?-44:-44+(Math.min(3,Math.max(-42,e))+42)/45*88}function R(e){let t=(e.angle??I(e.normalised)).toFixed(1);return`
    <div class="${e.small?`m460-knob m460-knob-small`:`m460-knob`}" ${e.dataAttributes} role="slider" tabindex="0"
      aria-label="${O(e.label)}" aria-valuetext="${O(e.valueText)}"
      title="${O(e.label)}: ${O(e.valueText)} (drag up/down or scroll)">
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
      <div class="m460-knob-label">${O(e.label)}</div>
      <div class="m460-knob-readout">${O(e.valueText)}</div>
    </div>`}function z(e,t,n=!1){return`
    <div class="m460-vu${n?` m460-vu-compact`:``}" data-meter-id="${O(e)}">
      <svg viewBox="0 0 110 64" class="m460-vu-svg" aria-label="${O(t)}">
        <rect x="1.5" y="1.5" width="107" height="61" rx="3" class="m460-vu-bezel" />
        <rect x="5" y="5" width="100" height="54" rx="2" class="m460-vu-face" />
        <path d="M 16 44 A 46 46 0 0 1 73 18" class="m460-vu-scale" fill="none" />
        <path d="M 73 18 A 46 46 0 0 1 94 44" class="m460-vu-scale-red" fill="none" />
        <text x="16" y="34" class="m460-vu-tick">-20</text>
        <text x="34" y="23" class="m460-vu-tick">-10</text>
        <text x="53" y="18" class="m460-vu-tick">-3</text>
        <text x="72" y="18" class="m460-vu-tick-red">0</text>
        <text x="87" y="29" class="m460-vu-tick-red">+3</text>
        <text x="55" y="42" text-anchor="middle" class="m460-vu-caption">${O(t)}</text>
        <g class="m460-vu-needle-group" style="transform: rotate(-44deg)">
          <line x1="55" y1="58" x2="55" y2="12" class="m460-vu-needle" />
        </g>
        <circle cx="55" cy="58" r="5" class="m460-vu-pivot" />
      </svg>
      <span class="m460-vu-peak-lamp" aria-hidden="true"></span>
    </div>`}function B(e,t){if(!e)return;let n=e.querySelector(`.m460-vu-needle-group`);if(n){let e=L(t.decibels);n.style.transform=`rotate(${e.toFixed(1)}deg)`}let r=e.querySelector(`.m460-vu-peak-lamp`);r&&r.classList.toggle(`lit`,t.peakWarning)}function V(e,t){let n=null,r=0,i=0;e.addEventListener(`pointerdown`,e=>{let a=e.target?.closest(`.m460-knob`);a&&(e.detail===2?t(a,0,!0):(n=a,r=e.clientY,i=e.clientX,a.setPointerCapture(e.pointerId),e.preventDefault()))}),e.addEventListener(`pointermove`,e=>{if(!n)return;let a=r-e.clientY+(e.clientX-i);if(r=e.clientY,i=e.clientX,a===0)return;let o=e.shiftKey?.002:.0065;t(n,a*o,!1)});let a=()=>{n=null};e.addEventListener(`pointerup`,a),e.addEventListener(`pointercancel`,a),e.addEventListener(`wheel`,e=>{let n=e.target?.closest(`.m460-knob`);if(!n)return;e.preventDefault();let r=e.shiftKey?.015:.04;t(n,(e.deltaY<0?1:-1)*r,!1)},{passive:!1}),e.addEventListener(`keydown`,e=>{let n=e.target?.closest(`.m460-knob`);n&&(e.key===`ArrowUp`||e.key===`ArrowRight`?(e.preventDefault(),t(n,.04,!1)):e.key===`ArrowDown`||e.key===`ArrowLeft`?(e.preventDefault(),t(n,-.04,!1)):(e.key===`Home`||e.key===`0`)&&(e.preventDefault(),t(n,0,!0)))})}var H=[`M460`,`M460A`,`M460M`],U=[`OFF`,`MIC`,`PAD`,`LINE`],W=[{value:`silent`,label:`SILENT`},{value:`voice-pulse`,label:`VOICE PULSE`},{value:`tone-1000`,label:`1 KHZ TONE`},{value:`tone-400`,label:`400 HZ TONE`},{value:`pink-noise`,label:`PINK NOISE`},{value:`microphone`,label:`MIC INPUT`},{value:`tap-flow`,label:`TAP MXL FLOW`}];function G(e,t){let n=_.map(n=>{let r=e.busAssignments[n.identifier];return`
      <button type="button"
        class="m460-rect-key m460-rect-white${r?` lit`:``}"
        data-action="toggle-crosspoint"
        data-channel="${t}"
        data-destination="${n.identifier}"
        aria-pressed="${r?`true`:`false`}"
        title="Route CH ${e.channelNumber} (${O(e.label)}) to ${O(n.fullName)}">
        <span>${O(n.shortLabel)}</span>
      </button>`}).join(``),r=x.map(n=>{let r=e.busAssignments[n.identifier];return`
      <button type="button"
        class="m460-rect-key m460-rect-yellow${r?` lit`:``}"
        data-action="toggle-crosspoint"
        data-channel="${t}"
        data-destination="${n.identifier}"
        aria-pressed="${r?`true`:`false`}"
        title="Route CH ${e.channelNumber} (${O(e.label)}) to ${O(n.fullName)}">
        <span>${O(n.shortLabel)}</span>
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
    </div>`}function K(e,t){if(e.variant===`M460`)return`
      <div class="m460-strip-block m460-eq-slot m460-eq-blank">
        <div class="m460-block-title">PREAMP ONLY</div>
        <div class="m460-block-note">4-110 TRANSFORMER STAGE</div>
      </div>`;let n=e.equaliser,r=n.enabled?``:` m460-dimmed`,i=R({label:`LF`,valueText:c(n.lowDecibels),normalised:(n.lowDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-low" data-channel="${t}"`}),a=e.variant===`M460M`?R({label:`LMF`,valueText:c(n.lowMidDecibels),normalised:(n.lowMidDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-low-mid" data-channel="${t}"`}):``,o=R({label:e.variant===`M460M`?`HMF`:`MF`,valueText:c(n.highMidDecibels),normalised:(n.highMidDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-high-mid" data-channel="${t}"`}),s=R({label:`HF`,valueText:c(n.highDecibels),normalised:(n.highDecibels+12)/24,capTone:`white`,small:!0,dataAttributes:`data-knob="eq-high" data-channel="${t}"`}),l=e.variant===`M460M`?`<button type="button" class="m460-round-key${e.soundReinforcementDirectOut?` lit-amber`:``}"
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
          ${l}
        </div>
      </div>
      <div class="m460-knob-grid${r}">
        ${i}${a}${o}${s}
      </div>
    </div>`}function q(e,t){return`
    <div class="m460-strip-block">
      <div class="m460-block-title">SEND LEVELS</div>
      <div class="m460-send-grid">${x.map(n=>{let r=e.sendControls[n.identifier],i=D(r.level),a=n.group===`interruptible`?`amber`:n.group===`foldback`?`blue`:`grey`,o=r.level<=0?`off`:r.beforeFader?`pre`:`post`,s=o===`off`?0:(r.beforeFader?-1:1)*r.level;return`
      <div class="m460-send-row${r.assigned?` active`:` m460-dimmed`}" data-tap="${o}">
        <div class="m460-send-knob">
          <svg class="m460-send-scale" viewBox="-24 -24 48 48" aria-hidden="true"><path class="m460-send-pre" d="M-8 20.5A22 22 0 0 1 -14.7 -16.4"/><path class="m460-send-post" d="M8 20.5A22 22 0 0 0 14.7 -16.4"/></svg>
          ${R({label:n.shortLabel,valueText:!r.assigned||o===`off`?`OFF`:`${o.toUpperCase()} ${c(i)}`,normalised:r.level,angle:180-s*150,capTone:a,small:!0,dataAttributes:`data-knob="send-level" data-channel="${t}" data-destination="${n.identifier}"`})}
          <button type="button" class="m460-send-push"
            data-action="toggle-crosspoint" data-channel="${t}" data-destination="${n.identifier}"
            aria-pressed="${r.assigned?`true`:`false`}"
            title="Push: ${O(n.fullName)} off or on. Turn left PRE, right POST; double-click: the other tap"></button>
        </div>
      </div>`}).join(``)}</div>
    </div>`}var J=`Not acting: this M460 makes routes only. PFL, AFL and SOLO that act on sound are on the FADERS`;function ne(e,t,n){let r=(e,r,i,a,o)=>`<button type="button" class="m460-cue-key${n&&i?` lit-${a}`:``}" data-action="${e}" data-channel="${t}"
      aria-pressed="${n&&i}" title="${n?o:J}"${n?``:` disabled`}>${r}</button>`;return`<div class="m460-transport-keys">
          ${r(`toggle-pfl`,`PFL`,e.beforeFaderListen,`amber`,`Pre-Fader Listen to monitor bus`)}
          ${r(`toggle-channel-afl`,`AFL`,e.afterFaderListen,`amber`,`After-Fader Listen to monitor bus`)}
          ${r(`toggle-solo`,`SOLO`,e.soloActive,`blue`,`Solo in place`)}
        </div>${n?``:`<small class="m460-not-acting" title="${J}">PFL · AFL · SOLO: NOT ACTING</small>`}`}function Y(e,t,n,r){let i=H.map(n=>`
      <button type="button" class="m460-variant-key${e.variant===n?` active`:``}"
        data-action="set-variant" data-channel="${t}" data-variant="${n}"
        aria-pressed="${e.variant===n?`true`:`false`}">${n}</button>`).join(``),a=U.map(n=>`
      <button type="button" class="m460-mode-key${e.inputMode===n?` active`:``}"
        data-action="set-input-mode" data-channel="${t}" data-mode="${n}"
        aria-pressed="${e.inputMode===n?`true`:`false`}">${n}</button>`).join(``),o=W.map(t=>`<option value="${t.value}"${e.sourceKind===t.value?` selected`:``}>${t.label}</option>`).join(``),s=e.sourceKind===`tap-flow`?`<select class="m460-dot-select" data-action="set-tap-flow" data-channel="${t}" aria-label="Audio Tap flow for channel ${e.channelNumber}">
          <option value="">PICK TAP FLOW</option>
          ${n.map(t=>`<option value="${O(t.flowIdentifier)}"${e.tapFlowIdentifier===t.flowIdentifier?` selected`:``}>${O(t.label)}</option>`).join(``)}
        </select>`:``,l=R({label:`SENS`,valueText:c(e.gainDecibels),normalised:(e.gainDecibels+20)/50,capTone:`red`,dataAttributes:`data-knob="gain" data-channel="${t}"`}),u=R({label:`HPF`,valueText:e.highPassEnabled?`${Math.round(e.highPassHertz)} Hz`:`OFF`,normalised:(e.highPassHertz-40)/210,capTone:`grey`,small:!0,dataAttributes:`data-knob="hpf" data-channel="${t}"`}),f=Math.abs(e.panPosition)<.04?`CENTER`:e.panPosition<0?`L ${Math.round(Math.abs(e.panPosition)*100)}`:`R ${Math.round(e.panPosition*100)}`,p=R({label:`PAN`,valueText:e.panEnabled?f:`BYP`,normalised:(e.panPosition+1)/2,capTone:`white`,small:!0,dataAttributes:`data-knob="pan" data-channel="${t}"`}),m=D(e.faderLevel),h=d(e.faderLevel,0,1)*100;return`
    <section class="m460-strip" data-channel-strip="${t}" data-variant="${e.variant}">
      ${G(e,t)}
      <div class="m460-aluminium-rail" aria-hidden="true"></div>
      <div class="m460-input-module">
        <div class="m460-module-head">
          <span>WBS</span>
          <i class="m460-screw" aria-hidden="true"></i>
          <span class="m460-model-tag">${e.variant}</span>
        </div>

        <div class="m460-variant-bar" role="group" aria-label="Module variant">${i}</div>

        <div class="m460-strip-block">
          <div class="m460-block-title">SOURCE &amp; PREAMP</div>
          <select class="m460-dot-select" data-action="set-source" data-channel="${t}" aria-label="Audio source for channel ${e.channelNumber}">
            ${o}
          </select>
          ${s}
          <div class="m460-mode-bar" role="group" aria-label="Input selector">${a}</div>
          <div class="m460-preamp-row">
            ${l}
            <div class="m460-preamp-side">
              ${u}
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

        ${K(e,t)}
        ${q(e,t)}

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
          ${z(`channel-${t}`,`CH ${e.channelNumber}`,!0)}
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
            <div class="m460-fader-readout">${O(c(m))}</div>
          </div>
        </div>

        ${ne(e,t,r)}

        <button type="button" class="m460-chon-key${e.channelOn?` lit`:``}"
          data-action="toggle-channel-on" data-channel="${t}"
          aria-pressed="${e.channelOn?`true`:`false`}">
          ${e.channelOn?`CH ON`:`OFF`}
        </button>

        <input type="text" class="m460-scribble-tape" maxlength="10"
          value="${O(e.label)}"
          data-action="set-label" data-channel="${t}"
          aria-label="Channel ${e.channelNumber} scribble strip name" />

        <div class="m460-module-foot">
          <span>${e.variant}</span>
          <i class="m460-screw" aria-hidden="true"></i>
        </div>
      </div>
    </section>`}function re(e,t,n,r,i){if(t===`gain`){let t=r?0:d(e.gainDecibels+n*50,-20,30);return{...e,gainDecibels:Math.round(t*2)/2}}if(t===`hpf`){let t=r?80:d(e.highPassHertz+n*210,40,250);return{...e,highPassEnabled:!0,highPassHertz:Math.round(t)}}if(t===`pan`){let t=r?0:d(e.panPosition+n*2,-1,1);return{...e,panPosition:Math.round(t*100)/100}}if(t.startsWith(`eq-`)){let i=e=>r?0:Math.round(d(e+n*24,-12,12)*2)/2,a={...e.equaliser,enabled:!0};return t===`eq-low`&&(a.lowDecibels=i(a.lowDecibels)),t===`eq-low-mid`&&(a.lowMidDecibels=i(a.lowMidDecibels)),t===`eq-high-mid`&&(a.highMidDecibels=i(a.highMidDecibels)),t===`eq-high`&&(a.highDecibels=i(a.highDecibels)),{...e,equaliser:a}}if(t===`send-level`&&i){let t=e.sendControls[i],a=(t.beforeFader?-1:1)*t.level,o=a===0?n:d(a+n,-1,1),s=Math.abs(o)<.01?0:o,c=r?t.level:Math.abs(s),l=r?!t.beforeFader:s===0?t.beforeFader:s<0;return{...e,busAssignments:{...e.busAssignments,[i]:!0},sendControls:{...e.sendControls,[i]:{...t,assigned:!0,level:Math.round(c*1e3)/1e3,beforeFader:l}}}}return e}var ie=[{group:`bus`,heading:`PROGRAM & SUBGROUP BUSES`},{group:`auxiliary`,heading:`AUXILIARY SENDS (AUX 1-4)`},{group:`foldback`,heading:`STUDIO FOLDBACK (FB 1-2)`},{group:`interruptible`,heading:`INTERRUPTIBLE FOLDBACK (IFB 1-2)`}],ae=[{decibels:-12,label:`-12`},{decibels:-18,label:`-18`},{decibels:-24,label:`-24`},{decibels:-96,label:`CUT`}];function oe(e,t,n){let r=D(e.level),i=e.identifier===`program`?`red`:e.group===`interruptible`?`amber`:e.group===`foldback`?`blue`:`white`,a=R({label:`LEVEL`,valueText:e.muted?`MUTED`:c(r),normalised:e.level,capTone:i,small:!0,dataAttributes:`data-knob="master-level" data-destination="${e.identifier}"`}),o=Array.from({length:13},(t,n)=>{let r=n===0?`LOCAL`:`RTR ${n}`;return`<option value="${n}"${e.tapRouterOutput===n?` selected`:``}>${r}</option>`}).join(``),s=e.group===`interruptible`?`
        <div class="m460-ifb-box">
          <button type="button" class="m460-talk-key${e.interruptActive?` lit`:``}"
            data-action="toggle-ifb-interrupt" data-destination="${e.identifier}"
            aria-pressed="${e.interruptActive?`true`:`false`}"
            title="Interrupt ${O(e.shortLabel)}: duck programme feed and inject producer talkback">
            ${e.interruptActive?`TALKING`:`INTERRUPT`}
          </button>
          <div class="m460-dim-bar" role="group" aria-label="IFB dim depth">
            ${ae.map(t=>`
                <button type="button" class="m460-mini-pill${e.interruptDimDecibels===t.decibels?` lit`:``}"
                  data-action="set-ifb-dim" data-destination="${e.identifier}" data-decibels="${t.decibels}">${t.label}</button>`).join(``)}
          </div>
        </div>`:``;return`
    <div class="m460-dest-card m460-group-${e.group}${e.muted?` is-muted`:``}${e.interruptActive?` is-interrupt`:``}">
      <div class="m460-dest-head">
        <span class="m460-dest-name">${O(e.shortLabel)}</span>
        <span class="m460-dest-count">${t} IN</span>
      </div>
      ${z(`destination-${e.identifier}`,e.shortLabel,!0)}
      <div class="m460-dest-controls">
        ${a}
        <div class="m460-dest-buttons">
          <button type="button" class="m460-cue-key${n&&e.afterFaderListen?` lit-amber`:``}"
            data-action="toggle-afl" data-destination="${e.identifier}"
            aria-pressed="${n&&e.afterFaderListen?`true`:`false`}"
            title="${n?`After-Fader Listen on monitor bus`:`Not acting: this M460 makes routes only`}"${n?``:` disabled`}>AFL</button>
          <button type="button" class="m460-cue-key${e.muted?` lit-red`:``}"
            data-action="toggle-dest-mute" data-destination="${e.identifier}"
            aria-pressed="${e.muted?`true`:`false`}"
            title="Mute destination output">MUTE</button>
          <select class="m460-rtr-select" data-action="set-tap-output" data-destination="${e.identifier}"
            aria-label="Audio Tap router output for ${O(e.shortLabel)}">
            ${o}
          </select>
        </div>
      </div>
      ${s}
    </div>`}var se=`<button type="button" class="m460-toolbar-key" data-action="clear-listen">CLEAR PFL/AFL</button>`;function ce(e){if(e===null)return`<button type="button" class="m460-toolbar-key" data-action="clear-listen" disabled title="SOLO CLEAR: the console gave this rack no listen keys">SOLO CLEAR</button>`;let t=e?`SOLO CLEAR: ${e}`:`SOLO CLEAR: no SOLO, PFL or AFL is on`;return`<button type="button" class="m460-toolbar-key${e?` lit-amber`:``}" data-action="clear-listen" aria-label="${O(t)}" title="${O(t)}">SOLO CLEAR</button>`}function X(e,t,n=se){let r=ie.map(n=>{let r=e.destinations.filter(e=>e.group===n.group).map(n=>{let r=e.channels.filter(e=>e.busAssignments[n.identifier]).length;return oe(n,r,t)}).join(``);return`
      <div class="m460-dest-group">
        <div class="m460-group-heading">${n.heading}</div>
        <div class="m460-dest-grid">${r}</div>
      </div>`}).join(``),i=R({label:`MON LVL`,valueText:e.monitorDimmed?`DIM -18`:c(D(e.monitorLevel)),normalised:e.monitorLevel,capTone:`white`,small:!0,dataAttributes:`data-knob="monitor-level"`}),a=R({label:`TB LVL`,valueText:`${Math.round(e.talkbackLevel*100)}%`,normalised:e.talkbackLevel,capTone:`amber`,small:!0,dataAttributes:`data-knob="talkback-level"`}),o=(()=>{if(!t)return`PFL · AFL: NOT ACTING HERE`;let n=e.channels.find(e=>e.beforeFaderListen);if(n)return`PFL: CH ${n.channelNumber} (${n.label})`;let r=e.channels.find(e=>e.afterFaderListen);if(r)return`AFL: CH ${r.channelNumber} (${r.label})`;let i=e.destinations.find(e=>e.afterFaderListen);return i?`AFL: ${i.shortLabel}`:`MONITOR: PGM STEREO`})();return`
    <section class="m460-panel m460-master-module" aria-label="M460-BUS Master Outputs and IFB Control">
      <div class="m460-module-head">
        <span>WBS</span>
        <i class="m460-screw" aria-hidden="true"></i>
        <span>M460-BUS MASTER / AUX / FB / IFB</span>
      </div>

      <div class="m460-control-room-bar">
        <div class="m460-cr-meter-box">
          ${z(`monitor-bus`,`CONTROL ROOM`,!1)}
          <div class="m460-cr-status">${O(o)}</div>
        </div>
        <div class="m460-cr-knobs">
          ${i}
          ${a}
        </div>
        <div class="m460-cr-keys">
          <button type="button" class="m460-toolbar-key${e.monitorDimmed?` lit-amber`:``}"
            data-action="toggle-monitor-dim" aria-pressed="${e.monitorDimmed?`true`:`false`}">DIM -18</button>
          <button type="button" class="m460-toolbar-key${e.talkbackToFoldback?` lit-red`:``}"
            data-action="toggle-tb-foldback" aria-pressed="${e.talkbackToFoldback?`true`:`false`}">TB &rarr; FB 1/2</button>
          ${n}
        </div>
      </div>

      <div class="m460-dest-sections">${r}</div>

      <div class="m460-module-foot">
        <span>MASTER BUSES, SENDS &amp; INTERRUPTIBLE FOLDBACK</span>
        <i class="m460-screw" aria-hidden="true"></i>
      </div>
    </section>`}function Z(e,t,n,r=.78){return n?r:Math.round(d(e+t,0,1)*1e3)/1e3}var le=[{preset:`broadcast`,label:`BROADCAST`},{preset:`mix-minus`,label:`MIX-MINUS`},{preset:`one-to-one`,label:`1:1 DIRECT`},{preset:`all-program`,label:`ALL PGM`},{preset:`clear`,label:`CLEAR`}],ue=[`A`,`B`,`C`,`D`];function Q(e,t){let n=g(e),r=s.map(t=>{let n=e.destinations.find(e=>e.identifier===t.identifier),r=n?.muted?` is-muted`:``,i=n?.interruptActive?` is-interrupt`:``;return`
      <th scope="col" class="m460-mx-colhead ${t.accentClass}${r}${i}">
        <div class="m460-mx-col-short">${O(t.shortLabel)}</div>
        <div class="m460-mx-col-group">${O(t.group.toUpperCase())}</div>
      </th>`}).join(``),i=e.channels.map((e,t)=>{let n=s.map(n=>{let r=e.busAssignments[n.identifier],i=e.sendControls[n.identifier],a=n.group===`bus`?`m460-xpt-white`:`m460-xpt-yellow`,o=n.group===`bus`?``:i.beforeFader?`P`:`F`;return`
          <td class="m460-mx-cell">
            <button type="button"
              class="m460-xpt-key ${a}${r?` lit`:``}"
              data-action="toggle-crosspoint"
              data-channel="${t}"
              data-destination="${n.identifier}"
              aria-pressed="${r?`true`:`false`}"
              title="CH ${e.channelNumber} (${O(e.label)}) -> ${O(n.fullName)}">
              <span class="m460-xpt-led" aria-hidden="true"></span>
              <span class="m460-xpt-tag">${r?o||`ON`:``}</span>
            </button>
          </td>`}).join(``);return`
        <tr class="m460-mx-row${e.channelOn?` is-live`:``}">
          <th scope="row" class="m460-mx-rowhead">
            <span class="m460-mx-signal-led" data-row-signal="${t}" aria-hidden="true"></span>
            <span class="m460-mx-chnum">CH ${e.channelNumber}</span>
            <span class="m460-mx-chname">${O(e.label)}</span>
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
          ${le.map(e=>`
      <button type="button" class="m460-toolbar-key"
        data-action="apply-preset" data-preset="${e.preset}">${e.label}</button>`).join(``)}
        </div>
        <div class="m460-toolbar-group">
          <span class="m460-toolbar-label">SNAPSHOTS</span>
          ${ue.map(t=>{let n=!!e.snapshots[t];return`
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
          <tbody>${i}</tbody>
        </table>
      </div>

      <div class="m460-module-foot">
        <span>8 &times; 13 BUS / AUX / FB / IFB MATRIX</span>
        <i class="m460-screw" aria-hidden="true"></i>
      </div>
    </section>`}var de={M460:`M460 INPUT`,M460A:`M460A INPUT`,M460M:`M460M INPUT/EQ`},$=(e,t,n,r,i=``)=>`<section class="wbs-mod m460-rack-mod ${i}" data-rack-units="${t}" style="--rack-units:${t}" aria-label="${O(`${e} ${n}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${O(e)}</span></div>
    ${r}
    <div class="wbs-mod-does">${O(n)}</div>
  </section>`;function fe(e,t,n,r){j({root:e,of:e=>{let i=e.querySelector(`[data-channel-strip]`);if(!i)return null;let a=Number(i.dataset.channelStrip),o=t.getState().channels[a],s=()=>{let e=t.getState().channels[a];return e.sourceKind===`tap-flow`?n.getSnapshot().flows.find(t=>t.flowIdentifier===e.tapFlowIdentifier)?.label??(e.tapFlowIdentifier||`NO SOURCE`):e.sourceKind.toUpperCase()};return{model:o.variant,copy:a+1,open:async()=>(await k(async()=>{let{routingBoardExtra:e}=await import(`./m460-circuit-DIZ8pfnx.js`);return{routingBoardExtra:e}},__vite__mapDeps([0,1,2,3,4,5]),import.meta.url)).routingBoardExtra(t,a,r,s)}}})}function pe(n,i={}){let o=i.rack,{store:c,tapBridge:l}=o?S(o.tapBase):{store:new m,tapBridge:new ee},u=new F,d=o?``:c.getState().tapBaseAddress;d&&l.configure(d);let f=null,p=()=>{let e=c.getState(),t=l.getSnapshot(),r=e.channels.map((e,n)=>Y(e,n,t.flows,!o)).join(``);n.innerHTML=o?`<div class="wbs-bay m460-rack-bay" data-view="split">${e.channels.map((e,n)=>$(e.variant,2,de[e.variant]??`INPUT`,Y(e,n,t.flows,!o),`m460-rack-strip`)).join(``)}${$(`M460-MX`,5,`ROUTER MATRIX`,Q(e,c.canUndo()),`m460-rack-matrix`)}${$(`M460-BUS`,5,`BUS & IFB MASTER`,X(e,!1,ce(o.listenKeys?o.listenKeys.lit():null)),`m460-rack-master`)}</div>`:`
      <div class="m460-shell" data-view="${e.viewMode}">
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
              <button type="button" data-action="set-view" data-view="split" class="${e.viewMode===`split`?`active`:``}">Split</button>
              <button type="button" data-action="set-view" data-view="console" class="${e.viewMode===`console`?`active`:``}">M460 Strips</button>
              <button type="button" data-action="set-view" data-view="router" class="${e.viewMode===`router`?`active`:``}">Router &amp; Buses</button>
            </div>
            <button type="button" class="m460-power-btn${e.audioRunning?` lit`:``}" data-action="toggle-audio">
              ${e.audioRunning?`AUDIO LIVE`:`START AUDIO`}
            </button>
            <input type="text" class="m460-tap-input" data-action="set-tap-address"
              value="${O(e.tapBaseAddress)}"
              placeholder="Tap URL (optional)"
              aria-label="Optional Audio Tap server address" />
            <span class="m460-tap-pill${t.online?` online`:``}">${O(t.lastSyncText)}</span>
            <button type="button" class="m460-toolbar-key" data-action="export-json" title="Download console state file">EXPORT</button>
          </div>
        </header>

        <main class="m460-workspace">
          <div class="m460-console-bay" aria-label="M460 Input Channels">${r}</div>
          <div class="m460-router-bay">
            ${Q(e,c.canUndo())}
            ${X(e,!o)}
          </div>
        </main>
      </div>`},h=c.subscribe(()=>{let e=c.getState();o?k(()=>import(`./m460-circuit-DIZ8pfnx.js`).then(t=>t.syncTrackFeeds(o.tapBase,e.channels)),__vite__mapDeps([0,1,2,3,4,5]),import.meta.url):(u.applyState(e),l.syncRouting(e)),p()});o&&(k(()=>import(`./m460-circuit-DIZ8pfnx.js`).then(e=>e.syncTrackFeeds(o.tapBase,c.getState().channels)),__vite__mapDeps([0,1,2,3,4,5]),import.meta.url),fe(n,c,l,o.tapBase),o.listenKeys?.onChange(()=>p()));let g=l.subscribe(()=>{p(),o||l.syncRouting(c.getState())}),_={"toggle-pfl":`beforeFaderListen`,"toggle-channel-afl":`afterFaderListen`,"toggle-solo":`soloActive`},v=e=>{let n=e.closest(`[data-action]`);if(!n||n.disabled)return null;let i=n.dataset.action??``,a=Number(n.dataset.channel??-1),o=n.dataset.destination,s=_[i];return s&&a>=0?{name:`m460/${a+1}/${s}`,manner:`tap_or_hold`,lit:!!c.getState().channels[a]?.[s],turn:e=>c.update(n=>t(n,a,t=>({...t,[s]:e})),!1)}:i===`toggle-afl`&&o?{name:`m460/master/${o}/afterFaderListen`,manner:`tap_or_hold`,lit:!!c.getState().destinations.find(e=>e.identifier===o)?.afterFaderListen,turn:e=>c.update(t=>r(t,o,t=>({...t,afterFaderListen:e})),!1)}:null},y=n=>{let i=n.target?.closest(`[data-action]`);if(!i)return;let s=i.dataset.action??``,l=Number(i.dataset.channel??-1),d=i.dataset.destination;if(s===`set-view`){let e=i.dataset.view??`split`;c.setViewMode(e)}else if(s===`toggle-audio`)c.getState().audioRunning?u.stop().then(()=>{c.update(e=>({...e,audioRunning:!1}),!1)}):u.start(c.getState()).then(()=>{c.update(e=>({...e,audioRunning:!0}),!1)});else if(s===`export-json`){let e=new Blob([JSON.stringify(c.getState(),null,2)],{type:`application/json`}),t=URL.createObjectURL(e),n=document.createElement(`a`);n.href=t,n.download=`m460-router-console.json`,n.click(),URL.revokeObjectURL(t)}else if(s===`toggle-crosspoint`&&l>=0&&d)c.update(e=>{let t=e.channels[l]?.busAssignments[d]??!1;return a(e,l,d,!t)});else if(s===`set-variant`&&l>=0){let e=i.dataset.variant??`M460`;c.update(n=>t(n,l,t=>({...t,variant:e,equaliser:{...t.equaliser,enabled:e!==`M460`}})))}else if(s===`set-input-mode`&&l>=0){let e=i.dataset.mode??`LINE`;c.update(n=>t(n,l,t=>({...t,inputMode:e})))}else if(s===`toggle-phase`&&l>=0)c.update(e=>t(e,l,e=>({...e,phaseInverted:!e.phaseInverted})));else if(s===`toggle-hpf`&&l>=0)c.update(e=>t(e,l,e=>({...e,highPassEnabled:!e.highPassEnabled})));else if(s===`toggle-eq`&&l>=0)c.update(e=>t(e,l,e=>({...e,equaliser:{...e.equaliser,enabled:!e.equaliser.enabled}})));else if(s===`toggle-direct-out`&&l>=0)c.update(e=>t(e,l,e=>({...e,soundReinforcementDirectOut:!e.soundReinforcementDirectOut})));else if(s===`toggle-pan`&&l>=0)c.update(e=>t(e,l,e=>({...e,panEnabled:!e.panEnabled})));else if(s===`toggle-channel-on`&&l>=0)c.update(e=>t(e,l,e=>({...e,channelOn:!e.channelOn})));else if(s===`apply-preset`){let e=i.dataset.preset??`broadcast`;c.update(t=>C(t,e))}else if(s===`save-snapshot`){let e=i.dataset.slot??`A`;c.update(t=>T(t,e),!1)}else if(s===`recall-snapshot`){let t=i.dataset.slot??`A`;c.update(n=>e(n,t))}else if(s===`undo`)c.undo();else if(s===`toggle-dest-mute`&&d)c.update(e=>r(e,d,e=>({...e,muted:!e.muted})));else if(s===`toggle-ifb-interrupt`&&d)c.update(e=>r(e,d,e=>({...e,interruptActive:!e.interruptActive})));else if(s===`set-ifb-dim`&&d){let e=Number(i.dataset.decibels??-18);c.update(t=>r(t,d,t=>({...t,interruptDimDecibels:e})))}else s===`toggle-monitor-dim`?c.update(e=>({...e,monitorDimmed:!e.monitorDimmed}),!1):s===`toggle-tb-foldback`?c.update(e=>({...e,talkbackToFoldback:!e.talkbackToFoldback}),!1):s===`clear-listen`&&o?o.listenKeys?.clear().then(p):s===`clear-listen`&&c.update(e=>({...e,channels:e.channels.map(e=>({...e,beforeFaderListen:!1,afterFaderListen:!1,soloActive:!1})),destinations:e.destinations.map(e=>({...e,afterFaderListen:!1}))}))},b=e=>{let n=e.target;if(!n||!n.dataset.action)return;let i=n.dataset.action,a=Number(n.dataset.channel??-1),o=n.dataset.destination;if(i===`set-source`&&a>=0){let e=n.value;c.update(n=>t(n,a,t=>({...t,sourceKind:e})))}else if(i===`set-tap-flow`&&a>=0){let e=n.value;c.update(n=>t(n,a,t=>({...t,tapFlowIdentifier:e})))}else if(i===`set-label`&&a>=0){let e=n.value.trim().toUpperCase()||`CH ${a+1}`;c.update(n=>t(n,a,t=>({...t,label:e})))}else if(i===`set-tap-output`&&o){let e=Number(n.value);c.update(t=>r(t,o,t=>({...t,tapRouterOutput:Number.isFinite(e)?e:0})))}else if(i===`set-tap-address`){let e=n.value.trim();c.update(t=>({...t,tapBaseAddress:e}),!1),l.configure(e)}},x=e=>{let n=e.target;if(!n||n.dataset.action!==`set-fader`)return;let r=Number(n.dataset.channel??-1),i=Number(n.value);r<0||!Number.isFinite(i)||c.update(e=>t(e,r,e=>({...e,faderLevel:i})),!1)},w=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()===`z`){let t=document.activeElement?.tagName??``;if(t===`INPUT`||t===`TEXTAREA`)return;e.preventDefault(),c.undo()}};A(n,v),n.addEventListener(`click`,y),n.addEventListener(`change`,b),n.addEventListener(`input`,x),window.addEventListener(`keydown`,w),V(n,(e,n,i)=>{let a=e.dataset.knob??``,o=Number(e.dataset.channel??-1),s=e.dataset.destination;a===`master-level`&&s?c.update(e=>r(e,s,e=>({...e,level:Z(e.level,n,i)})),!1):a===`monitor-level`?c.update(e=>({...e,monitorLevel:Z(e.monitorLevel,n,i,.75)}),!1):a===`talkback-level`?c.update(e=>({...e,talkbackLevel:Z(e.talkbackLevel,n,i,.8)}),!1):o>=0&&c.update(e=>t(e,o,e=>re(e,a,n,i,s)),!1)});let E=()=>{let e=u.readMeters();for(let t=0;t<e.channelMeters.length;t+=1){let r=e.channelMeters[t];B(n.querySelector(`[data-meter-id="channel-${t}"]`),r);let i=n.querySelector(`[data-row-signal="${t}"]`);i&&i.classList.toggle(`lit`,r.signalPresent)}for(let t of s)B(n.querySelector(`[data-meter-id="destination-${t.identifier}"]`),e.destinationMeters[t.identifier]);B(n.querySelector(`[data-meter-id="monitor-bus"]`),e.monitorMeter),f=window.requestAnimationFrame(E)};return p(),o||(f=window.requestAnimationFrame(E)),{store:c,audioEngine:u,tapBridge:l,dispose:()=>{f!==null&&window.cancelAnimationFrame(f),n.removeEventListener(`click`,y),n.removeEventListener(`change`,b),n.removeEventListener(`input`,x),window.removeEventListener(`keydown`,w),h(),g(),o||l.dispose(),u.dispose()}}}export{_ as BUS_DESTINATIONS,b as CHANNEL_COUNT,m as ConsoleStore,s as DESTINATIONS,v as MAXIMUM_UNDO_STEPS,x as SEND_DESTINATIONS,l as STATE_SCHEMA_VERSION,h as STORAGE_KEY,C as applyRoutingPreset,u as buildTapRouterCommands,d as clampNumber,y as computeInterruptibleDuckGain,g as countActiveCrosspoints,p as createDefaultChannel,f as createDefaultDestinations,o as createInitialState,w as decibelsToLinear,D as faderPositionToDecibels,c as formatDecibels,E as loadPersistedState,pe as mountM460Router,i as persistState,e as recallSnapshot,T as saveSnapshot,a as setCrosspointAssignment,n as updateChannelSend,t as updateChannelStrip,r as updateDestinationMaster};