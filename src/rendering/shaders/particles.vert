uniform float time,show,beat,mode,aspect,px,drift;
attribute vec4 seed;
varying vec3 light;
varying float halo;
void main(){
 float u=position.x, j=position.y, w=position.z, n=seed.x, k=seed.y;
 float t=time*.115;
 float x=mod(u+t*.032,1.)*2.2-1.1;
 float band=step(.5,seed.w);
 float dir=band*2.-1.;
 float depth=sin(x*3.45+t+dir*1.45);
 float z=depth*.17+n*.24;
 float q=x*3.7+dir*(1.25+sin(t)*.19);
 float y=.12+sin(q+t*.43)*.185+cos(q*.65-t*.5)*.117;
 float spread=.014+pow(abs(cos(q*1.12+t*.3)),2.)*.081;
 y+=j*spread+sin(x*10.+dir*2.+t*1.8)*.019+w*.013;
 float dust=step(.69,seed.z);
 y=mix(y, j*.8+.14+.047*sin(6.*x+t*1.1+u*3.),dust);
 y+=.025*sin(8.*u+t*3.+n*5.)*dust;
 z+=dust*.19;
 float size=1.02+pow(k,7.)*2.85;
 float br=(.17+k*.88)*(.65+.35*sin(time*1.4+u*93.+n*31.));
 br*=mix(1.,.67,dust)*mix(1.,.1,smoothstep(.28,.79,abs(y-.13)));
 br*=mix(1.,.34,drift);
 vec2 p=vec2(x,y);
 if(mode>.001){
    vec2 endP=vec2(dir*.265/aspect*1.72,-.02)+vec2(sin(u*127.+time*.39),cos(u*127.+time*.39))*vec2(.3/aspect,.32)*(.53+.48*k+beat*.38);
    endP.y+=.09*sin(time*mode+j*23.);
    if(mode>1.5 && mode<2.5)endP.y-=.46*fract(u*12.+time*.58);
    if(mode>2.5 && mode<3.5)endP.x+=.035*sin(time*27.+j);
    if(mode>3.5 && mode<4.5)endP.y+=.18*beat*j;
    if(mode>4.5 && mode<5.5)endP*=1.+beat*.42;
    if(mode>5.5)endP.x+=.23*sin(18.*time);
    p=mix(p,endP,min(1.,mode)*.84);br*=1.+beat*2.;
 }
 p=mix(vec2(0.,.14),p,smoothstep(.01,.86,show));
 float first=gl_VertexID==0 ? 1. : 0.;
 halo=pow(k,18.);
 gl_Position=vec4(p,.995-z*.002,1.);
 gl_PointSize=px*(size+halo*4.+(1.-show)*first*29.);
 light=mix(vec3(.99,.34,.048),vec3(1.,.69,.25),k*k)*(br*(1.-min(1.,abs(j)*.41)))*smoothstep(.12,1.,show)+vec3(1.,.75,.32)*first*(1.-show);
}
