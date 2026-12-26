// GLSL of the page. Order of a frame: shadow map, solid parts, see-through parts,
// ambient occlusion with blur, glow, and the final composite with the floor.

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;
`;
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

// State texture, one column per part. Row 0: length colour (-1 short .. 1 long), activity, alpha, kind.
// Row 1: selected, tendon highlight, swelling in metres, has a slide row. Then BINS rows... see SL (slide texture).
const DEFORM = `
layout(location=0) in vec3 pos;layout(location=1) in vec4 nor;layout(location=2) in uvec4 joint;layout(location=3) in vec4 weight;
layout(location=4) in vec4 fibre;layout(location=5) in float along;layout(location=6) in uint part;
uniform mat4 VP;uniform sampler2D ST,JT,SL;uniform float cartUp;
vec4 st,st2;
vec3 deform(out vec3 n){
 int id=int(part);st=texelFetch(ST,ivec2(id,0),0);st2=texelFetch(ST,ivec2(id,1),0);
 vec4 a=vec4(0),b=vec4(0),c=vec4(0);
 for(int k=0;k<4;k++){float w=weight[k];if(w>0.){int j=int(joint[k])*3;a+=w*texelFetch(JT,ivec2(j,0),0);b+=w*texelFetch(JT,ivec2(j+1,0),0);c+=w*texelFetch(JT,ivec2(j+2,0),0);}}
 vec4 p=vec4(pos,1);vec3 q=vec3(dot(a,p),dot(b,p),dot(c,p));
 n=normalize(vec3(dot(a.xyz,nor.xyz),dot(b.xyz,nor.xyz),dot(c.xyz,nor.xyz)));
 int kind=int(st.w+.5);
 if(kind==0){float f=clamp(along*32.-.5,0.,31.);int i=min(int(f),30);vec4 u=mix(texelFetch(SL,ivec2(i,id),0),texelFetch(SL,ivec2(i+1,id),0),f-float(i));
  q+=u.xyz*clamp(min(along,1.-along)/.06,0.,1.)+n*u.w*st2.z;}
 else if(kind==1)q+=n*max(nor.w,0.)*cartUp;
 return q;}
`;
const NONE = 'gl_Position=vec4(2,2,2,1);';

export const MESH_VS = ghost => `${HEAD}${DEFORM}
out vec3 wp,wn,rp,fb;out float al,tn;flat out vec4 vst,vst2;flat out int vid;
void main(){vec3 n;vec3 p=deform(n);wp=p;wn=n;rp=pos;fb=fibre.xyz;al=fibre.w;tn=nor.w;vst=st;vst2=st2;vid=int(part);gl_Position=VP*vec4(p,1);
 ${ghost ? '' : `if(st.z<.97)${NONE}`}}`;

export const MESH_FS = ghost => `${HEAD}${ghost ? '#define GHOST\n' : ''}
in vec3 wp,wn,rp,fb;in float al,tn;flat in vec4 vst,vst2;flat in int vid;
uniform vec3 eye,Lk;uniform mat4 SM;uniform sampler2DShadow SH;uniform sampler2D OD;uniform float cartOn,shadowOn,fibScale,alongScale;
layout(location=0) out vec4 oD;
#ifndef GHOST
layout(location=1) out vec4 oA;layout(location=2) out vec4 oN;
#endif
${NOISE}
float shadow(vec3 p,vec3 n){if(shadowOn<.5)return 1.;vec4 q=SM*vec4(p+n*.004,1);vec3 c=q.xyz*.5+.5;if(any(greaterThan(abs(q.xyz),vec3(1))))return 1.;float s=0.;float a=h31(vec3(gl_FragCoord.xy,1.))*6.283;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
 for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.);float t=float(i)*2.39996;s+=texture(SH,vec3(c.xy+R*vec2(cos(t),sin(t))*r*.0045,c.z-.0014));}return s/8.;}
