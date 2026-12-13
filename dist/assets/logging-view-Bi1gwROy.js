/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{nn as e}from"./pg-fader-DHyzLugn.js";import{i as t}from"./tap-base-BcqIn-s3.js";var n=t(),r=2e3,i=1500,a=e=>String(e??``).replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),o=class{el;seq=0;lines=[];unwatch=null;online=null;filter=``;problemsOnly=!1;constructor(e){this.el=e}build(){this.el.innerHTML=`
      <div class="wbs-bay lg-bay lg-logging" aria-label="Logging">
        <!-- the console's memory, .WBS export / import, a module of its own (user, 2026-12-09: "this should be a logging
             module"; was a Settings card) -->
        <section class="wbs-mod lg-mod-profile">
          <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>.WBS</span></div><div class="wbs-mod-does">CONSOLE MEMORY</div>
          <div class="lg-profile-face" id="lgProfile"></div>
        </section>
        <section class="wbs-mod lg-mod-export">
          <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div><div class="wbs-mod-does">DATA EXPORT</div>
          <div class="lg-export" id="lgExport"></div>
        </section>
        <i class="wbs-spacer" aria-hidden="true"></i>
        <section class="wbs-mod lg-mod-log" data-rack-units="3" style="--rack-units:3">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div><div class="wbs-mod-does">TAP LOG</div>
        <div class="lg-tap-head">
          <span class="lg-tools">
            <input type="search" class="lg-filter" id="lgFilter" placeholder="filter" aria-label="Filter the TAP log">
            <label class="tm-opt"><input type="checkbox" id="lgProblems"> warnings only</label>
            <button type="button" class="lg-btn" id="lgCopy" title="Copy the log lines shown (filter applies)">copy</button>
            <a class="lg-btn" href="${n}/api/diagnostics/bundle" download title="One file with the TAP's full report and log: send it when something is wrong">diagnostics</a>
          </span>
        </div>
        <div class="pg-status" id="lgStatus"></div>
        <div class="lg-log" id="lgLog" role="log" aria-live="off"></div>
        </section>
      </div>`;let t=this.el.querySelector(`#lgProfile`);document.querySelectorAll(`[data-logging-profile]`).forEach(e=>{e.classList.contains(`drawer-section-sub`)?e.remove():t.appendChild(e)});let i=this.el.querySelector(`#lgExport`);document.querySelectorAll(`[data-logging-move]`).forEach(e=>{e.classList.contains(`drawer-section-sub`)?e.remove():i.appendChild(e)}),this.el.querySelector(`#lgFilter`).addEventListener(`input`,e=>{this.filter=e.target.value.toLowerCase(),this.draw()}),this.el.querySelector(`#lgProblems`).addEventListener(`change`,e=>{this.problemsOnly=e.target.checked,this.draw()});let a=this.el.querySelector(`#lgCopy`);return a.addEventListener(`click`,()=>{let e=this.shown().join(`
`)+`
`,t=e=>{a.textContent=e?`copied`:`copy failed`,setTimeout(()=>{a.textContent=`copy`},1500)};navigator.clipboard?.writeText(e).then(()=>t(!0),()=>t(this.copyFallback(e)))??t(this.copyFallback(e))}),this.unwatch=e(this.el,r,()=>this.poll()),this}destroy(){this.unwatch?.(),this.unwatch=null}async poll(){try{let e=await fetch(`${n}/api/log?since=${this.seq}`,{cache:`no-store`});if(!e.ok)throw Error(String(e.status));let t=await e.json();typeof t.seq==`number`&&t.seq<this.seq&&(this.lines=[]),this.seq=t.seq??this.seq;let r=t.lines??[];(r.length||this.online!==!0)&&(this.lines.push(...r),this.lines.length>i&&this.lines.splice(0,this.lines.length-i),this.online=!0,this.setStatus(t.file),this.draw(r.length>0))}catch{this.online!==!1&&(this.online=!1,this.setStatus(),this.draw())}}setStatus(e){let t=this.el.querySelector(`#lgStatus`);t&&(t.innerHTML=this.online?`<span class="pg-chip pg-chip-on"><i></i>TAP</span><span class="pg-iface">${a(e||``)}</span>`:`<span class="pg-chip pg-chip-err"><i></i>TAP</span><span class="pg-iface">offline: no log to show</span>`)}shown(){let e=e=>e.includes(` ERROR [`)?`err`:e.includes(` WARN  [`)?`warn`:`info`;return this.lines.filter(t=>(!this.problemsOnly||e(t)!==`info`)&&(!this.filter||t.toLowerCase().includes(this.filter)))}copyFallback(e){let t=document.createElement(`textarea`);t.value=e,t.style.cssText=`position:fixed;opacity:0;left:-9999px`,document.body.appendChild(t),t.select();let n=!1;try{n=document.execCommand(`copy`)}catch{}return t.remove(),n}draw(e=!1){let t=this.el.querySelector(`#lgLog`);if(!t)return;let n=window.getSelection();if(e&&n&&!n.isCollapsed&&n.anchorNode&&t.contains(n.anchorNode))return;let r=t.scrollHeight-t.scrollTop-t.clientHeight<24,i=e=>e.includes(` ERROR [`)?`err`:e.includes(` WARN  [`)?`warn`:`info`;t.innerHTML=this.shown().map(e=>{let t=/^(\S+)\s+(\w+)\s+\[([^\]]*)\]\s?(.*)$/.exec(e);if(!t)return`<div class="lg-line">${a(e)}</div>`;let n=new Date(t[1]),r=isNaN(n.getTime())?t[1]:n.toLocaleTimeString([],{hour12:!1});return`<div class="lg-line lg-${i(e)}"><span class="lg-t" title="${a(t[1])}">${a(r)}</span><span class="lg-area">${a(t[3])}</span>${a(t[4])}</div>`}).join(``),(r||!e)&&(t.scrollTop=t.scrollHeight)}};export{o as LoggingView};