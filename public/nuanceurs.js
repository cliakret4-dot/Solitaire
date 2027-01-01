const FS_PIECE = `uniform sampler2D T0,T1,T2,T3,T4,T5,T6;uniform float t,vent,nuit,coup,oreille,souffle,vap;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return .55*n2(p)+.28*n2(p*2.03+7.1)+.17*n2(p*4.1+3.7);}
float fumee(vec2 px,vec2 c,float e){
 vec2 p=(px-c)/e;float y=-p.y;if(y<-3.||y>98.||abs(p.x)>46.)return 0.;float k=clamp(y/98.,0.,1.);
 float x=p.x+sin(y*.055-t*.95)*k*9.+(fb(vec2(y*.022-t*.23,t*.10))-.5)*42.*k;
 float larg=6.+17.*pow(k,.8);
 float corps=exp(-x*x/(larg*larg));
 float v=fb(vec2(x*.115+2.*fb(vec2(x*.05,y*.03-t*.33)),y*.034-t*.42));
 float fil=smoothstep(.40,.74,v);
 return corps*(.25+.95*fil)*smoothstep(-3.,9.,y)*pow(1.-k,1.35);
}
vec3 plein(vec2 s){return mix(texture2D(T0,s).rgb,texture2D(T1,s).rgb,nuit);}
void main(){
 vec2 E=vec2(680.,1190.),px=v*E+vec2(640.,-110.);vec4 m=texture2D(T2,v);vec3 rep=texture2D(T4,v).rgb;
 float raf=.62+.38*sin(t*.37)*sin(t*.23+1.),w=vent*raf,ph=px.x*.028;
 vec2 dr=w*m.r*vec2(13.+9.*sin(t*1.15-px.y*.0085+ph)+3.5*sin(t*2.3-px.y*.017+ph*1.7),1.6*sin(t*1.15-px.y*.0085+ph+1.));
 vec2 df=w*m.g*vec2(5.5*sin(t*1.45+px.x*.021+px.y*.013)+1.9*sin(t*3.1+px.x*.06),1.7*sin(t*1.9+px.x*.05+px.y*.02));
 float corps=clamp(m.b*2.-1.,0.,1.),q=clamp(1.-m.b*2.,0.,1.);
 vec2 dc=corps*souffle*vec2((px.x-884.0)*.014,(px.y-671.5)*.042);dc+=q*q*vec2(coup*.16,-abs(coup)*.30);
 vec2 o=px-vec2(858.0,566.5);dc+=exp(-dot(o,o)/190.)*oreille*vec2(-4.,1.6);
 vec3 plat=mix(texture2D(T5,v).rgb,texture2D(T6,v).rgb,nuit);
 float vv=clamp(vent*4.,0.,1.);
 float kc=smoothstep(.05,.9,length(dc)),kf=smoothstep(.05,.9,length(df))*vv,kr=smoothstep(.05,.9,length(dr))*vv;
 float trou=max(rep.b*kc,max(rep.r*kr,rep.g*kf));
 vec3 c=mix(plein(v),plat,trou);
 float a;vec2 s;
 s=v-df/E;a=texture2D(T4,s).g*vv;c=mix(c,plein(s),a);
 s=v-dr/E;a=texture2D(T4,s).r*vv;c=mix(c,plein(s),a);
 s=v-dc/E;a=texture2D(T4,s).b;c=mix(c,plein(s),a);
 float g=smoothstep(.80,.98,c.r)*smoothstep(.9,.55,c.b);c+=nuit*g*.04*sin(t*1.7+px.x*.11);
 float f=fumee(px,vec2(1216.,713.),1.)*vap;c=mix(c,mix(vec3(1.,.985,.95),vec3(.86,.82,.80),nuit),f*mix(.85,.42,nuit));
 gl_FragColor=vec4(c,1.);
}`;
const FS_SEANCE = `#define FBOX vec4(118.0,387.0,200.,200.)
uniform sampler2D T0,T1,T2,T3,T4;uniform float clin,t,coup,oreille,souffle,lueur,vap;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return .55*n2(p)+.28*n2(p*2.03+7.1)+.17*n2(p*4.1+3.7);}
float fumee(vec2 px,vec2 c,float e){
 vec2 p=(px-c)/e;float y=-p.y;if(y<-3.||y>98.||abs(p.x)>46.)return 0.;float k=clamp(y/98.,0.,1.);
 float x=p.x+sin(y*.055-t*.95)*k*9.+(fb(vec2(y*.022-t*.23,t*.10))-.5)*42.*k;
 float larg=6.+17.*pow(k,.8);
 float corps=exp(-x*x/(larg*larg));
 float v=fb(vec2(x*.115+2.*fb(vec2(x*.05,y*.03-t*.33)),y*.034-t*.42));
 float fil=smoothstep(.40,.74,v);
 return corps*(.25+.95*fil)*smoothstep(-3.,9.,y)*pow(1.-k,1.35);
}
void main(){
 vec2 E=vec2(1440.,900.),px=v*E;float m=texture2D(T1,v).b;float corps=clamp(m*2.-1.,0.,1.),q=clamp(1.-m*2.,0.,1.);
 vec2 d=corps*souffle*vec2((px.x-309.8)*.012,(px.y-645.0)*.038);d+=q*q*vec2(coup*.18,-abs(coup)*.34);
 vec2 o=px-vec2(247.5,388.0);d+=exp(-dot(o,o)/300.)*oreille*vec2(-5.,2.);
 float kc=smoothstep(.05,.9,length(d));vec3 c=texture2D(T0,v).rgb;if(v.x<.5)c=mix(c,texture2D(T3,vec2(v.x*2.,v.y)).rgb,texture2D(T2,v).b*kc);
 vec2 s=v-d/E;vec3 k=texture2D(T0,s).rgb;vec2 fq=(s*E-FBOX.xy)/FBOX.zw;if(fq.x>0.&&fq.y>0.&&fq.x<1.&&fq.y<1.)k=mix(k,texture2D(T4,fq).rgb,clin);c=mix(c,k,max(texture2D(T2,s).b,0.));
 c=mix(c,vec3(.95,.86,.76),fumee(px,vec2(1027.,571.),1.25)*vap*.34);
 vec2 b=(px-vec2(592.,300.+lueur))/vec2(520.,430.);float h=exp(-dot(b,b)*2.2),f=.5+.25*sin(t*7.3)+.15*sin(t*11.7+1.)+.10*sin(t*17.1);
 c*=1.+h*(.05+.055*f)*vec3(1.25,.95,.55);
 gl_FragColor=vec4(c,1.);
}`;
