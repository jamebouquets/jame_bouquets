import { useEffect, useRef } from 'react';

// Wrap the front photograph around a rounded profile. Each horizontal slice
// follows the wrapper or flower head rather than rotating a rectangular card.
const vertex = `
attribute vec2 position;
varying vec2 uv;
void main(){
  uv = vec2(position.x * .5 + .5, .5 - position.y * .5);
  gl_Position = vec4(position, 0., 1.);
}`;
const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D photo;
uniform sampler2D profile;
uniform float angle;
void main(){
  vec4 row = texture2D(profile, vec2(.5,uv.y));
  float radius = max((row.g-row.r)*.5,.001);
  float center = (row.g+row.r)*.5;
  float widthScale = sqrt(cos(angle)*cos(angle) + .83*sin(angle)*sin(angle));
  float x = (uv.x-center)/(radius*widthScale);
  if(abs(x)>1. || row.a<.5) discard;
  float facing = asin(clamp(x,-1.,1.));
  float source = facing-angle;
  vec2 sampleAt = vec2(center+radius*sin(source),uv.y);
  vec4 color = texture2D(photo,sampleAt);
  float light = 1.+.09*(cos(facing+.6)-cos(source+.6));
  gl_FragColor = vec4(color.rgb*light,color.a);
}`;

export default function BouquetTurntable({src,alt}:{src:string;alt:string}) {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const imageRef=useRef<HTMLImageElement>(null);
  useEffect(()=>{
    const canvas=canvasRef.current, image=imageRef.current;
    if(!canvas||!image)return;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0, visible=false, disposed=false;
    let gl:WebGLRenderingContext|null=null;
    let draw:((angle:number)=>void)|undefined;
    let elapsed=0, last=0;
    const tick=(time:number)=>{
      frame=0;
      if(!draw||!visible||document.hidden||motion.matches)return;
      if(last)elapsed+=Math.min(time-last,100);
      last=time;
      draw(elapsed*Math.PI*2/26000);
      canvas.style.opacity='1';
      image.style.opacity='0';
      frame=requestAnimationFrame(tick);
    };
    const sync=()=>{
      cancelAnimationFrame(frame); last=0;
      if(motion.matches){canvas.style.opacity='0';image.style.opacity='1';}
      if(draw&&visible&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(tick);
    };
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
    observer.observe(canvas);
    const init=async()=>{
      try {
        await image.decode();
        if(disposed)return;
        const w=image.naturalWidth,h=image.naturalHeight;
        const buffer=document.createElement('canvas');buffer.width=w;buffer.height=h;
        const ctx=buffer.getContext('2d');if(!ctx)return;
        ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,w,h).data, rows=new Uint8Array(h*4);
        for(let y=0;y<h;y++){
          let left=w,right=-1;
          for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>24){left=Math.min(left,x);right=x;}
          if(right>=left)rows.set([Math.floor(255*left/w),Math.ceil(255*(right+1)/w),0,255],y*4);
        }
        canvas.width=w;canvas.height=h;
        const gpu=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,depth:false,antialias:false});if(!gpu)return;
        gl=gpu;
        const program=gpu.createProgram();if(!program)return;
        for(const [type,source] of [[gpu.VERTEX_SHADER,vertex],[gpu.FRAGMENT_SHADER,fragment]] as const){
          const shader=gpu.createShader(type);if(!shader)return;
          gpu.shaderSource(shader,source);gpu.compileShader(shader);gpu.attachShader(program,shader);gpu.deleteShader(shader);
        }
        gpu.linkProgram(program);if(!gpu.getProgramParameter(program,gpu.LINK_STATUS))return;
        gpu.useProgram(program);gpu.bindBuffer(gpu.ARRAY_BUFFER,gpu.createBuffer());
        gpu.bufferData(gpu.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gpu.STATIC_DRAW);
        const pos=gpu.getAttribLocation(program,'position');gpu.enableVertexAttribArray(pos);gpu.vertexAttribPointer(pos,2,gpu.FLOAT,false,0,0);
        for(const [unit,name] of ['photo','profile'].entries()){
          gpu.activeTexture(gpu.TEXTURE0+unit);gpu.bindTexture(gpu.TEXTURE_2D,gpu.createTexture());
          for(const axis of [gpu.TEXTURE_WRAP_S,gpu.TEXTURE_WRAP_T])gpu.texParameteri(gpu.TEXTURE_2D,axis,gpu.CLAMP_TO_EDGE);
          for(const filter of [gpu.TEXTURE_MIN_FILTER,gpu.TEXTURE_MAG_FILTER])gpu.texParameteri(gpu.TEXTURE_2D,filter,gpu.LINEAR);
          if(unit===0)gpu.texImage2D(gpu.TEXTURE_2D,0,gpu.RGBA,gpu.RGBA,gpu.UNSIGNED_BYTE,image);
          else gpu.texImage2D(gpu.TEXTURE_2D,0,gpu.RGBA,1,h,0,gpu.RGBA,gpu.UNSIGNED_BYTE,rows);
          gpu.uniform1i(gpu.getUniformLocation(program,name),unit);
        }
        const angle=gpu.getUniformLocation(program,'angle');
        draw=value=>{gpu.clear(gpu.COLOR_BUFFER_BIT);gpu.uniform1f(angle,value);gpu.drawArrays(gpu.TRIANGLE_STRIP,0,4);};
        sync();
      }catch{/* The original photograph remains visible when rendering is unavailable. */}
    };
    const lost=(e:Event)=>{e.preventDefault();draw=undefined;canvas.style.opacity='0';image.style.opacity='1';sync();};
    canvas.addEventListener('webglcontextlost',lost);
    void init();motion.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
    return ()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();motion.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);canvas.removeEventListener('webglcontextlost',lost);image.style.opacity='1';canvas.style.opacity='0';gl?.getExtension('WEBGL_lose_context')?.loseContext();};
  },[src]);
  return <><img ref={imageRef} src={src} alt={alt} fetchPriority="high"/><canvas ref={canvasRef} aria-hidden="true" className="bouquet-turntable"/></>;
}
