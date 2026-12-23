// @ts-nocheck
/**
 * Opening animations, ported from the "Hanit-19" design (intro.js, login-intro.js, login.js):
 * - board opening: a storm clears and the ship sails into the board's banner (about 2.7 s)
 * - sign-in opening: the emblem rises from the sea, then the sign-in button appears
 * - the calm sea behind the sign-in screen
 * Everything is drawn in code from the pictures already in the app, so it adds no download.
 */
import stormUrl from '../assets/v19/storm.webp';
import { prepareSeascape } from './seascape';
import { syncCrest } from './crest';

function build(){
  const {max,min,sin,cos,exp,pow,PI} = Math;
  const clamp = a => min(1,max(0,a));
  const mix = (a,b,u) => a+(b-a)*u;
  function smooth(a,b,x) {
    const u=clamp((x-a)/(b-a));
    return u*u*(3-2*u);
  }
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  let playing=false, art;
  function layer(w,h) {
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    return canvas.getContext('2d');
  }
  function randomSequence(seed) {
    return () => ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  }

  // Two banks of wind-blown sea mist, sampled at several turbulence scales.
  function cloud(random) {
    const g=layer(640,156);
    g.fillStyle='black';g.fillRect(0,0,640,156);
    for(let n=8;n<=256;n*=2) {
      const noise=layer(n,n/2), p=noise.createImageData(n,n/2);
      for(let i=0;i<p.data.length;i+=4) {
        p.data[i]=p.data[i+1]=p.data[i+2]=random()*255;
        p.data[i+3]=255;
      }
      noise.putImageData(p,0,0);
      g.globalAlpha=.43*pow(8/n,.54);
      g.globalCompositeOperation='lighter';
      g.drawImage(noise.canvas,0,0,640,156);
    }
    const p=g.getImageData(0,0,640,156);
    for(let i=0;i<p.data.length;i+=4){
      const x=i/4%640, y=Math.floor(i/2560);
      const h=(y-82+12*sin(x*.027)+5*sin(x*.074))/50;
      const a=smooth(40,201,p.data[i])*exp(-1.32*h*h)*smooth(0,24,y)*smooth(156,130,y)*smooth(0,105,x)*smooth(640,535,x);
      p.data.set([147,203,225,255*a],i);
    }
    g.putImageData(p,0,0);
    return g.canvas;
  }

  // Build a branching discharge once, including the glow inside the clouds.
  function lightning(random) {
    const g=layer(768,900);
    function fork(x,y,dx,dy,r,level){
      const path=new Path2D();path.moveTo(x,y);
      const split=(x,y,u,v,depth)=>{
        if(!depth){path.lineTo(u,v);return}
        const d=Math.hypot(x-u,y-v);
        const mx=(x+u)/2+(random()-.5)*.48*d;
        const my=(y+v)/2+(random()-.5)*.25*d;
        split(x,y,mx,my,depth-1);
        if(level && depth===5 && random()<.78)
          fork(mx,my,(random()-.52)*300,95+random()*90,r*.39,level-1);
        split(mx,my,u,v,depth-1);
      };
      split(x,y,x+dx,y+dy,level===2?8:6);
      for(const [width,alpha,color] of [[32,.05,'#6ebfff'],[13,.11,'#74ceff'],[5,.38,'#91edff'],[1,.98,'#fcffff']]){
        g.lineWidth=r*width;g.globalAlpha=alpha;g.strokeStyle=color;
        g.stroke(path);
      }
    }
    fork(451,28,-187,854,2.9,2);
    const fade=g.createLinearGradient(0,0,0,900);
    for(const [a,c] of [[0,'transparent'],[.21,'white'],[.88,'white'],[1,'transparent']])fade.addColorStop(a,c);
    g.globalAlpha=1;g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,768,900);
    return g.canvas;
  }
  async function prepare(){
    const sky=new Image();
    sky.src=stormUrl;
    const [scene]=await Promise.all([prepareSeascape(),sky.decode()]);
    if(!scene) throw Error('Scene unavailable');
    const random=randomSequence(12);
    const {ship,horizon}=scene;
    const hull=layer(1000,480);
    hull.drawImage(ship,0,0);
    // Remove the original night sky between the aerials, preserving thin rigging.
    const pixels=hull.getImageData(0,0,1000,480);
    for(let i=0;i<pixels.data.length;i+=4){
      const x=i/4%1000, y=Math.floor(i/4000);
      if(y<206 || (x<464&&y<232)){
        const p=pixels.data;
        p[i+3]*=1-smooth(20,57,p[i+2]-p[i]);
      }
    }
    hull.putImageData(pixels,0,0);
    const shadow=layer(1000,480);
    shadow.drawImage(hull.canvas,0,0);
    shadow.globalCompositeOperation='source-in';
    shadow.fillStyle='#03172a';shadow.fillRect(0,0,1000,480);

    // Paint the foreground with the very same foam and highlights as the banner.
    const sea=layer(2060,273);
    sea.drawImage(horizon,0,451,2060,273,0,0,2060,273);
    const mask=sea.createLinearGradient(0,0,0,273);
    for(const [a,c] of [[0,'transparent'],[.31,'#fff'],[.52,'#fff'],[1,'transparent']])mask.addColorStop(a,c);
    sea.globalCompositeOperation='destination-in';sea.fillStyle=mask;sea.fillRect(0,0,2060,273);
    const side=sea.createLinearGradient(0,0,2060,0);
    side.addColorStop(0,'transparent');side.addColorStop(.18,'white');side.addColorStop(.63,'white');side.addColorStop(1,'transparent');
    sea.fillStyle=side;sea.fillRect(0,0,2060,273);
    const front=layer(1470,150);
    front.drawImage(horizon,0,574,1470,150,0,0,1470,150);
    const edge=front.createLinearGradient(0,0,0,150);
    for(const [a,c] of [[0,'transparent'],[.28,'white'],[.57,'white'],[1,'transparent']])edge.addColorStop(a,c);
    front.globalCompositeOperation='destination-in';front.fillStyle=edge;front.fillRect(0,0,1470,150);
    const wake=layer(1240,112);
    for(let i=0;i<1240;i++){
      const y=Math.round(492+.064*i+sin(i*.021)*4-19*exp(-(((i-914)/85)**2)));
      wake.drawImage(horizon,i,y-33,1,112,i,0,1,112);
    }
    const foam=wake.createLinearGradient(0,0,0,112);
    for(const [a,c] of [[0,'transparent'],[.23,'white'],[.53,'white'],[.96,'transparent']])foam.addColorStop(a,c);
    wake.globalCompositeOperation='destination-in';wake.fillStyle=foam;wake.fillRect(0,0,1240,112);
    const drops=Array.from({length:170},(_,i)=>({
      x:i<100?1050+random()*70:788+random()*213, time:random(),v:1.1+random()*1.9,
      range:21+random()*97, height:5+random()**2*32,r:.45+random()*1.65
    }));
    const crests=Array.from({length:242},()=>({
      x:random(),y:random(),l:random(),a:random()*6.28
    }));
    return {...scene,sky,shadow:shadow.canvas,hull:hull.canvas,sea:sea.canvas,wake:wake.canvas,trail:layer(1224,230),front:front.canvas,
      fog:cloud(random),haze:cloud(random),bolt:lightning(random),drops,crests};
  }

  function glow(g,x,y,rx,ry,color,a) {
    if(a<.002)return;
    g.save();g.translate(x,y);g.scale(rx,ry);
    const f=g.createRadialGradient(0,0,0,0,0,1);
    f.addColorStop(0,color);f.addColorStop(1,'transparent');
    g.fillStyle=f;g.globalAlpha*=clamp(a);g.fillRect(-1,-1,2,2);g.restore();
  }
  function ocean(g,art,t,w,h,line,beam){
    // Wind waves travel across the reflection in perspective, with
    // longer deep-water waves moving faster than the small capillary waves.
    const depth=h-line;
    for(const p of art.crests){
      const z=p.y*p.y, v=t*Math.sqrt(.24+p.l);
      const x=p.x*w+(5+42*z)*sin(p.a+v*.74);
      const y=line+depth*(.008+z*.99)+z*6*sin(p.a+v*1.65);
      const len=(3+p.l*30)*(.28+z)*(.75+.3*cos(p.a+v));
      const gold=Math.abs(x-w*.50)<(.04+.12*z)*h;
      g.globalAlpha=(.11+beam*.12)*(1+.94*sin(p.a+v*2.9))*(1-.7*z);
      g.strokeStyle=gold?'#ffe7a0':'#6ee7ef';g.lineWidth=.6+z*1.6;
      g.beginPath();g.moveTo(x-len,y+1.6*z);
      g.quadraticCurveTo(x,y-4*z,x+len,y);g.stroke();
    }
    g.globalAlpha=1;
  }

  function paintShip(g,art,t,light,mist,flash,dock) {
    const phase=art.phase()+(t-2.68)*PI/6;
    const lift=11.5*sin(phase*2)+2.8*sin(3*phase+.5);
    const pitch=.014*sin(phase*2-1.12)+.004*cos(3*phase);
    const surge=4.2*sin(2*phase+.7);
    const swell=(x)=> 491+.071*(x-190)+lift*.8+(x-675)*pitch*.78+
      4.1*sin(x*.016+4*phase)+1.9*cos(x*.039+7*phase);
    g.translate(675+surge,515+lift);g.rotate(pitch);
    g.globalAlpha=.88;
    g.drawImage(art.shadow,-495,-410);
    g.globalAlpha=light;
    g.drawImage(art.hull,-495,-410);
    g.globalCompositeOperation='lighter';
    glow(g,58,-367,20,20,'#ffd881',.41*light);
    glow(g,58,-367,4,4,'#fff6ca',light);
    glow(g,150,-82,62,37,'#ffca6a',.17*light);
    g.globalCompositeOperation='source-over';
    g.rotate(-pitch);g.translate(-675-surge,-515-lift);
    const trail=art.trail;
    trail.clearRect(0,0,1224,230);
    for(let x=0;x<1224;x+=8){
      const y=swell(x)-33-14*exp(-(((x-915)/83)**2));
      const sx=max(0,min(1230,x+11*sin(4*phase+x/142)));
      trail.globalAlpha=min(1,x/300,(1224-x)/95);
      trail.drawImage(art.wake,sx,0,8,112,x,Math.round(y)-414,8,112);
    }
    g.globalAlpha=mix(.23,.98,light);
    g.drawImage(trail.canvas,0,414);
    g.fillStyle='#fff1c8';
    for(const p of art.drops){
      const u=((art.clock??t)*p.v+p.time)%1, arch=4*u*(1-u);
      const x=p.x-u*p.range;
      const y=swell(x)-arch*p.height-(x<1000?11:2);
      g.globalAlpha=arch*.91*light;
      g.beginPath();g.arc(x,y,p.r*arch,0,PI*2);g.fill();
    }
    g.globalAlpha=clamp(.014+mist*.73+flash*.14)*(1-dock);
    g.drawImage(art.fog,-620-218*t,27,2940,662);
    g.globalAlpha=.84*mist*(1-dock);
    g.drawImage(art.haze,-896+194*t,100,2760,585);
    g.globalAlpha=1;
  }

  function frame(g,art,t,w,h,target,watch){
    const tall=clamp((1.28-w/h)/.68);
    const reveal=smooth(.26,1.21,t), light=smooth(.45,1.47,t);
    const mist=1-smooth(.25,1.43,t);
    // One distant flash with a lingering glow in the cloud, no strobe.
    const flash=watch?(watch.flash??0):smooth(.31,.39,t)*exp(-max(0,t-.39)*5.7);
    const dock=smooth(1.79,2.508,t);
    const dissolve=target ? smooth(2.09,2.65,t) : smooth(2.18,2.65,t);
    const zoom=1-.20*pow(max(0,1-t/2.15),2);
    const s0=watch ? watch.size/972 : min(w*(.63+.265*tall),h*1.12)/972*zoom;
    const s=target?mix(s0,target.width/2172,dock):s0;
    const cx=watch ? watch.x : mix(w*(.465+.038*smooth(0,2.35,t)),target?target.x+target.width*675/2172:w*.5,dock);
    const cy=watch ? watch.y : mix(h*(.69-.098*tall),target?target.y+target.height*515/724:h*.57,dock);
    const line=cy-84*s;
    g.clearRect(0,0,w,h);
    g.save();
    const skyW=max(w*1.04,h*1.775)*(1+.032*min(t,2));
    const skyX=(w-skyW)*.5+.012*h*(1-t);
    g.drawImage(art.sky,0,0,1672,586,skyX,0,skyW,line+1);
    g.drawImage(art.sky,0,586,1672,355,skyX,line,skyW,h-line);
    g.fillStyle='#001429';g.globalAlpha=.24-.145*reveal;g.fillRect(0,0,w,h);
    g.globalAlpha=1;
    ocean(g,art,watch ? watch.clock : t,w,h,line,flash);
    const bx=w*(.244+.042*tall), bh=min(h*.415,w*.555);
    g.globalCompositeOperation='lighter';
    glow(g,bx,line-bh*.78,bh*.88,bh*.52,'#75bfff',flash*.84);
    glow(g,bx,line-bh*.86,bh*.36,bh*.19,'#c6e7ff',flash*.95);
    glow(g,bx,line-bh*.32,bh*.25,bh*.82,'#9cbefa',flash*.52);
    glow(g,bx,line+bh*.08,bh*.08,bh*.29,'#86cdf4',flash*.52);
    if(flash>.008) {
      g.globalAlpha=pow(flash,.7);
      g.drawImage(art.bolt,bx-bh*.45,line-bh,bh*.87,bh);
    }
    g.globalAlpha=1;
    glow(g,w*.45,line-40*s,w*.4,236*s,'#ffb85d',.22*light);
    glow(g,cx,line-153*s,510*s,309*s,'#1ea6cd',.27*reveal);
    g.globalCompositeOperation='source-over';
    const fogWidth=max(1.7*w,1.6*h);
    g.globalAlpha=.13+.59*mist;
    g.drawImage(art.haze,(w-fogWidth)*.43-.06*t*w,line-.205*h,fogWidth,h*.33);
    g.globalAlpha=1;
    g.save();
    g.translate(cx,cy);g.scale(s,s);g.translate(-675,-515);
    glow(g,688,551,650,112,'#00101f',.9*reveal);
    g.globalAlpha=.89*light;
    g.drawImage(art.sea,0,451,2060,273);
    g.globalAlpha=1;
    g.restore();

    // A short crest of foam follows the bow, while the ship pitches as a rigid body.
    g.save();
    g.translate(cx,cy);g.scale(s,s);g.translate(-675,-515);
    paintShip(g,art,t,light,mist,flash,dock);
    g.restore();

    // Low foreground swells and their drifting spray, cut from the painted ocean.
    const swellW=max(w*1.43,h*1.13);
    g.globalAlpha=(.64+.21*light)*(1-dock);
    const swellH=min(h*.235,swellW*.13);
    g.drawImage(art.front,-swellW*.16-t*h*.049,cy+s*82+sin(t*3.1)*5,swellW,swellH);
    g.globalAlpha=.42*(1-dock);
    g.drawImage(art.front,-swellW*.45+t*h*.062,cy+s*100+swellH*.62+cos(t*2.6)*7,swellW*1.84,1.54*swellH);
    g.globalAlpha=1;
    const fade=g.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,'#00051988');fade.addColorStop(.34,'transparent');
    fade.addColorStop(.68,'transparent');fade.addColorStop(1,'#000b21cc');
    g.fillStyle=fade;g.fillRect(0,0,w,h);
    if(dissolve>0 && !target){
      g.globalCompositeOperation="destination-out";g.globalAlpha=dissolve;g.fillRect(0,0,w,h);
    }else if(dissolve>0){
      g.globalCompositeOperation='destination-in';
      const radius=Math.max(w,h)*1.46*(1-dissolve)+s*770;
      const f=g.createRadialGradient(cx,cy-138*s,0,cx,cy-138*s,radius);
      f.addColorStop(.44,'white');f.addColorStop(1,'transparent');
      g.globalAlpha=1-smooth(2.49,2.65,t);
      g.fillStyle=f;g.fillRect(0,0,w,h);
    }
    g.restore();
  }

  function playBoard() {
    if(playing||document.hidden)return;
    playing=true;
    const en=document.documentElement.lang==='en';
    const overlay=document.createElement('dialog'), canvas=document.createElement('canvas');
    const g=canvas.getContext('2d');
    if(!g||!overlay.showModal){playing=false;return}
    overlay.id='opening';overlay.setAttribute('aria-label',en?'Hanit opening':'פתיח חנית');
    canvas.setAttribute('aria-hidden','true');
    overlay.append(canvas);document.body.append(overlay);
    overlay.style.background="#021226";overlay.showModal();
    document.dispatchEvent(new Event('hanit-intro'));
    let raf,limit,done=false,start,scene,w,h,target;
    function finish(){
      if(done)return;
      done=true;playing=false;
      clearTimeout(limit);cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange',finish);
      still.removeEventListener('change',finish);
      window.removeEventListener('resize',resize);
      overlay.close();overlay.remove();
      canvas.width=canvas.height=1;
      document.dispatchEvent(new Event('hanit-intro'));
    }
    function resize(){
      w=overlay.clientWidth;h=overlay.clientHeight;
      const scale=min(devicePixelRatio,2.6,Math.sqrt(2100000/(w*h)));
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      g.imageSmoothingQuality='medium';
      const r=scene.canvas.getBoundingClientRect();
      target=r.width>0?r:null;
    }
    function tick(now){
      if(done)return;
      if(start===undefined)start=now;
      const t=(now-start)*.001;
      if(t>=2.68){finish();return}
      if(t===0)overlay.style.background="transparent";
      frame(g,scene,t,w,h,target);
      raf=requestAnimationFrame(tick);
    }
    overlay.oncancel=e=>{e.preventDefault();finish()};overlay.onclick=()=>finish();
    overlay.onkeydown=e=>e.stopPropagation();
    document.addEventListener('visibilitychange',finish);
    still.addEventListener('change',finish);
    limit=setTimeout(finish,1400);
    if(!art)art=prepare();
    art.then(result=>{
      if(done)return;
      scene=result;
      clearTimeout(limit);limit=setTimeout(finish,3550);
      window.addEventListener('resize',resize);
      resize();
      raf=requestAnimationFrame(tick);
    }).catch(()=>{art=null;finish()});
  }

  const login = true;
  const cinemaWide=matchMedia('(min-aspect-ratio:4/5) and (min-width:560px), (orientation:landscape) and (max-height:510px)');

  function playLogin(){
    const home=document.querySelector('.login-crest');
    if(!home||document.hidden||playing)return;
    const overlay=document.createElement('dialog');
    const light=document.createElement('canvas'),water=document.createElement('canvas');
    const g=light.getContext('2d'),sea=water.getContext('2d');
    if(!g||!sea||!overlay.showModal)return;
    const en=document.documentElement.lang==='en',body=document.body;
    const mark=document.createElement('span');
    mark.className='hanit-mark cinema-crest';mark.dataset.mark='opening';
    const image=home.querySelector('img').cloneNode(false);image.alt='';mark.append(image);
    overlay.id='opening';overlay.setAttribute('aria-label',en?'Hanit opening':'פתיח חנית');
    light.className='cinema-light';water.className='cinema-water';
    for(const el of [light,water,mark])el.setAttribute('aria-hidden','true');
    overlay.append(water,light,mark);body.append(overlay);
    overlay.showModal();body.classList.add('cinematic');playing=true;

    let w,h,start,raf,done=false,anchor,scene,last=-1,originalSize;
    const random=randomSequence(101);
    const dust=Array.from({length:190},()=>({
      x:random()-.5,y:random()-.5,r:random(),p:random()*6.28,s:random(),b:random()
    }));
    function resize(){
      w=overlay.clientWidth;h=overlay.clientHeight;
      const d=min(devicePixelRatio,2.25,Math.sqrt(1500000/(w*h)));
      for(const c of [light,water]){
        c.width=Math.round(w*d);c.height=Math.round(h*d);
        c.getContext('2d').setTransform(c.width/w,0,0,c.height/h,0,0);
      }
      anchor=home.getBoundingClientRect();originalSize=min(w*.905,h*.59,535);last=-1;
    }
    function finish(){
      if(done)return;
      done=true;playing=false;clearTimeout(limit);cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange',finish);
      window.removeEventListener('resize',resize);
      still.removeEventListener('change',finish);
      body.classList.remove('cinematic');
      for(const p of ['--titles','--rise','--enter','--lift'])body.style.removeProperty(p);
      overlay.close();overlay.remove();
      document.dispatchEvent(new Event('hanit-intro'));
    }
    function tick(now){
      if(done)return;
      if(start===undefined)start=now;
      const t=(now-start)/1000;
      if(t>3.58){finish();return}
      const reveal=smooth(1.43,2.73,t),v=smooth(1.47,3.06,t),move=smooth(0,1,v);
      const lift=smooth(1.52,2.99,t);
      const size=mix(originalSize*(1-.143*smooth(0,1.83,t)),anchor.width,move);
      const x=mix(w/2,anchor.x+anchor.width/2,lift);
      const y=mix(h*.478,anchor.y+anchor.height/2,lift)-10*sin(min(1,t/1.6)*PI);
      const energy=exp(-(((t-1.4)/.29)**2));
      mark.style.transform='translate3d('+(x-size/2)+'px,'+(y-size/2)+'px,0) scale('+(size/400)+')';
      mark.style.setProperty('--pulse',energy);
      mark.style.opacity=.74+.26*smooth(0,.42,t);
      const head=smooth(2.48,3.12,t),enter=smooth(2.93,3.56,t);
      if(login){
        body.style.setProperty('--titles',head);
        body.style.setProperty('--rise',(1-head)*12+'px');
        body.style.setProperty('--enter',enter);
        body.style.setProperty('--lift',(1-enter)*24+'px');
      }
      water.style.opacity=1-smooth(login?2.24:2.58,login?2.86:3.39,t);
      if(scene&&t>1.39&&t<(login?2.88:3.4)&&t-last>.028){
        last=t;
        const wide=cinemaWide.matches;
        const view={x:wide?w*.36:w*(.535-.035*v),y:h*(wide?.68:.604)+h*.04*(1-v),
          size:(wide?min(w*.57,h*1.12):min(w*.882,h*.61))*(1+.475*(1-v)),clock:t,
          flash:smooth(1.82,2.02,t)*exp(-max(0,t-2.02)*5.35)};
        scene.clock=t;scene.phase=()=>t*PI/6;
        frame(sea,scene,.35+reveal*1.29,w,h,null,view);
      }
      light.style.opacity=1-reveal;
      if(t<2.74){
        g.clearRect(0,0,w,h);g.save();g.globalCompositeOperation='lighter';
        const fade=1-move;
        glow(g,x,y,size*1.1,size*1.1,'#006193',.47*fade);
        glow(g,x,y,size*.72,size*.61,'#00ccdd',(.46+.51*energy)*fade);
        for(let j=0;j<30;j++){
          const a=j*PI/15+.022*t+.08*sin(j*17),r=size*(.02+.048*sin(73*j)**2);
          g.save();g.translate(x,y);g.rotate(a);g.globalAlpha=(.024+.037*cos(j*11+t)**2)*fade;
          const ray=g.createLinearGradient(0,0,size*1.5,0);
          ray.addColorStop(0,'#15ceff');ray.addColorStop(1,'#15ceff00');
          g.fillStyle=ray;g.beginPath();g.moveTo(0,0);g.lineTo(size*1.5,-r);g.lineTo(size*1.5,r);g.fill();g.restore();
        }
        for(const p of dust){
          const z=.6+p.r*1.8,scale=z/(1+1.6*v*z);
          const px=w/2+1.52*w*p.x*scale+7*sin(t+p.p),py=.48*h+h*p.y*scale-t*18*p.r-88*v;
          const a=(.24+.73*sin(p.p+t*1.6)**2)*fade,col=p.b>.62?'#ffcc78':'#7feeff';
          if(p.r>.78)glow(g,px,py,6*p.r,6*p.r,col,a*.4);
          g.globalAlpha=a;g.fillStyle=col;g.beginPath();g.arc(px,py,.28+.84*p.s*p.r,0,2*PI);g.fill();
        }
        g.restore();
      }
      raf=requestAnimationFrame(tick);
    }
    const limit=setTimeout(finish,4250);
    resize();window.addEventListener('resize',resize);
    overlay.oncancel=e=>{e.preventDefault();finish()};overlay.onclick=()=>finish();
    overlay.onkeydown=e=>e.stopPropagation();
    document.addEventListener('visibilitychange',finish);
    still.addEventListener('change',finish);
    document.dispatchEvent(new Event('hanit-intro'));
    if(!art)art=prepare();
    art.then(result=>{scene=result}).catch(()=>{art=null});
    tick(performance.now());
  }

  /** Mockup for Eldar: the storm-and-ship opening on the sign-in screen (instead of the emblem rising).
   *  The ship ends exactly where the calm sea behind the sign-in screen shows it, then the titles appear. */
  function playLoginShip(){
    const home=document.querySelector('#watch');
    if(!home||document.hidden||playing)return;
    playing=true;
    const en=document.documentElement.lang==='en',body=document.body;
    const overlay=document.createElement('dialog'), canvas=document.createElement('canvas');
    const g=canvas.getContext('2d');
    if(!g||!overlay.showModal){playing=false;return}
    overlay.id='opening';overlay.setAttribute('aria-label',en?'Hanit opening':'פתיח חנית');
    canvas.setAttribute('aria-hidden','true');
    overlay.append(canvas);body.append(overlay);
    overlay.style.background='#021226';overlay.showModal();
    body.classList.add('ship-intro');
    document.dispatchEvent(new Event('hanit-intro'));
    const wideQ=matchMedia('(min-aspect-ratio:4/5) and (min-width:560px), (orientation:landscape) and (max-height:510px)');
    let raf,limit,done=false,start,scene,w,h,view;
    function finish(){
      if(done)return;
      done=true;playing=false;clearTimeout(limit);cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange',finish);
      window.removeEventListener('resize',resize);
      overlay.close();overlay.remove();canvas.width=canvas.height=1;
      body.classList.remove('ship-intro');body.style.removeProperty('--ship-titles');
      document.dispatchEvent(new Event('hanit-intro'));
    }
    function resize(){
      w=overlay.clientWidth;h=overlay.clientHeight;
      const scale=min(devicePixelRatio,2.6,Math.sqrt(2100000/(w*h)));
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      g.imageSmoothingQuality='medium';
      const r=home.getBoundingClientRect(),cw=r.width||w,ch=r.height||h,x0=r.left||0,y0=r.top||0;
      view=wideQ.matches?{size:min(cw*.70,ch*1.14),x:x0+.397*cw,y:y0+.676*ch}:{size:min(cw*.88,ch*.615),x:x0+.5*cw,y:y0+.604*ch};
    }
    function tick(now){
      if(done)return;
      if(start===undefined)start=now;
      const t=(now-start)*.001;
      if(t>=2.3){finish();return}
      if(t===0)overlay.style.background='transparent';
      const st=min(t,1.62)+(t>1.62?.095*sin(.92*(t-1.62)):0);
      scene.clock=st;scene.phase=()=>st*PI/6;
      frame(g,scene,st,w,h,null,{...view,clock:st,flash:smooth(.31,.39,t)*exp(-max(0,t-.39)*5.7)});
      overlay.style.opacity=String(1-smooth(1.6,2.25,t));
      body.style.setProperty('--ship-titles',String(smooth(1.75,2.3,t)));
      raf=requestAnimationFrame(tick);
    }
    overlay.oncancel=e=>{e.preventDefault();finish()};overlay.onclick=()=>finish();
    overlay.onkeydown=e=>e.stopPropagation();
    document.addEventListener('visibilitychange',finish);
    limit=setTimeout(finish,1400);
    if(!art)art=prepare();
    art.then(result=>{
      if(done)return;
      scene=result;clearTimeout(limit);limit=setTimeout(finish,3300);
      window.addEventListener('resize',resize);resize();
      raf=requestAnimationFrame(tick);
    }).catch(()=>{art=null;finish()});
  }

  let watchArt;
  function startWatch(canvas){
    const g=canvas.getContext('2d');
    const wide=matchMedia('(min-aspect-ratio:4/5) and (min-width:560px), (orientation:landscape) and (max-height:510px)');
    let w,h,view,raf,previous=0,draw,clock=0,alive=true,ro;
    function fit(){
      w=canvas.clientWidth;h=canvas.clientHeight;
      if(!w||!h)return;
      const d=Math.min(devicePixelRatio,2.5,Math.sqrt(1500000/(w*h)));
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
      g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      g.imageSmoothingQuality='medium';
      view=wide.matches ? {size:Math.min(w*.70,h*1.14),x:.397*w,y:.676*h}
        : {size:Math.min(w*.88,h*.615),x:.5*w,y:.604*h};
      paint();
    }
    function paint(){ if(draw&&view)draw(g,w,h,{...view,clock}); }
    function tick(ms){
      if(ms-previous>=40){
        if(previous)clock+=Math.min(ms-previous,90)/1000;
        previous=ms;paint();
      }
      raf=requestAnimationFrame(tick);
    }
    function run(){
      cancelAnimationFrame(raf);previous=0;
      if(alive&&!document.hidden){ fit(); if(!still.matches)raf=requestAnimationFrame(tick); }
    }
    if(!g) return ()=>{};
    if(!art)art=prepare();
    watchArt=art.then(scene=>(g,w,h,view)=>{
      scene.clock=view.clock;
      scene.phase=()=>view.clock*PI/6;
      frame(g,scene,1.62+.095*sin(.92*view.clock),w,h,null,view);
    });
    watchArt.then(render=>{
      if(!alive)return;
      draw=render;
      ro=new ResizeObserver(fit);ro.observe(canvas);
      document.addEventListener('visibilitychange',run);
      still.addEventListener('change',run);
      wide.addEventListener('change',fit);
      run();
    }).catch(()=>{});
    return ()=>{alive=false;cancelAnimationFrame(raf);ro?.disconnect();document.removeEventListener('visibilitychange',run);still.removeEventListener('change',run);wide.removeEventListener('change',fit)};
  }

  return { playBoard, playLogin, playLoginShip, startWatch };
}

let api;
const get = () => (api ??= build());
/** Storm and ship sailing into the board's banner. */
export const playBoardOpening = () => get().playBoard();
/** The emblem rising on the sign-in screen. */
export const playLoginOpening = () => get().playLogin();
/** Mockup: the ship opening on the sign-in screen. */
export const playLoginShipOpening = () => get().playLoginShip();
/** Calm sea behind the sign-in screen; returns a stop function. */
export const startLoginWatch = (canvas: HTMLCanvasElement) => get().startWatch(canvas);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