void main(){
 vec4 st=vst,st2=vst2;
 if(st.z<.004)discard;
#ifdef GHOST
 if(gl_FragCoord.z>texelFetch(OD,ivec2(gl_FragCoord.xy),0).r-1e-6)discard;
#endif
 vec3 V=normalize(eye-wp);vec3 n=normalize(wn);if(dot(n,V)<0.)n=normalize(n-1.02*dot(n,V)*V);
 int k=int(st.w+.5);vec3 alb;float rough,spec,sss;float h=0.;float bump=0.;
 float px=length(fwidth(rp));float ct=max(tn,0.);
 if(k==0||k==3){
  vec3 f=fb*fibScale;float l=al*alongScale;
  float f1=vn(vec3(f.xy*900.,l*22.)+f.z*700.),f2=vn(vec3(f.yz*2600.,l*30.)+f.x*2100.),f3=vn(vec3(f*330.+l*6.));
  float a2=smoothstep(.00042,.00012,px),a1=smoothstep(.0016,.0004,px);
  h=(f1-.5)*a1*.65+(f2-.5)*a2*.45+(f3-.5)*.5;
  float t=(k==3)?1.:clamp(ct+(f1-.5)*.5*smoothstep(.02,.3,ct)*smoothstep(1.,.7,ct),0.,1.);t=smoothstep(.15,.85,t);
  vec3 mus=mix(vec3(.115,.012,.010),vec3(.36,.058,.042),clamp(.5+h*.95,0.,1.));
  vec3 hot=mix(vec3(.50,.022,.004),vec3(.95,.20,.045),clamp(.45+h,0.,1.));
  vec3 cold=mix(vec3(.012,.065,.28),vec3(.08,.30,.72),clamp(.45+h,0.,1.));
  float v=st.x;mus=v<0.?mix(mus,hot,clamp(-v,0.,1.)*.88):mix(mus,cold,clamp(v,0.,1.)*.82);
  vec3 td=mix(vec3(.42,.36,.27),vec3(.78,.73,.62),clamp(.55+h*.9,0.,1.));td=mix(td,vec3(.98,.80,.42),st2.y*.55);
  alb=mix(mus,td,t);rough=mix(.40,.30,t);spec=mix(.045,.06,t);sss=mix(.5,.35,t);bump=.00055*(1.-.4*t);
 }else if(k==1||k==4){
  float a=vn(rp*170.),b=vn(rp*620.),c=vn(rp*45.);h=(a-.5)*.5+(b-.5)*.5*smoothstep(.0016,.0004,px);
  alb=mix(vec3(.50,.40,.27),vec3(.74,.66,.52),clamp(.55+h*.6+(c-.5)*.5,0.,1.));rough=.5;spec=.035;sss=.25;bump=.0003;
  if(k==4){alb=vec3(.88,.85,.76);rough=.2;bump=0.;}
  float q=smoothstep(.25,.6,ct)*cartOn;alb=mix(alb,vec3(.26,.60,.76),q);rough=mix(rough,.16,q);spec=mix(spec,.07,q);bump*=1.-q;
 }else if(k==2){alb=vec3(.36,.64,.76)*(.92+.16*vn(rp*120.));rough=.22;spec=.06;sss=.5;}
 else{alb=mix(vec3(.80,.78,.74),vec3(.16,.085,.04),smoothstep(.885,.90,ct));alb=mix(alb,vec3(.008),smoothstep(.975,.98,ct));rough=.08;spec=.06;sss=.2;}
 if(bump>0.){vec3 dx=dFdx(wp),dy=dFdy(wp);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 g=sign(det)*(dFdx(h*bump)*r1+dFdy(h*bump)*r2);vec3 m=abs(det)*n-g;if(dot(m,m)>0.)n=normalize(m);}
#ifdef GHOST
 float sh=1.;
#else
 float sh=shadow(wp,normalize(wn));
#endif
 vec3 D=vec3(0),S=vec3(0);
 vec3 Ls[3]=vec3[3](Lk,normalize(vec3(-Lk.x*1.1,.25,-.75*Lk.z)),normalize(vec3(Lk.x*.8,.55,-Lk.z)));
 vec3 Lc[3]=vec3[3](vec3(1.,.93,.84)*3.3,vec3(.45,.62,1.)*2.3,vec3(1.,.62,.45)*1.25);
 for(int i=0;i<3;i++){vec3 L=Ls[i];float nl=dot(n,L);float w=sss*.5;vec3 wr=clamp((vec3(nl)+vec3(w,w*.35,w*.25))/(1.+w),0.,1.);float s=i==0?sh:1.;
  vec3 H=normalize(L+V);float nh=max(dot(n,H),0.),a=rough*rough;float dd=a*a/(3.1416*pow(nh*nh*(a*a-1.)+1.,2.));float vh=max(dot(V,H),0.);float F=spec+(1.-spec)*pow(1.-vh,5.);
  D+=alb*wr*Lc[i]*s/3.1416*1.35;S+=Lc[i]*dd*F*.25/max(.15,max(dot(n,V),.0)+.1)*max(nl,0.)*s;}
 float up=n.y*.5+.5;vec3 amb=mix(vec3(.07,.05,.055),vec3(.21,.25,.33),up);
 float fr=pow(1.-max(dot(n,V),0.),4.);
 vec3 R=reflect(-V,n);vec3 env=mix(vec3(.02,.03,.05),vec3(.55,.65,.8),smoothstep(-.1,.9,R.y))*(.04+.35*fr)*(1.-rough);
 vec3 em=vec3(0);if(k==0&&st.y>0.)em=alb*st.y*(1.-ct)*.30;
 em+=st2.x*(alb*.35+vec3(1.,.72,.36)*pow(1.-abs(dot(normalize(wn),V)),2.5)*1.1);
 vec3 c=D+S+em;vec3 A=alb*amb*1.15+env;
#ifdef GHOST
 float e=1.-abs(dot(normalize(wn),V));float g=mix(.06+.62*pow(e,2.4),1.,smoothstep(.35,1.,st.z))*smoothstep(0.,.35,st.z);oD=vec4((c+A)*g,g);
#else
 oD=vec4(c,1);oA=vec4(A,1);oN=vec4(n*.5+.5,1);
#endif
}`;

export const SHADOW_VS = `${HEAD}${DEFORM}
void main(){vec3 n;vec3 p=deform(n);gl_Position=VP*vec4(p,1);if(st.z<.97)${NONE}}`;
export const SHADOW_FS = `${HEAD}void main(){}`;

export const PICK_VS = `${HEAD}${DEFORM}
flat out int vid;void main(){vec3 n;vec3 p=deform(n);vid=int(part);gl_Position=VP*vec4(p,1);if(st.z<.97)${NONE}}`;
export const PICK_FS = `${HEAD}flat in int vid;out vec4 o;void main(){o=vec4(float(vid&255)/255.,float(vid>>8)/255.,1,1);}`;

export const QUAD_VS = `${HEAD}out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;

