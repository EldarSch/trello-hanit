// @ts-nocheck
/**
 * The moving sea and ship in the board's banner (and the light preview in Settings).
 * Ported from the "Hanit-19" design (waves.js). One canvas, moved to whichever banner is showing.
 */
import seaUrl from '../assets/v19/sea.webp';
import horizonUrl from '../assets/v19/horizon.webp';
import daylightUrl from '../assets/v19/daylight.webp';
import { boardLight, onLightChange } from './light';

export let sceneReady: Promise<{ ship: HTMLCanvasElement; horizon: HTMLImageElement; canvas: HTMLCanvasElement; phase: () => number } | undefined> = Promise.resolve(undefined);
let api: { attach(host: HTMLElement | null, toggle: boolean): void } | null = null;

function init(){

  const still = matchMedia('(prefers-reduced-motion: reduce), (max-height:510px)');
  const cycle = 12000, tau = Math.PI * 2, {sin, cos} = Math;
  const source = new Image(), horizon = new Image();
  const scene = document.createElement('div'), canvas = document.createElement('canvas');
  scene.className = 'seascape';
  scene.setAttribute('aria-hidden','true');
  scene.append(canvas);
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) { api = { attach(){} }; return; }
  const toggle = document.createElement('button');
  toggle.className = 'motion-switch';
  toggle.type = 'button';
  let ready = false, paused = false, current = null, elapsed = 0, last = 0, raf = 0;
  function label(){
    const english = document.documentElement.lang === 'en';
    const name = english ? (paused?'Play waves':'Pause waves') : (paused?'הפעלת תנועת הגלים':'עצירת תנועת הגלים');
    toggle.setAttribute('aria-label',name);
    toggle.title = name;
    toggle.dataset.still = String(paused);
    toggle.innerHTML = '<span><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="'+
      (paused?'M5 2L14 8L5 14Z':'M4 3H7V13H4ZM9 3H12V13H9Z')+'"/></svg></span>';
  }

  // The rigid hull and mast contours use the original artwork's 2172 x 724 coordinates.
  const outline = new Path2D(
    'M193 449 L198 437 317 434 327 425 337 426 339 415 368 419 377 397 370 392 375 373 404 372 '+
    'L401 355 407 346 418 345 424 351 424 288 430 289 433 340 440 339 435 317 Q444 298 461 312 '+
    'L464 326 466 289 451 286 451 276 466 279 468 261 434 258 436 247 441 246 441 219 445 219 '+
    'L446 246 468 247 470 216 476 216 478 246 496 247 497 220 501 220 502 249 508 251 506 259 '+
    'L478 262 476 276 489 276 489 287 476 289 482 333 489 371 511 367 512 347 516 347 517 369 '+
    'L527 369 510 277 515 276 533 371 542 344 553 344 Q562 316 580 341 L600 340 591 286 595 285 '+
    'L606 338 604 249 609 249 613 339 636 339 638 284 642 284 642 343 657 344 669 397 676 394 '+
    'L681 380 695 381 692 355 717 354 711 327 713 310 724 310 725 293 715 292 715 281 725 280 '+
    'L722 259 716 258 718 247 727 244 727 241 690 239 693 225 725 226 727 197 697 195 698 181 '+
    'L705 181 708 164 719 165 720 180 728 178 726 140 731 136 731 119 735 119 736 137 742 142 '+
    'L738 166 756 165 757 179 771 182 770 194 739 197 742 218 Q754 210 759 225 L775 225 776 240 '+
    'L741 242 746 284 754 282 Q744 260 769 265 L774 273 770 283 778 286 778 293 755 294 '+
    'L755 313 772 313 779 329 789 329 792 349 802 350 804 359 845 358 848 386 863 387 877 437 '+
    'L897 436 901 430 953 425 1010 434 1006 454 1033 456 1034 447 1043 447 1044 456 1137 454 '+
    'L1139 463 1162 465 1133 502 1135 511 1124 514 1092 561 1021 551 911 543 785 534 675 529 '+
    'L555 523 396 509 206 494 Z'
  );
  const ship = document.createElement('canvas');
  ship.width=1000; ship.height=480;
  function isolateHull(){
    const g=ship.getContext('2d');
    g.translate(-180,-105);
    g.clip(outline);
    g.drawImage(source,0,0,2172,724);
  }
  // Seeded wavelets keep the same positions when the board redraws.
  let seed = 793;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const glints=Array.from({length:122},(_,i)=>({
    x:i<35?48+random()*150:random()*1500, y:450+random()**1.4*265,
    phase:random()*tau, size:7+random()*48, speed:3+Math.floor(random()*5), sun:i<35
  }));
  const spray=Array.from({length:98},(_,i)=>({
    x:i<46?1070+random()*51:i<80?864+random()*115:505+random()*193,
    offset:random(), speed:8+Math.floor(random()*5), size:1+random()*2.5,
    range:22+random()*82, height:5+random()*23
  }));
  const texture = document.createElement('canvas');
  texture.width=1160; texture.height=50;
  // A narrow strip of illuminated spray covers the moving waterline.
  function foamTexture(){
    const foam=texture.getContext('2d');
    for(let i=0;i<1160;i+=2){
      const y=495+.058*i + 5*sin(i/88) - 21*Math.exp(-(((i-902)/82)**2));
      foam.drawImage(horizon,i,y-9,2,37,i,0,2,37);
    }
    const fade=foam.createLinearGradient(0,0,0,37);
    fade.addColorStop(0,'transparent');fade.addColorStop(.28,'white');
    fade.addColorStop(.62,'white');fade.addColorStop(1,'transparent');
    foam.globalCompositeOperation='destination-in';
    foam.fillStyle=fade;foam.fillRect(0,0,1160,50);
  }
  function ripples(t){
    for(const p of glints){
      const phase=p.phase+t*p.speed;
      const depth=(p.y-443)/280;
      const x=p.x+(6+depth*27)*cos(phase), y=p.y+depth*6*sin(phase);
      const len=p.size*(.45+depth)*(.72+.28*cos(phase));
      ctx.globalAlpha=(p.sun ? .47 : .26)*(.5+.5*sin(phase))**2;
      ctx.strokeStyle=p.sun?sparkle:'#66e7f4';
      ctx.lineWidth=1+depth*3.2;
      ctx.beginPath();
      ctx.moveTo(x-len,y+1.5);ctx.quadraticCurveTo(x,y-4*depth,x+len*.7,y+2);
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  // A group of near swells with a moving crest, a dark face and sunlit spray.
  function breaker(x,y,width,height,phase,warm){
    const rise=.5+.5*sin(phase);
    const peak=x+width*.26*cos(phase);
    const top=y-height*(.2+.8*rise);
    ctx.save();
    ctx.translate(peak,top);
    const w=width, h=height*(.5+.5*rise);
    const face=ctx.createLinearGradient(0,0,0,h*1.55);
    face.addColorStop(0,'#08748f');
    face.addColorStop(.28,'#033655');
    face.addColorStop(1,'rgba(0,25,53,0)');
    ctx.globalAlpha=.55+.34*rise;
    ctx.fillStyle=face;
    ctx.beginPath();
    ctx.moveTo(-w,1.25*h);
    ctx.bezierCurveTo(-w*.42,1.2*h,-w*.19,-.13*h,0,0);
    ctx.bezierCurveTo(.23*w,.05*h,.57*w,1.4*h,w,1.28*h);
    ctx.lineTo(w,2*h);ctx.lineTo(-w,2*h);ctx.fill();
    const rim=ctx.createLinearGradient(-w,0,w,0);
    rim.addColorStop(0,'rgba(32,191,197,0)');
    rim.addColorStop(.32,'#4ecddb');
    rim.addColorStop(.48,warm?'#ffe0a0':'#9bedec');
    rim.addColorStop(.56,'#45afc3');
    rim.addColorStop(1,'rgba(8,84,123,0)');
    ctx.strokeStyle=rim;
    ctx.lineWidth=2.8+2*rise;
    ctx.stroke();
    for(let i=0;i<25;i++){
      const a=(i/25+phase/tau*2)%1;
      const dx=-(a**1.65)*w*.58;
      const dy=h*(a*a*.72)-sin(a*Math.PI)*(3+5*rise)*sin(i*17)**2;
      ctx.globalAlpha=rise*(1-a)*.93;
      ctx.fillStyle=warm?'#ffefc4':'#89eff3';
      ctx.fillRect(dx,dy,3.4,2.7);
    }
    ctx.restore();
  }
  // Keep the opening's original hull and horizon independent from the board.
  const skies=new Image(), backdrop=document.createElement('canvas'),lit=document.createElement('canvas');
  backdrop.width=1086;backdrop.height=362;lit.width=1000;lit.height=480;
  let hasSkies=false, lastLight='', sparkle='#fff2c2',night=0;
  function refreshLight(){
    if(!ready||!current||!hasSkies)return;
    const {from,to,mix}=boardLight(), key=from+'/'+to+'/'+mix.toFixed(4);
    const mode=mix>.5?to:from;
    if(key===lastLight)return;
    lastLight=key;
    const g=backdrop.getContext('2d');
    // Align the waterline of each panorama to the moving foam, without clipping the moon.
    function sky(i,opacity){
      g.globalAlpha=opacity;
      const y=[1,362,724,1087][i];
      g.drawImage(skies,0,y,1086,247,0,0,1086,222);
      g.drawImage(skies,0,y+247,1086,110,0,222,1086,140);
    }
    sky(from,1);
    if(mix)sky(to,mix);
    g.globalAlpha=1;
    const weights=[0,0,0,0];weights[from]=1-mix;weights[to]+=mix;
    const [dawn,day,dusk,dark]=weights;
    night=dark;
    const rgb=[255-66*dark,227+25*day-46*dusk+8*dark,205+50*day-75*dusk+50*dark];
    sparkle='rgb('+rgb.map(Math.round).join(',')+')';
    const h=lit.getContext('2d',{willReadFrequently:true});
    h.clearRect(0,0,1000,480);h.drawImage(ship,0,0);
    const frame=h.getImageData(0,0,1000,480),p=frame.data;
    // Warm and cool light on the same rigid vessel. Remove blue sky between the spars.
    for(let j=0;j<p.length;j+=4){
      if(!p[j+3])continue;
      const x=(j/4)%1000,y=Math.floor(j/4000),r=p[j],b=p[j+2],v=p[j+1];
      if(y<226&&b-r>36&&r<65)p[j+3]*=Math.max(0,1-(b-r-36)/36);
      const rim=Math.max(0,r-160), glow=Math.min(1,r/185);
      p[j]=r*(1+.07*day+.05*dawn+.04*dusk-.64*dark)+rim*dark*.36;
      p[j+1]=v*(1+.16*day+.03*dawn-.06*dusk-.46*dark)+rim*dark*.34;
      p[j+2]=b*(1+.24*day+.11*dawn-.28*dark)+glow*(23*day+13*dawn-18*dusk+16*dark)+rim*dark*.38;
    }
    h.putImageData(frame,0,0);
    if(dark){
      h.save();h.globalAlpha=dark;h.shadowColor='#ffac4a';h.shadowBlur=8;h.fillStyle='#ffcd77';
      for(let i=0;i<7;i++)h.fillRect(615+9*i,294-(i>2?1:0),5.5,4);
      h.restore();
    }
    if(canvas.width)paint();
  }
  function paint(){
    const t=tau*elapsed/cycle;
    const scale=canvas.width/2172;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.drawImage(hasSkies?backdrop:horizon,0,0,2172,724);
    ripples(t);
    // Two swells over 12 s, plus a small secondary swell. Pitch trails heave.
    const h=11.5*sin(2*t)+2.8*sin(3*t+.5), pitch=.014*sin(2*t-1.12)+.004*cos(3*t);
    const surge=4.2*sin(2*t+.7);
    const waterline=x=>491+.071*(x-190)+h*.8+(x-675)*pitch*.78+
      4.1*sin(x*.016+4*t)+1.9*cos(x*.039+7*t);
    ctx.save();
    ctx.translate(675+surge,515+h);
    ctx.rotate(pitch);
    ctx.drawImage(hasSkies?lit:ship,-495,-410);
    ctx.restore();
    // Wave groups roll past the bow and shed droplets into the wake.
    for(let x=0;x<1144;x+=8){
      const y=waterline(x)-10-13*Math.exp(-(((x-921)/86)**2));
      const sx=Math.max(0,Math.min(1150,x+15*sin(4*t+x/142)));
      ctx.globalAlpha=(1-night*.58)*Math.min(1,x/220,(1144-x)/55);
      ctx.drawImage(texture,sx,0,9,37,x,y,9,37);
    }
    ctx.fillStyle=sparkle;
    for(const p of spray){
      const a=(p.speed*elapsed/cycle+p.offset)%1;
      const x=p.x-a*p.range;
      const lift=4*a*(1-a);
      const y=waterline(x)-lift*p.height*(1+.22*cos(2*t));
      ctx.globalAlpha=lift*.88;
      ctx.beginPath();ctx.arc(x,y,p.size*lift,0,tau);ctx.fill();
    }
    ctx.globalAlpha=1;
    ctx.globalAlpha=1;
    breaker(446,607,195,32,3*t+.8,true);
    breaker(844,602,157,27,4*t+2.2,false);
    breaker(1280,581,135,25,3*t+3.5,false);
    breaker(758,661,226,37,2*t+2.6,true);
  }

  function size(){
    if(!current||!ready)return;
    const w=canvas.getBoundingClientRect().width;
    canvas.width=3*Math.min(640,Math.max(160,Math.ceil(w*Math.min(devicePixelRatio,2.5)/3)));
    canvas.height=canvas.width/3;
    paint();
  }
  function tick(ms){
    if(!last)last=ms;
    if(ms-last>=1000/30-1){
      elapsed=(elapsed+Math.min(ms-last,90))%cycle;
      last=ms;
      paint();
    }
    raf=requestAnimationFrame(tick);
  }
  function run(){
    cancelAnimationFrame(raf);last=0;
    if(ready&&current&&!paused&&!document.hidden&&!still.matches&&!document.querySelector('dialog[open]'))
      raf=requestAnimationFrame(tick);
  }
  let wantToggle = false;
  function mount(){
    if(!current){ scene.remove(); toggle.remove(); run(); return; }
    if(!ready) return;
    current.prepend(scene);
    if(!still.matches && wantToggle) current.prepend(toggle); else toggle.remove();
    lastLight=''; refreshLight(); label(); size(); run();
  }
  toggle.onclick=()=>{paused=!paused;label();run()};
  document.addEventListener('visibilitychange',()=>{refreshLight();run()});
  {
    skies.src=daylightUrl;
    skies.decode().then(()=>{hasSkies=true;refreshLight()}).catch(()=>{});
    setInterval(()=>{if(!document.hidden)refreshLight()},15000);
  }
  window.addEventListener('resize',size);
  still.addEventListener('change',mount);
  onLightChange(()=>refreshLight());

  document.addEventListener('hanit-sheet',run);
  document.addEventListener('hanit-intro',run);
  source.src=seaUrl;horizon.src=horizonUrl;
  sceneReady = Promise.all([source.decode(),horizon.decode()]).then(()=>{
    isolateHull();foamTexture();ready=true;mount();
    return {ship,horizon,canvas,phase:()=>tau*elapsed/cycle};
  }).catch(()=>{scene.remove();toggle.remove()});

  api = { attach(host, withToggle){ current = host; wantToggle = withToggle; mount(); } };
}

/** Show the sea in this element (pass null to take it away). */
export function attachSeascape(host: HTMLElement | null, withToggle = false){
  if (!api) init();
  api.attach(host, withToggle);
}

/** Load the pictures early (used by the opening animation). */
export function prepareSeascape(){
  if (!api) init();
  return sceneReady;
}
