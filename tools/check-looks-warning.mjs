/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A check of the looks test: LOSS OF SIGNAL on the loudness scope can be read in every look (#155).
 *
 * Why: the warning was one yellow in every look, 1.2 : 1 on the cream ones. Its colour is now each look's token
 * --dbfs-warn (css/themes/<look>.css), and a new look or a new plate can make it unreadable again.
 *
 * What it does: waits for the warning (10 s without a signal), takes the top right of the scope in the two halves of
 * its flash, and measures the ink that comes and goes against what is painted below it: the scope's canvases over
 * each colour of the module's plate. Not against --dbfs-bg: the plate covers it (British Ward Beck: navy in the
 * token, cream on the screen). The thin edges of the letters are left out, the strongest tenth of the ink counts.
 *
 * Related: tools/check-looks.mjs (runs it), SUB MODULE - Loudness.WBSps.ca/web/dbfs/hud-readout.ts (draws the warning)
 */

/** The least contrast of the warning. Why 4.5: WCAG AA for small text. */
const LEAST = 4.5;

const measure = `(async()=>{
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),cv=document.getElementById('dbfsCanvas'),mode=document.getElementById('hudTimeMode');
  for(let i=0;i<450&&!/LOSS OF SIGNAL/.test(mode.textContent);i++)await wait(100);
  if(!/LOSS OF SIGNAL/.test(mode.textContent))return {error:'no warning after 45 s without a signal'};
  const wrap=cv.parentElement,inner=cv.closest('.dbfs-inner'),cs=getComputedStyle(inner);
  // the plate: the colours of its gradient, else its one colour (which is transparent below a gradient)
  const stops=cs.backgroundImage.match(/rgba?\\([^)]*\\)/g),plates=stops?[...new Set(stops)]:[cs.backgroundColor];
  const k=cv.width/cv.getBoundingClientRect().width,w=Math.round(260*k),h=Math.round(90*k);
  const grab=plate=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});
    for(const p of ['#000',cs.backgroundColor,plate]){x.fillStyle=p;x.fillRect(0,0,w,h)}
    for(const l of wrap.querySelectorAll(':scope > canvas'))if(!l.hidden&&l.width)x.drawImage(l,l.width-w,0,w,h,0,0,w,h);
    return x.getImageData(0,0,w,h).data};
  const far=(a,b,p)=>Math.abs(a[p]-b[p])+Math.abs(a[p+1]-b[p+1])+Math.abs(a[p+2]-b[p+2]);
  const rgb=(a,p)=>'rgb('+a[p]+','+a[p+1]+','+a[p+2]+')';
  // each shot over every plate colour: nothing is drawn between them
  const shots=[];for(let i=0;i<26;i++){shots.push(plates.map(grab));await wait(60)}
  const inkOf=(a,b)=>{let n=0;for(let p=0;p<a.length;p+=4)if(far(a,b,p)>24)n++;return n};
  let a=0,b=0,n=0;for(let i=1;i<shots.length;i++){const m=inkOf(shots[0][0],shots[i][0]);if(m>n){n=m;b=i}}
  if(n<60)return {error:'the warning does not show on the scope ('+n+' px change)'};
  let least=null;
  plates.forEach((plate,q)=>{
    const A=shots[a][q],B=shots[b][q],l=[];
    // the ground: the colour most of the shot has. The half of the flash further from it is the ink.
    const count={};for(let p=0;p<A.length;p+=4){const c=rgb(B,p);count[c]=(count[c]||0)+1}
    const g=Object.entries(count).sort((x,y)=>y[1]-x[1])[0][0].match(/\\d+/g).map(Number);
    let da=0,db=0;for(let p=0;p<A.length;p+=4)if(far(A,B,p)>24){da+=far([...A.slice(p,p+3)],g,0);db+=far([...B.slice(p,p+3)],g,0)}
    const on=da>db?A:B,off=da>db?B:A;
    for(let p=0;p<A.length;p+=4)if(far(A,B,p)>24)l.push(p);
    l.sort((x,y)=>far(on,off,y)-far(on,off,x));
    const p=l[Math.floor(l.length/20)],r=LOOKS_PAGE.contrast(rgb(on,p),rgb(off,p));
    if(!least||r<least.contrast)least={contrast:r,ink:rgb(on,p),ground:rgb(off,p)};
  });
  return {...least,token:getComputedStyle(cv).getPropertyValue('--dbfs-warn').trim()};
})()`;

/** The check, for CHECKS of tools/check-looks.mjs. Why here: that file holds the harness, this one the scope's own measure. */
export const warning = {
  id: 'warning', looks: 'all', views: ['loudness'],
  measure,
  judge(at, { looks, views }) {
    const out = [];
    for (const view of views) for (const look of looks) {
      const measured = at(look, view);
      if (!measured) continue;
      const report = (text) => out.push({ look, view, control: 'LOSS OF SIGNAL', what: 'unreadable', text });
      if (measured.error) report(measured.error);
      else if (!measured.token) report(`no --dbfs-warn in css/themes/ for ${look}`);
      else if (measured.contrast < LEAST) report(`${measured.contrast.toFixed(2)} : 1, at least ${LEAST} : 1 (${measured.ink} on ${measured.ground}; --dbfs-warn ${measured.token})`);
    }
    return out;
  },
};
