varying vec3 light;
varying float halo;
void main(){
 vec2 d=gl_PointCoord-.5;float r=length(d);
 float a=exp(-r*r*36.)+halo*.21*exp(-r*r*13.);
 if(a<.015)discard;gl_FragColor=vec4(light,a);
}