export const AO_FS = `${HEAD}
in vec2 uv;out vec4 o;uniform sampler2D D,Nn;uniform mat4 iVP,VP;uniform float rad;
float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 W(vec2 u){vec4 q=iVP*vec4(vec3(u,texture(D,u).r)*2.-1.,1);return q.xyz/q.w;}
void main(){float d=texture(D,uv).r;if(d>=1.){o=vec4(1);return;}vec3 p=W(uv),n=normalize(texture(Nn,uv).xyz*2.-1.);float a=h(gl_FragCoord.xy)*6.283,s=0.;
 vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),b=cross(n,t);
 for(int i=0;i<12;i++){float r=(float(i)+.5)/12.;float f=float(i)*2.39996+a;float z=sqrt(1.-r*.92);vec3 v=(t*cos(f)+b*sin(f))*sqrt(r*.92)+n*z;float l=rad*mix(.12,1.,fract(float(i)*.618+a));
  vec3 q=p+n*rad*.03+v*l;vec4 c=VP*vec4(q,1);vec2 u=c.xy/c.w*.5+.5;float z0=c.z/c.w*.5+.5;float dd=texture(D,u).r;if(dd<z0-1e-6){vec3 w=W(u);s+=smoothstep(rad*2.5,rad*.6,length(w-p));}}
 o=vec4(pow(clamp(1.-s/12.,0.,1.),1.5));}`;

