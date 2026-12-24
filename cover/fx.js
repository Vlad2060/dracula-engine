/* The picture itself: everything is drawn by the graphics card, so a frame takes milliseconds.
   makeFx(canvas) -> { picture(img, mask, plate, box), card(canvas), draw(state) }
   Lengths inside the shaders are in "design pixels": the short side of the frame is always 1080. */
(function () {
  'use strict';
  const VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
  const HEAD = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;`;

  const SCENE = HEAD + `
uniform sampler2D noise,pic,plate,mask;
uniform vec2 V,I,shake;           // frame and picture size, design pixels / picture units
uniform float t,tt,b,l,S,hasFig,bright;
uniform vec4 box,soft;            // figure box in picture units; which picture edges must melt away
uniform vec3 c1,c2;
uniform vec4 amt;                 // fire, lines, stars, figure motion
uniform vec4 glow[6];uniform int nGlow;
vec3 scr(vec3 a,vec3 q){return 1.-(1.-clamp(a,0.,1.))*(1.-clamp(q,0.,1.));}
vec4 N(vec2 q){return texture(noise,q/512.);}
vec2 toPic(vec2 P,float s,vec2 d,float r){vec2 q=P-V*.5-d;float a=cos(r),k=sin(r);return vec2(a*q.x+k*q.y,-k*q.x+a*q.y)/s+I*.5;}
vec2 fromPic(vec2 q,float s,vec2 d,float r){q=(q-I*.5)*s;float a=cos(r),k=sin(r);return vec2(a*q.x-k*q.y,k*q.x+a*q.y)+V*.5+d;}
float field(vec2 q){q/=1.5;return N(vec2(q.x*.20+tt*7.+30.*sin(tt*.21),q.y*.24+tt*5.)).b+.55*N(vec2(q.x*.17-tt*6.+300.,q.y*.2+tt*4.+77.)).r;}
float seg(vec2 p,vec2 a,vec2 e){vec2 q=p-a,w=e-a;return length(q-w*clamp(dot(q,w)/dot(w,w),0.,1.));}
float starD(vec2 p,float r){p=abs(p);vec2 k=vec2(.212,.212)*r;return min(seg(p,vec2(0,1.45*r),k),seg(p,k,vec2(r,0)));}
vec3 ramp(float v,vec3 a){float m=max(a.r,max(a.g,a.b));vec3 w=mix(a/max(m,.01),vec3(1),.3);a=pow(a,vec3(1.+1.6*(1.-smoothstep(.1,.8,v))));
  return a*smoothstep(0.,.55,v)*1.05*min(1.,v*2.)+w*smoothstep(.55,1.,v)*.7;}
void main(){
  vec2 P=vec2(uv.x,1.-uv.y)*V;
  // ---- fire
  vec2 q=P/3.;
  float wx=N(vec2(q.x*.34+tt*14.,q.y*.34-tt*9.)).g,wy=N(vec2(q.x*.5-tt*11.+90.,q.y*.5+tt*7.+200.)).g;
  float f=N(vec2(q.x*.56+wx*150.+tt*5.,q.y*.94+wy*150.-tt*16.+t*4.)).g,f2=N(vec2(q.x*1.3+wy*210.-tt*6.,q.y*2.+wx*190.-tt*22.)).g;
  float rid=pow(clamp(1.-abs(f2-.5)*7.5,0.,1.),2.);
  f=clamp(clamp((f-.40)*2.4,0.,1.)*(.30+.95*rid)*(.42+.18*l+.36*b),0.,1.);
  vec2 cell=mod(floor(P/3.),2.);float ht=cell.x==cell.y?.8:1.;
  float two=smoothstep(.42,.58,N(P*.09+vec2(tt*3.,40.)).r);
  vec3 col=ramp(f*1.12,mix(c1,c2,two))*ht*amt.x;

  // ---- where the picture is; the background steps back behind it
  float s=S*(1.+.012*sin(t*.5)+.055*b),rt=.0096*sin(t*.38);
  vec2 sway=vec2(14.*sin(t*.55),8.*cos(t*.47)),M=toPic(P,s,shake-sway*.5,rt);
  vec2 e2=min(M,I-M)/(I*.09);vec2 es=smoothstep(0.,1.,e2);
  float edge=mix(1.,es.x,soft.x)*mix(1.,es.y,soft.y);
  vec2 far=smoothstep(-.02,.13,min(M,I-M)/I);float dim=1.-.7*mix(1.,far.x,soft.x)*mix(1.,far.y,soft.y)*mix(.62,1.,max(soft.x,soft.y));

  // ---- liquid contour lines: the harder the bass, the more rings
  float q0=field(P)*4.,gx=(field(P+vec2(5,0))-field(P-vec2(5,0)))*.4,gy=(field(P+vec2(0,5))-field(P-vec2(0,5)))*.4;
  float g=length(vec2(gx,gy))+.0015,ln=0.,gl=0.;
  for(int j=0;j<6;j++){float J=float(j),w=j==0?1.:clamp(5.*b-J+1.,0.,1.)*(.75-.09*J);if(w<=0.)break;
    float d=abs(fract(q0+J*.075+.5)-.5)/g,wd=j==0?2.+2.*b:2.;ln=max(ln,w*exp(-d*d/(wd*wd)));gl+=w*exp(-d/(16.+10.*b))*.3;}
  float sh=clamp((N(vec2(P.x*.2+tt*20.,P.y*.2)).a-.25)*2.2,.12,1.),pw=sh*(.6+.6*b+.2*l);
  ln=clamp(ln*pw,0.,1.);gl=gl*pw*(.35+.6*b);
  vec3 lit=clamp(c2*2.*ln+vec3(1)*clamp((ln-.45)*1.7,0.,1.)*.85,0.,1.);
  vec3 deco=(lit+c2*gl*.7)*amt.y;

  // ---- stars at the sides
  if(amt.z>0.){vec2 a0=V.x>V.y?vec2(215,300):vec2(170,V.y*.15),a1=V.x>V.y?vec2(V.x-198.,770):vec2(V.x-165.,V.y*.86);
    for(int k=0;k<2;k++){float ph=float(k)*.5,sg=k==0?1.:-1.,r0=k==0?150.:135.;
      vec2 ct=(k==0?a0:a1)+vec2(12.*sin(t*.5+ph),10.*cos(t*.43+ph));
      float a=sg*.16*sin(t*.4+ph*9.)+sg*.2;vec2 d=P-ct;if(length(d)>420.)continue;
      for(int j=0;j<4;j++){float u=fract(tt*.32+ph+float(j)/4.),r=r0*(.25+1.05*u)*(1.+.18*b),al=pow(sin(3.1416*u),.6)*(.75+.25*l);
        bool dot_=j==1||j==3;vec2 ce=floor(d/8.),w=dot_?(ce+.5)*8.:d;w=mat2(cos(a),-sin(a),sin(a),cos(a))*w;
        float D=starD(w,r),k2=dot_?step(D,4.5)*mod(ce.x+ce.y,2.):smoothstep(5.5,3.5,D);
        deco=scr(deco,c1*(k2*al+exp(-D/14.)*.16*al)*amt.z);}}}

  // ---- the picture, slowly melting
  float am=5.+16.*b;
  vec2 W=M+vec2(am*sin(M.y*.0065+tt*1.5)+am*.5*sin(M.y*.014-tt*2.1),am*.8*sin(M.x*.006+tt*1.3));
  vec2 pu=W/I;float in_=soft.x+soft.y>0.?step(0.,min(min(M.x,M.y),min(I.x-M.x,I.y-M.y))):1.;
  vec3 pl=texture(plate,clamp(pu,.001,.999)).rgb*edge*in_*(.92+.14*b*bright);
  col=scr(col*dim,pl);col=scr(col,deco*dim*(1.+.4*(1.-dim)));

  // ---- the figure in front: leans, its hair and clothes drift, the ground holds it
  float s2=s*(1.012+.022*b*hasFig),fh=max(box.w-box.y,1.),cx=(box.x+box.z)*.5,hw=max((box.z-box.x)*.5,1.);
  vec2 d2=shake+sway-vec2(0,4),F=toPic(P,s2,d2,rt*.6);
  if(hasFig>0.){
    float up=clamp((box.w-F.y)/fh,0.,1.),side=(F.x-cx)/hw;
    float lean=pow(up,1.6)*(15.*sin(t*.9)+10.*b*sin(t*2.2));
    float hair=smoothstep(.62,1.,up)*8.*sin(t*2.3+F.y*.014+F.x*.006);
    float br=6.*sin(t*1.7)*exp(-pow((up-.5)/.24,2.))*clamp(side*2.,-1.,1.);
    float cl=smoothstep(.6,.2,up)*smoothstep(.0,.3,up)*clamp(abs(side)*1.3,0.,1.)*(4.+7.*b)*sin(F.y*.011-t*3.2);
    vec2 G=F+vec2(-lean-hair-br-cl,up*4.*sin(t*1.7))*amt.w;vec2 gu=G/I;
    float ok=step(0.,min(min(gu.x,gu.y),min(1.-gu.x,1.-gu.y)));
    vec4 mk=texture(mask,gu);float a=smoothstep(.12,.88,mk.r)*ok,halo=clamp(mk.g-a,0.,1.)*ok;
    col=scr(col,mix(c1,c2,.25)*halo*halo*(.25+1.5*b));
    a*=mix(1.,es.x,soft.x*.8);
    col=mix(col,min(texture(pic,gu).rgb*(1.+.15*b*bright),1.),a);
  }
  // ---- flares the person put on eyes, jewels, letters
  for(int k=0;k<6;k++){if(k>=nGlow)break;float up=clamp((box.w-glow[k].y)/fh,0.,1.);
    vec2 at=glow[k].xy+vec2(pow(up,1.6)*(15.*sin(t*.9)+10.*b*sin(t*2.2))*hasFig*glow[k].z*amt.w,0),d=(P-fromPic(at,s2,d2,rt*.6))/4.;
    float w=.35+.35*l+1.1*b;d/=glow[k].w;
    float v=exp(-dot(d/vec2(12,8),d/vec2(12,8)))*.55*w+exp(-abs(d.y)/1.1-abs(d.x)/(16.+45.*b))*.8*w;
    vec3 fc=mix(c1/max(max(c1.r,c1.g),max(c1.b,.01)),vec3(1),.22);col+=fc*v+vec3(1)*max(0.,v-.8)*.6;}
  o=vec4(clamp(col,0.,1.),1);
}`;
  const DOTS_VS = `#version 300 es
in vec4 e;in float k;uniform float t,tt,b,scale;uniform vec2 V;out float br;
void main(){float z=.35+e.z,ph=fract(e.y+tt*.045*z+t*.02*z),x=fract(e.x+.03*sin(t*(.4+e.w)+k*9.)+tt*.006);
br=sin(3.1416*ph)*(.35+.65*abs(sin(t*2.3*e.w+k*20.)))*(.5+.6*b);
gl_Position=vec4(x*2.-1.,ph*2.-1.,0,1);gl_PointSize=max(2.,(5.+12.*z*k)*scale);}`;
  const DOTS_FS = `#version 300 es
precision highp float;in float br;out vec4 o;uniform vec3 c1;
void main(){float d=length(gl_PointCoord-.5)*2.,a=smoothstep(1.,.0,d);o=vec4((mix(c1,vec3(1),.35)*a*a+vec3(1)*smoothstep(.45,.0,d)*.35)*br,1);}`;
  const DOWN = HEAD + `uniform sampler2D a;uniform vec2 px;uniform float cut;
void main(){vec3 c=vec3(0);for(int i=0;i<4;i++)for(int j=0;j<4;j++)c+=texture(a,uv+(vec2(i,j)-1.5)*px).rgb;o=vec4(max(c/16.-cut,0.),1);}`;
  const BLUR = HEAD + `uniform sampler2D a;uniform vec2 d;uniform float s;
void main(){vec3 c=vec3(0);float w=0.;for(int i=-12;i<=12;i++){float x=float(i)*s/4.5,k=exp(-x*x/(2.*s*s));c+=texture(a,uv+d*x).rgb*k;w+=k;}o=vec4(c/w,1);}`;
  const POST = HEAD + `uniform sampler2D a,g1,g2,flat_,card;uniform vec2 V,R;uniform float t,b,h,c,bloom,open,end,off,rest,fringe,seedI;
vec2 zm(vec2 u,float k){vec2 m=vec2(.5,.53);return (u-m)/k+m;}
void main(){
  float k=(1.2+(9.*h+3.*c)*fringe)/V.x*2.,z=h*.045;vec2 uR=(uv-.5)/(1.+k)+.5,uB=(uv-.5)/(1.-k)+.5;uR=clamp(uR,.001,.999);uB=clamp(uB,.001,.999);
  vec3 col=vec3(texture(a,uR).r,texture(a,uv).g,texture(a,uB).b);
  if(z>.004){vec3 s=vec3(0);float r=fract(sin(dot(gl_FragCoord.xy+seedI,vec2(12.9898,78.233)))*43758.5);
    for(int i=0;i<8;i++){float q=1.+z*(float(i)+r)/8.;s+=vec3(texture(a,zm(uR,q)).r,texture(a,zm(uv,q)).g,texture(a,zm(uB,q)).b);}
    col=mix(col,s/8.,.55);}
  col+=(texture(g1,uv).rgb*(.45+.22*b)+texture(g2,uv).rgb*(.36+.24*b))*bloom;
  vec2 P=vec2(uv.x,1.-uv.y)*V,n=(P-V*.5)/(V*vec2(.62,.72));
  col=min(col,1.)*(1.-.62*pow(clamp(dot(n,n),0.,1.),1.5))*(mod(P.y,4.)<2.?1.:.93)*(1.+.12*h);
  col*=pow(clamp(open,0.,1.),1.5);
  if(end>0.){float u=smoothstep(0.,1.,min(1.,end/.6)),e=1.-min(1.,end/.8);
    col=mix(col,texture(flat_,uv).rgb*.42,u);
    vec4 k4=texture(card,vec2(uv.x+e*e*e*60./V.x,1.-uv.y));col=mix(col,k4.rgb/max(k4.a,.001),k4.a*u);}
  col*=clamp(rest/.8,0.,1.);
  o=vec4(clamp(col,0.,1.),1);}`;

  function noise() {            // four soft tileable noises, 512x512: big, mixed (fire), smooth (lines), middle
    let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, n = 512;
    const tile = cells => {
      const g = Float32Array.from({ length: cells * cells }, rnd), out = new Float32Array(n * n), at = (x, y) => g[((y + cells) % cells) * cells + (x + cells) % cells];
      const cub = (a, b, c, d, x) => b + .5 * x * (c - a + x * (2 * a - 5 * b + 4 * c - d + x * (3 * (b - c) + d - a)));
      for (let y = 0; y < n; y++) { const v = y * cells / n, j = Math.floor(v), fy = v - j;
        for (let x = 0; x < n; x++) { const u = x * cells / n, i = Math.floor(u), fx = u - i, r = [];
          for (let k = -1; k < 3; k++) r.push(cub(at(i - 1, j + k), at(i, j + k), at(i + 1, j + k), at(i + 2, j + k), fx));
          out[y * n + x] = cub(r[0], r[1], r[2], r[3], fy); } }
      return out;
    };
    const a = tile(4), b = tile(8), c = tile(16), d = tile(4), e = tile(8), px = new Float32Array(n * n * 4); let lo = 9, hi = -9;
    const m = a.map((v, i) => v * .55 + b[i] * .3 + c[i] * .15); for (const v of m) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < n * n; i++) { px[i * 4] = a[i]; px[i * 4 + 1] = (m[i] - lo) / (hi - lo); px[i * 4 + 2] = d[i] * .8 + e[i] * .2; px[i * 4 + 3] = b[i]; }
    return px;
  }

  window.makeFx = function (canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw Object.assign(new Error('webgl2'), { code: 'gl' });
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = (fs, vs = VS) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}; return { p, u: n => n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n)) }; };
    const scene = prog(SCENE), dots = prog(DOTS_FS, DOTS_VS), down = prog(DOWN), blur = prog(BLUR), post = prog(POST);
    const quad = gl.createVertexArray(), embers = gl.createVertexArray(), buf = (d, p, name, size, stride, off) => { const l = gl.getAttribLocation(p.p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, off); };
    gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (const p of [scene, down, blur, post]) buf(0, p, 'p', 2, 0, 0);
    let sd = 11; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296, COUNT = 150;
    gl.bindVertexArray(embers); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: COUNT * 5 }, rnd), gl.STATIC_DRAW);
    buf(0, dots, 'e', 4, 20, 0); buf(0, dots, 'k', 1, 20, 16);

    const tex = (wrap = gl.CLAMP_TO_EDGE) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    const nz = tex(gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 512, 512, 0, gl.RGBA, gl.FLOAT, noise());
    const T = { pic: tex(), plate: tex(), mask: tex(), card: tex() };
    for (const k in T) { gl.bindTexture(gl.TEXTURE_2D, T[k]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
    const put = (t, src, mip) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } };
    const targets = {};
    const target = (name, w, h) => { let r = targets[name]; if (r && r.w === w && r.h === h) return r; if (r) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); }
      r = targets[name] = { w, h, t: tex(), f: gl.createFramebuffer() }; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, r.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.t, 0); return r; };
    const use = (p, out, tx, un) => { gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, out ? out.w : canvas.width, out ? out.h : canvas.height);
      Object.entries(tx).forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(p.u(n), i); }); gl.activeTexture(gl.TEXTURE0);
      for (const n in un) { const v = un[n], u = p.u(n); typeof v === 'number' ? gl.uniform1f(u, v) : v.length === 2 ? gl.uniform2fv(u, v) : v.length === 3 ? gl.uniform3fv(u, v) : gl.uniform4fv(u, v); } };
    const full = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    let size = [2000, 2000], fig = [0, 0, 1, 1], has = 0, light = .3;

    return {
      gl,
      /* mask canvas: red = the figure, green = the same, widely blurred. box = the figure inside the picture, 0..1, or null */
      picture(pic, mask, plate, box) {
        const k = 2000 / Math.min(pic.width, pic.height); size = [pic.width * k, pic.height * k];
        put(T.pic, pic, true);
        // a picture that is already bright gets less glow, or a hit would burn it out to white
        const q = document.createElement('canvas'); q.width = q.height = 48; const g = q.getContext('2d'); g.drawImage(pic, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data; light = 0; for (let i = 0; i < d.length; i += 4) light += Math.max(0, Math.max(d[i], d[i + 1], d[i + 2]) / 255 - .27) / 2304;
        put(T.plate, plate, true); put(T.mask, mask); has = box ? 1 : 0; fig = box ? [box[0] * size[0], box[1] * size[1], box[2] * size[0], box[3] * size[1]] : [0, 0, ...size];
      },
      card(c) { put(T.card, c); },
      /* s: t, tt, b, l, c, h (sound), frame, c1, c2, fire, lines, stars, sparks, fringe, move, zoom, glows [[x,y,onFigure,size]], end, open, rest */
      draw(s) {
        const w = canvas.width, h = canvas.height, k = Math.min(w, h) / 1080, V = [w / k, h / k], j = s.h * 9 * s.l * s.shake;
        const kx = V[0] / size[0], ky = V[1] / size[1], fit = Math.max(Math.min(kx, ky) * 1.083, Math.max(kx, ky) * .5) * s.zoom, sx = size[0] * fit < V[0] * 1.03 ? 1 : 0, sy = size[1] * fit < V[1] * 1.03 ? 1 : 0;
        const A = target('scene', w, h), un = { V, I: size, shake: [j * Math.sin(s.frame * 2.4), j * Math.cos(s.frame * 3.1)], t: s.t, tt: s.tt, b: s.b, l: s.l, S: fit, bright: Math.min(1, .16 / (light + .01)), hasFig: has, box: fig, soft: [sx, sy, 0, 0], c1: s.c1, c2: s.c2, amt: [s.fire, s.lines, s.stars, s.move] };
        gl.disable(gl.BLEND);
        use(scene, A, { noise: nz, pic: T.pic, plate: T.plate, mask: T.mask }, un);
        gl.uniform1i(scene.u('nGlow'), s.glows.length); if (s.glows.length) gl.uniform4fv(scene.u('glow'), s.glows.flatMap(g => [g[0] * size[0], g[1] * size[1], g[2], g[3]]));
        full();
        if (s.sparks) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(dots, A, {}, { t: s.t, tt: s.tt, b: s.b, scale: k, V, c1: s.c1 }); gl.bindVertexArray(embers); gl.drawArrays(gl.POINTS, 0, COUNT); gl.disable(gl.BLEND); }
        const dw = Math.round(V[0] / 4), dh = Math.round(V[1] / 4), px = [1 / dw / 4, 1 / dh / 4];
        const soften = (n, src, sg, dd) => { const p = target(n + 'x', dw / dd | 0, dh / dd | 0), q = target(n, dw / dd | 0, dh / dd | 0); use(blur, p, { a: src }, { d: [1 / dw, 0], s: sg }); full(); use(blur, q, { a: p.t }, { d: [0, 1 / dh], s: sg }); full(); return q.t; };
        const D = target('down', dw, dh); use(down, D, { a: A.t }, { px, cut: .27 }); full();
        const g1 = soften('g1', D.t, 5, 1), g2 = soften('g2', D.t, 20, 2);
        let flat = g1; if (s.end > 0) { const F = target('flat0', dw, dh); use(down, F, { a: A.t }, { px, cut: 0 }); full(); flat = soften('flat', F.t, .5 + 3.2 * Math.min(1, s.end / .6), 1); }
        use(post, null, { a: A.t, g1, g2, flat_: flat, card: T.card }, { V, bloom: Math.max(.3, Math.min(1.1, .24 / (light + .01))), t: s.t, b: s.b, h: s.h, c: s.c, open: s.open, end: s.end, rest: s.rest, fringe: s.fringe, seedI: s.frame % 97 }); full();
      }
    };
  };
})();
