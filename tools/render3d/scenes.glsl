// Scene geometry (signed distance functions). SCENE is defined by the page.
// material ids
#define CRIM 1.
#define FACE 2.
#define ROSE 3.
#define CARB 4.
#define ENAM 5.
#define STEE 6.
#define DARK 7.
#define GLOW 8.
#define GLAS 9.
#define DROP 10.
#define COPP 11.
#define GOLD 12.
#define SLAT 13.
#define WHIT 14.
#define FLAM 15.
#define LCD_ 16.
#define LIQ_ 17.
#define GREY 18.

float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){return vec3(h13(p+1.7),h13(p+19.3),h13(p+43.1));}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cy(vec3 p,float r,float h,float k){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h)+k;return min(max(d.x,d.y),0.)+length(max(d,0.))-k;}
float cx(vec3 p,float r,float h,float k){return cy(p.yxz,r,h,k);}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,c=b-a;return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.))-r;}
float cone(vec3 p,float h,float r1,float r2){vec2 q=vec2(length(p.xz),p.y),k1=vec2(r2,h),k2=vec2(r2-r1,2.*h);
 vec2 ca=vec2(q.x-min(q.x,(q.y<0.)?r1:r2),abs(q.y)-h),cb=q-k1+k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.,1.);
 return ((cb.x<0.&&ca.y<0.)?-1.:1.)*sqrt(min(dot(ca,ca),dot(cb,cb)));}
void U(inout vec2 r,float d,float m){if(d<r.x)r=vec2(d,m);}

float oct_(vec3 p){return max(max(-p.x,-p.y),-p.z);}      // <0 inside the removed corner
void shell(inout vec2 r,vec3 p,float ro,float ri,float m){
 float n=(vn(p*17.)-.5)*.022, L=length(p), d=max(max(L-ro-n,ri-L),-oct_(p));
 U(r,d*.8,(oct_(p)>-.006&&oct_(p)<.006&&L<ro-.004&&L>ri+.004)?FACE:m);}
// ions / nanocrystals on a jittered grid, inside radius R
vec2 grains(vec3 p,float s,float r,float R,float jit){vec2 b=vec2(1e3,0.);vec3 i=floor(p/s);
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 c=i+vec3(x,y,z),h=h33(c),q=(c+.5+(h-.5)*jit)*s;
  if(length(q)>R)continue; float d=length(p-q)-r*(.75+.5*h.x); if(d<b.x)b=vec2(d,h.y);}
 b.x=min(b.x,s*.6);return b;}

