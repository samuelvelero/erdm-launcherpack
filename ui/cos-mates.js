/* Copiado del Vestidor con herramientas/cosmeticos.py: los cambios se hacen allá. */
/* Materiales vivos: cada uno es un shader pintado píxel a píxel sobre el cuerpo (o sobre una pieza).
   Variables a mano: B posición en el cuerpo, q posición local, N cara, V hacia la cámara, nv, L luz de la skin (0..1), ojos, T, gol. Dejan: c color, g brillo propio, a opacidad. */
(function(){
'use strict';
const COMUN=`
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float ru(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 x){return ru(x)*.55+ru(x*2.1+7.)*.3+ru(x*4.3+3.)*.15;}
vec4 vo(vec3 x){vec3 i=floor(x),f=fract(x),id=vec3(0);float a=9.,b=9.;for(int X=-1;X<2;X++)for(int Y=-1;Y<2;Y++)for(int Z=-1;Z<2;Z++){vec3 k=vec3(float(X),float(Y),float(Z)),r=k+h33(i+k)*.9-f;float d=dot(r,r);if(d<a){b=a;a=d;id=i+k;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b)-sqrt(a),h13(id),h13(id+9.));}
vec2 ej(vec3 b){return abs(N.x)>.5?vec2(b.z*N.x,b.y):abs(N.y)>.5?b.xz:vec2(b.x,b.y);}
vec3 brasa(float v){return v<.3?D*.22:v<.46?D*.6:v<.6?D:v<.76?A:mix(A,vec3(1),.72);}
`;
// Cada píxel de la skin recibe un solo color (q es el centro del píxel) y los dibujos cambian 12 veces por segundo, como las texturas animadas del juego.
// def = deformación en el vértice; tr = translúcido (dos pasadas)
const MATE={
galaxia:{s:`vec3 z=B-V*4.5/nv;float f=fb(z*.13+vec3(0,T*.06,T*.04)),f2=fb(z*.19+vec3(-T*.05,3.,T*.02));
c=mix(A*.10,A*.95,smoothstep(.38,.68,f));c=mix(c,D,smoothstep(.52,.7,f2)*.85);
for(int i=0;i<3;i++){float k=float(i);vec3 w=floor((B-V*(1.+3.4*k)/nv)*1.);float h=h13(w+k*17.);if(h>.972)c+=(.35+.65*pow(.5+.5*sin(T*(2.+h*3.)+h*900.),2.))*mix(vec3(1),E,k*.5)*(1.1-k*.25);}
vec2 e=ej(B);float s=fract(T*.23+floor(e.x*.0)*.1),x=e.x+e.y*.6-s*70.+22.,y=e.y-e.x*.6-9.;if(abs(y)<.75&&x<0.&&x>-8.)c=mix(vec3(1),A,step(4.,-x));
c+=D*pow(1.-nv,3.)*.6;c*=.72+L*.45;g=.92;`},
lava:{s:`vec4 w=vo(B*vec3(.23,.2,.23)+vec3(0,-T*.05,0));float p=ru(B*.16+vec3(0,T*.5,0)),an=.035+.11*p+gol*.25,n=fb(vec3(B.x*.4,B.y*.4-T*1.1,B.z*.4)),h=smoothstep(an+.1,an-.05,w.y);
vec3 cor=vec3(.15,.10,.115)*(.55+.55*w.z+L*.6)*(.8+.4*step(.5,h13(floor(B))));cor=mix(cor,D*.55,smoothstep(an+.26,an,w.y)*.7);
c=mix(cor,brasa(.42+n*.55),step(.5,h));g=max(step(.5,h),smoothstep(an+.26,an,w.y)*.5);
vec2 e=ej(B);float go=fract(T*.35+h13(vec3(floor(e.x),3.,N.x*2.+N.z))),yy=38.-go*46.;if(h13(vec3(floor(e.x),8.,N.x))>.72&&e.y>yy&&e.y<yy+3.5){c=brasa(.95-(e.y-yy)*.12);g=1.;}`},
acuario:{tr:1,s:`float ni=29.6+.55*sin(B.x*.7+T*2.3)+.4*sin(B.z*.8-T*1.7),ca=1.-abs(2.*fb(vec3(B.x*.3,B.y*.3-T*.25,B.z*.3+T*.45))-1.),re=pow(1.-nv,2.);
if(B.y>ni){c=vec3(.85,.97,1.);a=.10+re*.45;if(B.y<ni+.55){c=vec3(1);a=.85;}g=.6;}else{c=mix(D,A,clamp(B.y/27.+.1,0.,1.));float k=smoothstep(.9,.97,ca);c=mix(c,vec3(1),k*.65);a=.24+k*.30+re*.4;if(B.y>ni-1.1){c=mix(A,vec3(1),.35);a=.7;}g=.55;}
a+=(1.-L)*.10;if(B.y<1.6){c=mix(vec3(.90,.80,.55),vec3(.78,.66,.42),step(.6,h13(floor(B*1.))));a=1.;g=0.;}`},
cristal:{s:`vec4 w=vo(B*vec3(.27,.17,.27));vec3 nr=normalize(N*1.1+(h33(vec3(w.z,w.w,w.z)*91.)-.5)*1.9),R=reflect(-V,nr);float sp=pow(max(dot(R,normalize(vec3(-.3,.75,.6))),0.),14.),sp2=pow(max(dot(R,normalize(vec3(.8,.1,.55))),0.),20.);
c=mix(D,A,clamp(.02+w.z*.75+L*.35,0.,1.));c+=.16*cos(6.28*(w.w+nv*1.3+vec3(0,.33,.66)));c=mix(c,vec3(1),clamp(sp*1.1+sp2*.7,0.,1.));c=mix(c,vec3(1),step(w.y,.10)*.5);
float ba=sin((B.x*.8+B.y+B.z*.4)*.15-T*1.6);c=mix(c,vec3(1),smoothstep(.965,.985,ba)*.85);float ch=h13(floor(B)+floor(T*2.)*7.);if(ch>.993)c=vec3(1);g=.38+sp*.6;`},
holograma:{tr:1,def:2,s:`float fi=step(.5,fract(B.y*.5+.25-floor(T*3.)*.5)),ba=smoothstep(3.2,0.,abs(B.y-(38.-fract(T*.28)*50.))),re=pow(1.-nv,1.6);c=mix(A*.16,mix(A,vec3(1),.35),smoothstep(.1,.85,L));c=mix(c,D,re*.7);c+=ba*A*.7;a=.38+.20*fi+re*.45+ba*.4+(1.-L)*.05;a*=.95+.05*step(.35,h13(vec3(floor(T*4.),2.,2.)));if(h13(vec3(floor(B.y),floor(T*4.),1.))>.99){c=vec3(1);a=.9;}g=1.;`},
slime:{tr:1,def:1,s:`float re=pow(1.-nv,1.7);vec4 w=vo(B*.24+vec3(0,-T*.32,0));c=A*(.62+.5*fb(B*.16-vec3(0,T*.15,0)));c=mix(c,D,re*.8);a=.50+re*.40+(1.-L)*.16;float d=w.x;if(w.z>.45){if(d<.30&&d>.20){c=mix(A,vec3(1),.55);a=.9;}else if(d<=.2){a*=.75;c=mix(c,vec3(1),.12);}}
vec3 R=reflect(-V,N);if(pow(max(dot(R,normalize(vec3(-.35,.7,.6))),0.),5.)>.62-.08*sin(T*2.+B.y)){c=mix(c,vec3(1),.7);a=.95;}g=.35;`},
fuego:{ex:1,s:`float n=fb(vec3(B.x*.24,B.y*.17-T*2.1,B.z*.24)),n2=fb(vec3(B.x*.5,B.y*.34-T*3.4,B.z*.5)+4.),alt=org.y>25.?(B.y-24.)/8.:org.y>15.?(B.y-12.)/12.:B.y/12.,v=n*.75+n2*.35+(.5-alt)*.16+(L-.45)*.45-.02;c=brasa(v);g=1.;
if(aura>.5){float u=n*.7+n2*.5+(alt-.5)*.22;if(u<.66)discard;c=u>.80?mix(A,vec3(1),.6):u>.73?A:D;a=.9;}`},
oro:{s:`vec3 G=vec3(ru(B*.17+vec3(0,-T*.45,0)),ru(B*.15+vec3(9.,-T*.38,2.)),ru(B*.17+vec3(4.,20.-T*.3,0)))-.5;vec3 nr=normalize(N*1.05+(B-org)/vec3(7.,11.,7.)*.55+G*1.15),R=reflect(-V,nr);float y=R.y*.62+R.x*.18+.06+G.x*.25,h=smoothstep(-.05,.05,y);
vec3 su=mix(D*.55,mix(D,A,.72),smoothstep(-.12,-.75,y)),ci=mix(mix(D,A,.80),A,smoothstep(.0,.28,y));ci=mix(ci,mix(A,vec3(1),.45),smoothstep(.34,.40,y));ci=mix(ci,vec3(1),smoothstep(.62,.66,y));c=mix(su,ci,step(.5,h));c=mix(c,D*.42,(1.-smoothstep(.015,.06,abs(y)))*.8);
float fr=pow(1.-nv,2.5);c=mix(c,mix(A,vec3(1),.5),fr*.55);c*=.80+L*.32;float ba=sin((B.x+B.y*.7)*.17-T*1.5);c=mix(c,vec3(1),smoothstep(.988,.995,ba)*.38);g=.55;`},
codigo:{s:`vec2 e=floor(ej(B)+40.);float cl=h13(vec3(e.x,N.x*3.+N.z,1.)),ca=fract(-e.y/40.-T*(.3+cl*.4)+cl*7.),ti=floor(T*(1.+4.*h13(vec3(e,4.)))),bi=step(.38,h13(vec3(e,ti)));c=A*(.06+.12*L);if(bi>.5)c=ca<.05?mix(A,vec3(1),.85):ca<.2?A:ca<.42?A*.6:ca<.65?A*.32:c;if(L<.22)c*=.6;g=1.;`},
sculk:{s:`vec4 w=vo(B*.23);float di=length(B-vec3(0,19.,0)),la=fract(T*.42),on=exp(-pow((di-la*42.)*.26,2.))*(1.-la)+exp(-pow((di-(la-.14)*42.)*.33,2.))*step(.14,la)*(1.-la)*.7;on+=gol*exp(-pow((di-(1.-gol)*30.)*.2,2.))*2.;
float gr=h13(floor(B*2.));c=vec3(.022,.075,.10)*(.65+.8*gr)+vec3(.0,.045,.065)*L*1.3;float ve=step(w.y,.09);c=mix(c,D*.42,ve*.75);c+=mix(D,A,.6)*ve*min(on,1.2)*1.2;c+=A*on*.13;g=.25+ve*.3+on*.5;float ra=w.z>.40?.20+.16*min(on,1.)+.03*sin(T*2.+w.w*9.):0.;if(w.x<ra+.09)c=mix(c,D,.8);if(w.x<ra){c=mix(A,vec3(1),clamp(on*.8+.2*sin(T*3.+w.w*20.),0.,.9));g=1.;}`},
tormenta:{s:`vec3 z=B-V*3./nv;float f=fb(z*.14+vec3(T*.16,0,T*.07)),f2=fb(z*.3+vec3(-T*.2,1.,0)),se=floor(T*1.9),fl=step(.45,h13(vec3(se,3.,1.)))*exp(-fract(T*1.9)*4.)*(.6+.4*sin(T*70.));fl=max(fl,gol);
c=mix(D*.45,A,smoothstep(.3,.72,f*.7+f2*.3));c*=.65+L*.5;float lu=smoothstep(.75,.2,length(B-vec3((h13(vec3(se))-.5)*12.,8.+h13(vec3(se,1.,2.))*20.,0))/17.);c+=mix(E,vec3(1),.3)*fl*lu*1.1;
vec2 e=ej(B);float ca=(ru(vec3(e.y*.33,se*3.,N.z))-.5)*13.;if(fl>.18&&abs(e.x-ca)<.55){c=mix(E,vec3(1),.75);fl=1.;}else fl*=lu;g=.35+fl*.65;`},
prisma:{s:`float ph=nv*1.15+fb(B*.09+vec3(0,T*.12,0))*1.7+T*.11;c=.60+.42*cos(6.283*(ph+vec3(0,.33,.67)));c=mix(c,A,.22);c*=.60+L*.55;vec3 R=reflect(-V,normalize(N+(ru(B*.3+T*.3)-.5)*.6));c=mix(c,vec3(1),smoothstep(.72,.9,dot(R,normalize(vec3(-.2,.8,.5))))*.8);float ba=sin((B.x+B.y)*.16-T*1.3);c=mix(c,vec3(1),smoothstep(.97,.99,ba)*.6);g=.5;`},
piedra:{s:`vec4 w=vo(B*vec3(.19,.17,.19));float n=h13(floor(B));c=D*(.48+.30*w.z+.22*n+L*.22);if(w.y<.09)c*=.42;float mu=fb(B*.17+3.)+.05*sin(T*.5+B.y*.2)+(B.y-14.)*.006;if(mu>.64&&w.y>.03){c=E*(.62+.5*n);if(h13(floor(B)+5.)>.95)c=vec3(1.,.86,.92);}
vec2 e=ej(B)+40.;vec2 ce=floor(e/3.),su=floor(fract(e/3.)*3.);float r=h13(vec3(ce,N.x+N.z*2.));g=0.;if(r>.66&&h13(vec3(ce*3.+su,r))>.42&&mu<=.64){float pu=.35+.65*pow(.5+.5*sin(T*1.5-B.y*.22+r*3.),2.);pu=max(pu,gol);c=mix(c*.5,A,pu);g=pu;}`},
pixeles:{def:3,s:`c=mix(tx.rgb,A,clamp(x*2.6,0.,1.));c=mix(c,vec3(1),smoothstep(.35,.0,abs(x-.2))*.35*step(.01,x));g=clamp(x*3.,0.,1.);if(!gl_FrontFacing&&x<.01){c=mix(D*.35,A,.25+.35*sin(T*3.+B.y*.5)*.5);g=1.;}`},
// ---- solo para piezas ----
llama:{s:`float h=(q.y-b0.y)/(b1.y-b0.y);if(inv>.5)h=1.-h;vec3 ce=(b0+b1)*.5,me=(b1-b0)*.5;vec2 la=vec2(N.z,-N.x);float X=dot(q.xz-ce.xz,la),an=max(abs(la.x)*me.x+abs(la.y)*me.z,.5),lado=N.x*7.+N.z*3.+dot(ce.xz,vec2(N.x,N.z)),n=fb(vec3(X*.30+lado,q.y*.17-T*(inv>.5?-3.4:2.2),fase+lado*.7)),n2=ru(vec3(X*.62+lado,q.y*.4-T*(inv>.5?-6.:4.),fase+5.)),v=n*.95+n2*.35+.55-h*1.22-max(abs(X)/an-.62,0.)*.55;if(v<.44)discard;v=(v-.44)*1.15;c=v<.13?D*.72:v<.30?D:v<.52?mix(D,A,.6):v<.80?A:mix(A,vec3(1),.72);g=1.;a=1.;`},
aura:{s:`float h=(q.y-b0.y)/(b1.y-b0.y),X=abs(dot(q.xz,vec2(N.z,-N.x))),an=(4.+12.5*pow(1.-h,1.3))*smoothstep(-.02,.10,h),n=fb(vec3(X*.26+N.x*9.,q.y*.11-T*2.4,T*.3+N.x)),n2=ru(vec3(X*.5+N.x*5.,q.y*.24-T*4.,5.)),v=an*(.62+.75*n)-X+(n2-.5)*3.5;if(v<0.||h>.98-n2*.12)discard;c=v<1.3?D:v<3.?A:v<4.2?mix(A,vec3(1),.6):mix(D,A,.45);if(v>4.2&&h13(vec3(floor(X),floor(q.y-T*14.),N.x))>.22)discard;a=1.;g=1.;`}
};
window.Vestidor={MATE,COMUN};
})();