export const BLUR_FS = `${HEAD}in vec2 uv;out vec4 o;uniform sampler2D T;uniform vec2 d;void main(){vec4 s=vec4(0);float w=0.;for(int i=-4;i<=4;i++){float g=exp(-float(i*i)/9.);s+=texture(T,uv+d*float(i))*g;w+=g;}o=s/w;}`;
export const GLOW_FS = `${HEAD}in vec2 uv;out vec4 o;uniform sampler2D T;void main(){vec3 c=texture(T,uv).rgb;float m=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(.9,2.2,m),1);}`;

export const FINAL_FS = `${HEAD}
in vec2 uv;out vec4 o;uniform sampler2D C,A,D,O,G,B;uniform mat4 iVP,SM;uniform vec3 eye;uniform vec2 aspect;uniform sampler2DShadow SH;uniform float floorOn,shift,bloom,shadowOn;
${NOISE}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec4 q=iVP*vec4(uv*2.-1.,1,1);vec3 rd=normalize(q.xyz/q.w-eye);float d=texture(D,uv).r;
 vec2 m=(uv-.5)*aspect;float g=length(m);
 vec3 bg=mix(vec3(.030,.045,.074),vec3(.005,.008,.015),smoothstep(0.,1.1,g));
 bg+=vec3(.004,.030,.036)*exp(-dot(uv-vec2(.10,.85),uv-vec2(.10,.85))*7.)+vec3(.038,.011,.008)*exp(-dot(uv-vec2(.92,.72),uv-vec2(.92,.72))*8.)+vec3(.008,.010,.030)*exp(-dot(uv-vec2(.5,.02),uv-vec2(.5,.02))*6.);
 if(floorOn>0.&&rd.y<-1e-4){float t=-eye.y/rd.y;vec3 p=eye+rd*t;float r=length(p.xz);float s=8.;if(shadowOn>.5){s=0.;for(int i=0;i<8;i++){float a=float(i)*2.39996+h31(vec3(gl_FragCoord.xy,2.))*6.283;vec4 c=SM*vec4(p,1);vec3 e=c.xyz*.5+.5;s+=any(greaterThan(abs(c.xyz),vec3(1)))?1.:texture(SH,vec3(e.xy+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/8.)*.012,e.z-.002));}}s/=8.;
  vec2 gp=vec2(p.x,p.z+shift)*2.;vec2 w=fwidth(vec2(p.x,p.z)*2.)*1.2;vec2 l=smoothstep(w,vec2(0),abs(fract(gp-.5)-.5));float ln=max(l.x,l.y)*.35*exp(-r*.55);
  vec3 fl=vec3(.050,.068,.10)*exp(-r*r*.30)*(.2+.8*s)+vec3(.12,.22,.33)*ln*(.4+.6*s)*.35;bg=mix(bg,bg*.8+fl,floorOn*smoothstep(0.,-.12,rd.y));}
 vec3 c=bg;float ao=texture(O,uv).r;if(d<1.)c=(texture(C,uv).rgb+texture(A,uv).rgb*ao)*mix(1.,ao,.35);
 vec4 gc=texture(G,uv);c=c*(1.-gc.a)+gc.rgb;
 c+=texture(B,uv).rgb*bloom;c*=1.-.25*smoothstep(.7,1.6,g);c=aces(c*.92);c=pow(c,vec3(1./2.2));c+=(h31(vec3(gl_FragCoord.xy,3.))-.5)/255.;o=vec4(c,1);}`;