vec2 map(vec3 p){vec2 r=vec2(1e3,0.);
#if SCENE==1
 shell(r,p,1.,.83,CRIM);
#elif SCENE==2
 shell(r,p,1.,.85,CRIM); U(r,(length(p)-.5-(vn(p*17.)-.5)*.022)*.8,ROSE);
#elif SCENE==3
 shell(r,p,1.,.89,CRIM); shell(r,p,.73,.63,ROSE); U(r,(length(p)-.36-(vn(p*17.)-.5)*.02)*.8,CRIM);
#elif SCENE==4
 {float L=length(p),o=-oct_(p),d=max(L-1.,o); const float a=.66; vec3 q=p+.165;
  float s=1e3; for(int i=0;i<4;i++){vec3 k=i==0?vec3(0):i==1?vec3(.5,.5,0):i==2?vec3(.5,0,.5):vec3(0,.5,.5);vec3 g=q/a+k;s=min(s,length((g-floor(g)-.5)*a));}
  float w=.222-s; d=max(d,w); U(r,d*.9,(abs(o)<.006&&L<.996)?FACE:CRIM);}
#elif SCENE==5
 {float L=length(p),o=-oct_(p); vec2 g=grains(p,.235,.078,.99,.75); float m=max(L-1.+(vn(p*9.)-.5)*.03,o);
  U(r,m*.85,CARB); U(r,max(g.x,o)*.9,CRIM); if(abs(o)<.006&&g.x<.002)r.y=CRIM;}
#elif SCENE==6
 {vec2 g=grains(p,.27,.062,.86,.85); U(r,g.x*.9,g.y<.34?CRIM:g.y<.67?GOLD:SLAT); U(r,abs(length(p)-1.)-.004,DROP);}
#elif SCENE==7
 {float L=length(p),o=-oct_(p); vec2 g=grains(p,.2,.062,.60,.8); U(r,g.x*.9,g.y<.34?CRIM:g.y<.67?GOLD:SLAT);
  float n=(vn(p*17.)-.5)*.03; U(r,max(max(L-.84-n,.70-L-n),o)*.8,(abs(o)<.006&&L<.835&&L>.705)?FACE:CRIM);
  U(r,abs(L-.66)-.004,DROP);}
#elif SCENE==11      // spray pyrolysis: nebulizer - tube furnace - collector
 {vec3 q=p-vec3(0,.82,0); U(r,box(q,vec3(3.35,.045,.78),.02),DARK); q=vec3(abs(p.x)-3.1,p.y-.4,abs(p.z)-.62); U(r,box(q,vec3(.05,.42,.05),.01),STEE);
  U(r,box(p-vec3(0,.2,0),vec3(3.1,.025,.6),.01),STEE);
  // ultrasonic nebulizer
  vec3 a=p-vec3(-2.55,0,0); U(r,cy(a-vec3(0,1.12,0),.46,.26,.03),STEE); U(r,cy(a-vec3(0,1.02,0),.475,.05,.01),CRIM);
  U(r,cone(a-vec3(0,1.52,0),.14,.42,.15),STEE); U(r,box(a-vec3(-.1,.92,.5),vec3(.2,.06,.1),.01),DARK);
  U(r,cap(a,vec3(0,1.6,0),vec3(0,1.78,0),.145),STEE); U(r,cap(a,vec3(-.9,1.12,-.1),vec3(-.4,1.12,-.1),.035),DARK);
  // furnace with an open front
  vec3 f=p-vec3(-.05,1.66,0); float b=box(f,vec3(1.62,.70,.66),.07); b=max(b,-box(f-vec3(0,.12,.62),vec3(1.42,.34,.98),.04)); U(r,b,ENAM);
  U(r,box(f-vec3(0,.46,.3),vec3(1.42,.012,.3),.0),GREY);
  vec3 g=f-vec3(0,.12,-.30); g.y=abs(g.y)-.15; U(r,cx(g,.032,1.36,.01),GLOW);
  U(r,box(f-vec3(.95,-.45,.665),vec3(.42,.13,.02),.01),DARK); U(r,box(f-vec3(.76,-.45,.69),vec3(.15,.07,.006),.0),LCD_); vec3 k=f-vec3(1.2,-.45,.69); k.x=abs(k.x)-.06; U(r,length(k)-.035,CRIM);
  U(r,box(f-vec3(0,.72,0),vec3(1.62,.02,.66),.01),CRIM);
  // tube and aerosol: droplets shrink into particles along the tube
  vec3 t=p-vec3(0,1.78,0); U(r,max(abs(length(t.yz)-.165)-.006,abs(t.x)-2.5),GLAS);
  if(abs(t.x)<2.5&&length(t.yz)<.3){float s=.15,i=floor(t.x/s);for(float j=-1.;j<=1.;j++){float c=i+j;vec3 h=h33(vec3(c,3.,7.));vec3 o=vec3((c+.5)*s,(h.x-.5)*.17,(h.y-.5)*.17);
    float e=smoothstep(-1.1,.7,o.x); if(abs(o.x)<2.4)U(r,length(t-o)-mix(.05,.03,e),e<.45?SLAT:CRIM);}}
  U(r,cx(t-vec3(-1.72,0,0),.21,.06,.01),STEE); U(r,cx(t-vec3(1.62,0,0),.21,.06,.01),STEE);
  // collector
  vec3 c=p-vec3(2.62,0,0); U(r,cy(c-vec3(0,1.93,0),.36,.44,.04),STEE); U(r,cone(c-vec3(0,1.36,0),.14,.12,.35),STEE); U(r,cy(c-vec3(0,2.38,0),.375,.035,.01),CRIM);
  U(r,abs(cy(c-vec3(0,1.05,0),.19,.17,.03))-.005,GLAS); U(r,cy(c-vec3(0,.96,0),.165,.07,.02),CRIM); U(r,cap(c,vec3(0,2.4,0),vec3(0,2.62,0),.07),STEE);}
#elif SCENE==12      // spray dryer with cyclone
 {vec3 a=p-vec3(-.55,0,0); float L=length(a.xz);
  float body=min(cy(a-vec3(0,2.25,0),.86,.72,.05),cone(a-vec3(0,1.03,0),.52,.13,.84)); float in_=min(cy(a-vec3(0,2.21,0),.81,.72,.0),cone(a-vec3(0,1.03,0),.50,.09,.79));
  float cut=max(max(-(a.z*.94+a.x*.34),abs(a.x-.18)-.46),abs(a.y-1.98)-.78); U(r,max(max(body,-in_),-cut),STEE);
  U(r,cy(a-vec3(0,3.0,0),.89,.045,.01),CRIM); U(r,cy(a-vec3(0,3.16,0),.13,.16,.02),DARK); U(r,cone(a-vec3(0,2.82,0),.08,.03,.09),STEE);
  U(r,cap(a,vec3(0,3.3,0),vec3(-.75,3.3,0),.035),DARK);
  {vec3 q=a-vec3(0,2.72,0); float y=-q.y; if(y>-.1&&y<1.7&&L<.85){float s=.15;vec3 i=floor(q/s);for(int x=-1;x<=1;x++)for(int j=-1;j<=1;j++)for(int z=-1;z<=1;z++){vec3 c=i+vec3(x,j,z),h=h33(c),o=(c+.5+(h-.5)*.8)*s;float yy=-o.y;
    if(yy<.06||yy>1.55||length(o.xz)>min(.10+yy*.62,.66-max(yy-.95,0.)*.55))continue;float e=smoothstep(.3,.95,yy);float d=length(q-o)-mix(.036,.024,e);U(r,d,e<.5?SLAT:CRIM);}
    r.x=min(r.x,.09+0.*y)<r.x?vec2(.09,r.y).x:r.x;}}
  for(int i=0;i<3;i++){float t=float(i)*2.094+.5;vec2 e=vec2(cos(t),sin(t));U(r,cap(a,vec3(e.x*.82,1.7,e.y*.82),vec3(e.x*.9,.03,e.y*.9),.04),STEE);}
  // duct, cyclone, jar
  U(r,cap(a,vec3(0,.5,0),vec3(0,.32,0),.085),STEE); U(r,cap(a,vec3(0,.32,0),vec3(.98,.32,0),.085),STEE); U(r,cap(a,vec3(.98,.32,0),vec3(.98,2.1,0),.085),STEE); U(r,cap(a,vec3(.98,2.1,0),vec3(1.55,2.1,.1),.085),STEE);
  vec3 c=a-vec3(1.72,0,0); U(r,cy(c-vec3(0,2.0,0),.31,.34,.03),STEE); U(r,cone(c-vec3(0,1.32,0),.35,.07,.30),STEE); U(r,cy(c-vec3(0,2.35,0),.325,.035,.01),CRIM); U(r,cap(c,vec3(0,2.4,0),vec3(0,2.85,0),.09),STEE);
  U(r,abs(cy(c-vec3(0,.72,0),.19,.25,.03))-.005,GLAS); U(r,cy(c-vec3(0,.60,0),.165,.12,.02),CRIM); U(r,cy(c-vec3(0,.23,0),.24,.23,.02),DARK);}
#elif SCENE==13      // flame spray pyrolysis
 {vec3 a=p-vec3(-.75,0,0); float L=length(a.xz); U(r,cy(a-vec3(0,.32,0),.46,.32,.03),STEE); U(r,cy(a-vec3(0,.60,0),.475,.04,.01),CRIM); U(r,cy(a-vec3(0,.72,0),.2,.09,.01),DARK);
  for(int i=0;i<3;i++){float t=float(i)*.26-.26;U(r,cap(a,vec3(-.4,.2+float(i)*.13,t),vec3(-1.05,.2+float(i)*.13,t),.026),i==0?CRIM:i==1?DARK:COPP);}
  float y=(a.y-.8)/.95; if(y>-.1&&y<1.05){float w=.155*sqrt(max(y,0.)+.02)*pow(max(1.-y,0.),.8)*2.1; U(r,max(L-w,max(-y,y-1.)*.95)*.5,FLAM);} 
  U(r,max(abs(L-.4)-.006,abs(a.y-1.75)-1.1),GLAS);
  if(a.y>1.75&&a.y<2.9&&L<.45){float s=.16;vec3 i=floor(a/s);for(int x=-1;x<=1;x++)for(int j=-1;j<=1;j++)for(int z=-1;z<=1;z++){vec3 c=i+vec3(x,j,z),h=h33(c),o=(c+.5+(h-.5)*.8)*s;if(length(o.xz)>.3||o.y<1.82||o.y>2.75)continue;U(r,length(a-o)-.02,CRIM);} r.x=min(r.x,.1);}
  U(r,cone(a-vec3(0,2.98,0),.16,.44,.13),STEE); U(r,cap(a,vec3(0,3.1,0),vec3(0,3.3,0),.12),STEE); U(r,cap(a,vec3(0,3.3,0),vec3(1.6,3.3,0),.12),STEE); U(r,cap(a,vec3(1.6,3.3,0),vec3(1.6,2.7,0),.12),STEE);
  vec3 c=a-vec3(1.6,0,0); U(r,cy(c-vec3(0,2.05,0),.42,.62,.04),STEE); U(r,cy(c-vec3(0,2.66,0),.435,.035,.01),CRIM); U(r,cone(c-vec3(0,1.27,0),.17,.13,.41),STEE);
  U(r,abs(cy(c-vec3(0,.86,0),.21,.24,.03))-.005,GLAS); U(r,cy(c-vec3(0,.76,0),.185,.13,.02),CRIM); U(r,cy(c-vec3(0,.3,0),.27,.31,.02),DARK);}
#elif SCENE==14      // electrospinning
 {U(r,box(p-vec3(-1.15,.42,0),vec3(.8,.42,.42),.05),ENAM); U(r,box(p-vec3(-1.3,.45,.42),vec3(.3,.14,.015),.01),DARK); U(r,box(p-vec3(-1.37,.45,.44),vec3(.17,.08,.006),0.),LCD_); U(r,length(p-vec3(-.75,.45,.42))-.06,CRIM);
  U(r,box(p-vec3(-1.15,.85,0),vec3(.8,.02,.42),.01),CRIM);
  vec3 s=p-vec3(-1.05,1.16,0); U(r,box(s-vec3(-.28,-.16,0),vec3(.08,.16,.2),.02),DARK); U(r,box(s-vec3(.32,-.16,0),vec3(.08,.16,.2),.02),DARK); U(r,box(s-vec3(-.82,-.05,0),vec3(.05,.27,.2),.02),STEE);
  U(r,abs(cx(s-vec3(.05,0,0),.15,.52,.02))-.005,GLAS); U(r,cx(s-vec3(.2,0,0),.13,.34,.01),ROSE); U(r,cx(s-vec3(-.17,0,0),.135,.03,.01),DARK); U(r,cx(s-vec3(-.46,0,0),.035,.3,.005),WHIT);
  U(r,cone((s-vec3(.65,0,0)).yxz*vec3(1,1,1),.08,.09,.03),STEE); U(r,cap(s,vec3(.7,0,0),vec3(.98,0,0),.016),STEE);
  // whipping jet to the drum
  {vec3 q=p-vec3(-.07,1.16,0); float x=q.x; if(x>-.1&&x<1.12){float t=clamp(x,0.,1.02),A=.30*smoothstep(.18,1.,t),w=30.; vec2 c=A*vec2(cos(w*t),sin(w*t)); U(r,max(length(q.yz-c)-.011,max(-x,x-1.02))*.16,WHIT);} else U(r,max(-x,x-1.02)+.02,WHIT);}
  vec3 d=p-vec3(1.45,1.16,0); vec3 e=d.yzx; e=vec3(d.x,d.z,d.y); U(r,cy(e,.5,.62,.03),STEE); U(r,cy(e,.512,.36,.005),WHIT); U(r,cy(e,.06,.86,.01),DARK);
  vec3 g=vec3(p.x-1.45,p.y-.6,abs(p.z)-.78); U(r,box(g,vec3(.13,.62,.05),.02),ENAM); U(r,box(p-vec3(1.45,.06,0),vec3(.6,.06,.9),.03),ENAM);
  U(r,cap(p,vec3(-.2,1.18,0),vec3(-.2,1.5,-.25),.014),CRIM); U(r,cap(p,vec3(-.2,1.5,-.25),vec3(-.75,.86,-.3),.014),CRIM);}
#elif SCENE==15      // electrodeposition cell
 {vec3 a=p-vec3(-.55,0,0); float L=length(a.xz); float gl=max(abs(L-.72)-.006,abs(a.y-.82)-.80); U(r,gl,GLAS); U(r,cy(a-vec3(0,.03,0),.72,.02,.01),GLAS); U(r,abs(cy(a-vec3(0,.62,0),.69,.57,.01))-.004,LIQ_);
  vec3 c=a-vec3(-.3,1.05,.0); float n=a.y<1.19?(vn(p*vec3(26,26,26))-.3)*.05:0.; U(r,box(c,vec3(.03,.78,.32),.005)-n*.0,COPP); if(a.y<1.1&&a.y>.27)U(r,box(a-vec3(-.3,.69,0),vec3(.036,.40,.30),.005)*.6-n*.55,GREY);
  U(r,box(a-vec3(.3,1.05,0),vec3(.028,.78,.32),.005),DARK);
  U(r,box(a-vec3(0,1.78,0),vec3(.62,.05,.13),.02),DARK); U(r,box(a-vec3(-.3,1.84,0),vec3(.07,.09,.16),.02),DARK); U(r,box(a-vec3(.3,1.84,0),vec3(.07,.09,.16),.02),CRIM);
  vec3 b=p-vec3(1.25,.62,-.1); U(r,box(b,vec3(.55,.62,.42),.05),ENAM); U(r,box(b-vec3(0,.25,.42),vec3(.40,.2,.012),.01),DARK); U(r,box(b-vec3(0,.25,.436),vec3(.32,.12,.004),0.),LCD_);
  U(r,length(b-vec3(-.25,-.25,.43))-.07,DARK); U(r,length(b-vec3(.02,-.25,.43))-.07,CRIM); U(r,cy((b-vec3(.29,-.25,.43)).xzy,.09,.04,.01),STEE); U(r,box(b-vec3(0,.62,0),vec3(.55,.02,.42),.01),CRIM);
  for(int k=0;k<2;k++){vec3 s0=k==0?vec3(-.85,1.92,0):vec3(-.25,1.92,0),s1=k==0?vec3(1.0,.37,.35):vec3(1.27,.37,.35);vec3 m=vec3(mix(s0.x,s1.x,.5),k==0?2.65:2.35,.15);vec3 pr=s0;
   for(int i=1;i<=9;i++){float t=float(i)/9.;vec3 q=mix(mix(s0,m,t),mix(m,s1,t),t);U(r,cap(p,pr,q,.02),k==0?DARK:CRIM);pr=q;}}}
#elif SCENE==16      // battery cell in cross-section: Cu | yolk-shell anode | separator | cathode | Al, lighting a bulb
 {U(r,box(p-vec3(-2.12,1.12,-.32),vec3(.035,1.12,.62),.01),COPP); U(r,box(p-vec3(2.12,1.12,-.32),vec3(.035,1.12,.62),.01),STEE);
  U(r,box(p-vec3(-2.12,2.34,-.32),vec3(.035,.14,.16),.01),COPP); U(r,box(p-vec3(2.12,2.34,-.32),vec3(.035,.14,.16),.01),STEE);
  U(r,box(p-vec3(.22,1.12,-.36),vec3(.055,1.12,.62),.02),WHIT);
  // anode: yolk-shell particles, front row cut open
  if(p.x<.4){float b=1e3;vec4 c=vec4(0);bool fr=false;for(int k=0;k<2;k++)for(int j=0;j<3;j++)for(int i=0;i<3;i++){vec3 h=h33(vec3(i,j,k)+2.3);
    vec3 o=vec3(-1.72+.70*float(i)+(h.x-.5)*.05,.37+.72*float(j)+(h.y-.5)*.05,-.72*float(k)); if(k==1)o.xy+=vec2(.02,.02);
    float R=.335-.03*h.z,d=length(p-o)-R;if(d<b){b=d;c=vec4(o,R);fr=k==0;}}
   vec3 q=p-c.xyz;float L=length(q),n=(vn(q*46.+c.xyz*9.)-.5)*.010; if(b>.05)U(r,b-.02,CRIM);
   else{float d=max(L-c.w-n,c.w*.84-L); if(fr)d=max(d,q.z-.02); U(r,d*.8,(fr&&abs(q.z-.02)<.004&&L<c.w-.003&&L>c.w*.84+.002)?FACE:CRIM); U(r,(L-c.w*.52-n)*.8,ROSE);}
   // conductive carbon between the particles
   {vec3 g=vec3(p.x+1.72,p.y-.37,p.z+.05)-vec3(.35,.36,0.);vec2 id=clamp(floor(g.xy/vec2(.70,.72)+.5),vec2(0.),vec2(1.,1.));vec3 e=g-vec3(id*vec2(.70,.72),0.);vec3 h=h33(vec3(id,5.));
    float m=length(e-vec3((h.xy-.5)*.06,0.))-.062;m=min(m,length(e-vec3(.075,.05,-.05))-.05);m=min(m,length(e-vec3(-.06,-.07,-.03))-.047);U(r,m*.8,CARB);}}
  // cathode: dense particles
  if(p.x>.1){float b=1e3;for(int k=0;k<2;k++)for(int j=0;j<5;j++)for(int i=0;i<4;i++){vec3 h=h33(vec3(i,j,k)+9.1);
    vec3 o=vec3(.54+.43*float(i)+(h.x-.5)*.07,.23+.44*float(j)+(h.y-.5)*.07,-.12-.42*float(k)+(h.z-.5)*.08);b=min(b,length(p-o)-(.185+.03*h.y));}
   U(r,(b-(vn(p*34.)-.5)*.016)*.8,SLAT);}
  // lithium ions on the way to the cathode
  for(int i=0;i<9;i++){vec3 h=h33(vec3(i,4.,8.));vec3 o=vec3(.23+.17*(float((i*2)%3)-1.)+(h.x-.5)*.05,.24+.215*float(i)+(h.y-.5)*.04,.36);U(r,length(p-o)-.052,GOLD);}
  // wires and bulb
  U(r,cap(p,vec3(-2.12,2.45,-.32),vec3(-2.12,3.0,-.32),.028),DARK);U(r,cap(p,vec3(-2.12,3.0,-.32),vec3(-.16,3.0,-.32),.028),DARK);
  U(r,cap(p,vec3(2.12,2.45,-.32),vec3(2.12,3.0,-.32),.028),CRIM);U(r,cap(p,vec3(2.12,3.0,-.32),vec3(.16,3.0,-.32),.028),CRIM);
  vec3 a=p-vec3(0,3.0,-.32);U(r,cy(a,.15,.15,.03),STEE);U(r,cy(a-vec3(0,-.13,0),.16,.03,.01),DARK);
  U(r,abs(length((a-vec3(0,.52,0))*vec3(1,.94,1))-.36)-.005,GLAS);U(r,cap(a,vec3(-.07,.1,0),vec3(-.1,.5,0),.010),STEE);U(r,cap(a,vec3(.07,.1,0),vec3(.1,.5,0),.010),STEE);
  U(r,cap(a,vec3(-.1,.5,0),vec3(0,.6,0),.022),GLOW);U(r,cap(a,vec3(.1,.5,0),vec3(0,.6,0),.022),GLOW);}
#endif
 return r;}
