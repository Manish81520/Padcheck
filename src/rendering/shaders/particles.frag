varying vec3 light;
varying float halo;
void main(){
 vec2 d=gl_PointCoord-.5;float r2=dot(d,d);
 float a=exp(-r2*36.)+halo*.21*exp(-r2*13.);
 if(a<.015)discard;gl_FragColor=vec4(light,a);
 #include <colorspace_fragment>
}
