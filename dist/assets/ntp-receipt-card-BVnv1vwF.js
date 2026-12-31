/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import{O as e}from"./main-CzTTmSZ_.js";import{D as t}from"./looks-DQVJjTEr.js";var n={offsetMilliseconds:`offsetMs`,roundTripDelayMilliseconds:`roundTripDelayMs`,jitterMilliseconds:`jitterMs`,clientSentAt:`t1ClientTx`,serverReceivedAt:`t2ServerRx`,serverSentAt:`t3ServerTx`,clientReceivedAt:`t4ClientRx`},r=(e,t)=>t&&typeof t==`object`?Object.fromEntries(Object.entries(t).map(([e,t])=>[n[e]??e,t])):t,i=class{element=null;currentReceipt=null;isPinned=!1;hideTimeout=null;initialise(e){let t=e.querySelector(`#dbfsNtpReceiptCard`);t||(t=document.createElement(`div`),t.id=`dbfsNtpReceiptCard`,t.className=`ntp-receipt-card`,t.style.display=`none`,e.appendChild(t)),this.element=t,this.bindEvents()}bindEvents(){this.element&&(this.element.addEventListener(`click`,e=>{e.stopPropagation()}),this.element.addEventListener(`pointerenter`,()=>{this.hideTimeout&&=(clearTimeout(this.hideTimeout),null)}),this.element.addEventListener(`pointerleave`,()=>{this.isPinned||this.hideWithDelay(250)}))}showReceipt(e,t,n,r){if(this.hideTimeout&&=(clearTimeout(this.hideTimeout),null),!this.element)return;this.currentReceipt=e,this.renderContent(e),this.element.style.display=`block`;let i=t-r.left+16,a=n-r.top-170;i+340>r.width-12&&(i=t-r.left-340-16),i<12&&(i=12),a+340>r.height-12&&(a=r.height-340-12),a<12&&(a=12),this.element.style.left=`${Math.round(i)}px`,this.element.style.top=`${Math.round(a)}px`}hide(e=!1){(!this.isPinned||e)&&(this.hideTimeout&&clearTimeout(this.hideTimeout),this.element&&(this.element.style.display=`none`),this.isPinned=!1)}hideWithDelay(e=200){this.isPinned||(this.hideTimeout&&clearTimeout(this.hideTimeout),this.hideTimeout=setTimeout(()=>{this.hide()},e))}togglePin(e,t,n,r){if(this.isPinned&&this.currentReceipt?.id===e.id)this.isPinned=!1,this.hide(!0);else{this.isPinned=!0,this.showReceipt(e,t,n,r);let i=this.element?.querySelector(`#btnPinNtpReceipt`);i&&i.classList.add(`active`)}}renderContent(n){if(!this.element)return;let i=n.offsetMilliseconds,a=i===null?`—`:`${i>=0?`+`:``}${i.toFixed(3)} ms`,o=i===null?``:Math.abs(i)<1?`good`:Math.abs(i)<10?`warn`:`bad`,s=n.syncSource===`tap`?n.nrc?`NRC-CNRC NTP RECEIPT`:`NTP RECEIPT`:`HTTP DATE CHECK`,c=n.stratum===null?``:`STRATUM ${n.stratum}${n.referenceId?` (${t(n.referenceId)})`:``} · `,l=(e,t)=>e===null?`—`:`${e.toFixed(t)} ms`,u=e=>new Date(e).toISOString().slice(11,23),d=n.ledger?`
        <div class="ntp-receipt-divider"></div>

        <div class="ntp-ledger-section">
          <div class="ntp-ledger-title">TIME STAMPS</div>
          <div class="ntp-ledger-grid">
            <div class="ntp-ledger-cell"><span class="k">T1 (page sent):</span> <span class="v mono">${u(n.ledger.clientSentAt)}</span></div>
            <div class="ntp-ledger-cell"><span class="k">Date header:</span> <span class="v mono">${u(n.ledger.serverReceivedAt)}</span></div>
            <div class="ntp-ledger-cell"><span class="k">T4 (page got):</span> <span class="v mono">${u(n.ledger.clientReceivedAt)}</span></div>
          </div>
        </div>`:``;this.element.innerHTML=`
      <div class="ntp-card-header">
        <div class="ntp-card-title-group">
          <div class="ntp-card-badge">${s}</div>
          <div class="ntp-card-id">${n.status}</div>
        </div>
        <div class="ntp-card-actions">
          <button type="button" class="ntp-card-btn ${this.isPinned?`active`:``}" id="btnPinNtpReceipt" title="${this.isPinned?`Unpin Card`:`Pin Card Open`}">📌</button>
          <button type="button" class="ntp-card-btn" id="btnCloseNtpReceipt" title="Close">✕</button>
        </div>
      </div>

      <div class="ntp-card-body">
        <div class="ntp-receipt-row">
          <span class="ntp-lbl">TIME SERVER:</span>
          <span class="ntp-val mono ntp-srv">${t(n.server)}</span>
        </div>
        <div class="ntp-receipt-row">
          <span class="ntp-lbl">SOURCE:</span>
          <span class="ntp-val ntp-muted">${n.serverName===n.server?``:`${t(n.serverName)} · `}${c}${n.protocol}</span>
        </div>
        <div class="ntp-receipt-row">
          <span class="ntp-lbl">UTC TIME:</span>
          <span class="ntp-val mono text-cyan">${n.isoUtc.replace(`T`,` `).replace(`Z`,` UTC`)}</span>
        </div>
        <div class="ntp-receipt-row">
          <span class="ntp-lbl">LOCAL TIME:</span>
          <span class="ntp-val mono text-yellow">${new Date(n.timestamp).toLocaleTimeString()}</span>
        </div>

        <div class="ntp-receipt-divider"></div>

        <div class="ntp-grid-stats">
          <div class="ntp-stat-box">
            <div class="ntp-stat-lbl">CLOCK OFFSET (θ)</div>
            <div class="ntp-stat-val mono ${o}">${a}</div>
          </div>
          <div class="ntp-stat-box">
            <div class="ntp-stat-lbl">ROUND-TRIP (δ)</div>
            <div class="ntp-stat-val mono">${l(n.roundTripDelayMilliseconds,2)}</div>
          </div>
          <div class="ntp-stat-box">
            <div class="ntp-stat-lbl">JITTER (σ)</div>
            <div class="ntp-stat-val mono">${n.jitterMilliseconds===null?`—`:`±${n.jitterMilliseconds.toFixed(3)} ms`}</div>
          </div>
          <div class="ntp-stat-box">
            <div class="ntp-stat-lbl">PRECISION</div>
            <div class="ntp-stat-val mono">${n.precision}</div>
          </div>
        </div>
${d}
      </div>

      <div class="ntp-card-footer">
        <button type="button" class="ntp-action-btn" id="btnCopyNtpReceipt">📋 Copy JSON</button>
        <button type="button" class="ntp-action-btn" id="btnSyncAnotherNtp">🔄 Sync Now</button>
        <button type="button" class="ntp-action-btn ntp-clock-btn" id="btnOpenClockFromReceipt">⏱ Master Clock</button>
      </div>
    `;let f=this.element.querySelector(`#btnCloseNtpReceipt`);f&&f.addEventListener(`click`,()=>{this.hide(!0)});let p=this.element.querySelector(`#btnPinNtpReceipt`);p&&p.addEventListener(`click`,()=>{this.isPinned=!this.isPinned,p.classList.toggle(`active`,this.isPinned)});let m=this.element.querySelector(`#btnCopyNtpReceipt`);m&&m.addEventListener(`click`,async()=>{try{await navigator.clipboard.writeText(JSON.stringify(n,r,2)),m.textContent=`✓ Copied!`,setTimeout(()=>{m&&(m.textContent=`📋 Copy JSON`)},1800)}catch{m.textContent=`Error`}});let h=this.element.querySelector(`#btnSyncAnotherNtp`);h&&h.addEventListener(`click`,async()=>{h.textContent=`⏳ Syncing...`;let t=await e.syncNow();h.textContent=t?`✓ Synced!`:`No answer`,t&&this.renderContent(t),setTimeout(()=>{h&&(h.textContent=`🔄 Sync Now`)},1500)});let g=this.element.querySelector(`#btnOpenClockFromReceipt`);g&&g.addEventListener(`click`,()=>{window.dispatchEvent(new CustomEvent(`xtm:open-clock`))})}},a=new i;export{i as NtpReceiptCardController,a as ntpReceiptCard};