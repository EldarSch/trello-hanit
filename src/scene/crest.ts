// @ts-nocheck
/**
 * The animated "אח״י חנית" emblem (header, sign-in screen and its opening).
 * Each video frame holds the picture on the left half and its transparency on the right half;
 * a tiny WebGL step joins them. Videos are fetched once and kept by the service worker,
 * so phones download them only the first time. Ported from the "Hanit-19" design (mark.js).
 */
const still = matchMedia('(prefers-reduced-motion: reduce)');
const blobs = new Map<string, Promise<string>>();
const videoUrl = (size: string) => {
  if (!blobs.has(size))
    blobs.set(
      size,
      fetch('v19/crest-' + size + '.mp4')
        .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
        .then((b) => URL.createObjectURL(b)),
    );
  return blobs.get(size);
};

  function renderer(canvas, video) {
    const gl = canvas.getContext('webgl', {alpha:true, antialias:false, depth:false});
    if (!gl) {
      const ctx = canvas.getContext('2d');
      const buffer = document.createElement('canvas');
      buffer.width = video.videoWidth;
      buffer.height = video.videoHeight;
      const scratch = buffer.getContext('2d', {willReadFrequently:true});
      return () => {
        const w = buffer.width, h = buffer.height;
        scratch.drawImage(video,0,0);
        const frame = scratch.getImageData(0,0,w,h);
        const p = frame.data;
        for(let y=0;y<h;y++) {
          const end = (y*w+h)*4;
          for(let i=y*w*4;i<end;i+=4) p[i+3]=p[i+h*4];
        }
        ctx.putImageData(frame,0,0,0,0,h,h);
      };
    }
    const program = gl.createProgram();
    function add(type,source) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    add(gl.VERTEX_SHADER,`
      attribute vec2 pos;
      varying vec2 uv;
      void main(){
        gl_Position=vec4(pos,0.,1.);
        uv=vec2((pos.x+1.)*.25,(1.-pos.y)*.5);
      }`);
    add(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec2 uv;
      uniform sampler2D tex;
      void main(){
        float a=texture2D(tex,uv+vec2(.5,0.)).r;
        vec3 c=texture2D(tex,uv).rgb;
        gl_FragColor=vec4(c*a,a);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Shader unavailable');
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program,'pos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    const tex = gl.TEXTURE_2D;
    gl.bindTexture(tex,gl.createTexture());
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return () => {
      gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }


  const players = new Map();
  function player(size) {
    const video=document.createElement('video'), canvas=document.createElement('canvas');
    for(const node of [video,canvas]) node.setAttribute('aria-hidden','true');
    video.muted=video.defaultMuted=video.playsInline=video.loop=true;
    video.disablePictureInPicture=true;
    video.disableRemotePlayback=true;
    let host, draw, frame, failed=false, loaded=false;
    videoUrl(size).then(u=>{video.src=u;loaded=true;if(host){const h=host;host=null;start(h)}}).catch(()=>fail());
    const synced=!!video.requestVideoFrameCallback;
    function stop(){
      if(frame!=null){
        if(synced) video.cancelVideoFrameCallback(frame);
        else cancelAnimationFrame(frame);
      }
      frame=null;
      video.pause();
      host?.classList.remove('live');
      host=null;
    }
    function fail(){failed=true;stop()}
    function paint(){
      frame=null;
      if(!host || video.paused) return;
      if(video.readyState>=2){
        try {
          if(!draw){
            canvas.width=canvas.height=video.videoHeight;
            draw=renderer(canvas,video);
          }
          draw();
          host.classList.add('live');
        } catch { fail();return }
      }
      frame=synced?video.requestVideoFrameCallback(paint):requestAnimationFrame(paint);
    }
    video.addEventListener('playing',()=>{if(frame==null) paint()});
    video.addEventListener('error',fail);
    canvas.addEventListener('webglcontextlost',fail);
    function start(target){
      if(size==='opening' && !host && video.readyState>=1)video.currentTime=0;
      if(failed || (target===host && !video.paused)) return;
      host=target;
      if(!loaded) return;
      if(video.parentNode!==target) target.append(video,canvas);
      video.play().catch(()=>{if(video.paused && host===target)stop()});
    }
    return {stop,start};
  }

/** Pick which emblem plays now (at most one at a time). Safe to call often. */
export function syncCrest(){
  const opening=document.querySelector('.cinema-crest');
  const home=document.querySelector('.header-crest,.login-crest');
  const selected = document.hidden ? null : opening ? opening : still.matches ? null :
    document.querySelector('dialog.sheet[open]') ? null : home;
  const key=selected?.dataset.mark;
  for(const [size,p] of players) if(size!==key) p.stop();
  if(!key) return;
  if(!players.has(key)) players.set(key,player(key));
  players.get(key).start(selected);
}

document.addEventListener('visibilitychange',syncCrest);
document.addEventListener('hanit-intro',syncCrest);
document.addEventListener('hanit-sheet',()=>setTimeout(syncCrest));
document.addEventListener('pointerup',syncCrest,{passive:true});
still.addEventListener('change',syncCrest);
window.addEventListener('pageshow',syncCrest);
