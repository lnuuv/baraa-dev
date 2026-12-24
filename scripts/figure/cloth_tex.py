# the cloth sheet: washed light-blue denim laid out by angle round the leg (u) and height (v); a white corner for everything painted per vertex
import sys,numpy as np
import os; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ["FIGURE_WORK"]+"/"; sys.path.insert(0,HERE); from lib3 import *
Z=1024; rg=np.random.default_rng(4); yy,xx=np.mgrid[0:Z,0:Z]; u=(xx+.5)/Z; v=1-(yy+.5)/Z; ph=(u-.02)/.96*400; h=(v-.02)/.96
def bl(a,ry,rx):
    for ax,r in ((0,ry),(1,rx)):
        if r<=0: continue
        k=np.exp(-.5*(np.arange(-3*r,3*r+1)/r)**2); k/=k.sum(); f=np.fft.rfft(a,axis=ax); kk=np.zeros(a.shape[ax]); kk[:len(k)]=k; kk=np.roll(kk,-3*r); s=[1,1]; s[ax]=-1; a=np.fft.irfft(f*np.fft.rfft(kk).reshape(s),n=a.shape[ax],axis=ax)
    return a
nz=lambda ry,rx:(lambda b:b/b.std())(bl(rg.normal(size=(Z,Z)),ry,rx))
lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4); srgb=lambda x:np.where(x<=.0031308,12.92*x,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
dark=lin(np.array([92,120,156.])/255); light=lin(np.array([176,196,219.])/255)
g=lambda x,s:np.exp(-(x/s)**2); wash=.50+.30*g(ph-92,48)*g(h-.60,.24)+.16*g(ph-92,34)*g(h-.40,.09)+.14*g(ph-270,50)*g(h-.72,.2)-.14*g(h-.07,.08)
wash+=.05*nz(26,30)+.035*nz(9,5)+.05*nz(22,1)*.8+.035*nz(1,0)
for a,b,w in ((.80,.10,.007),(.775,.16,.006),(.755,.05,.006)): wash+=.10*g(h-a-b*(ph-90)/180*np.sign(ph-90)*.3,w)*g(ph-85,38)   # creases at the hip
tw=np.sin((xx+yy)*np.pi*2/4.0); wash+=.045*tw
seam=lambda c,w=1.6: g(ph-c,w); wash+= .0
for c in (180.,): wash+=-.26*seam(c,.55)+.12*seam(c+2.2,1.0)+.10*seam(c-2.2,1.0)+.05*seam(c,6)*nz(5,2)
for c in (2.,362.): wash+=-.22*seam(c,.6)+.10*seam(c+2.4,1.0)
c=dark+(light-dark)*np.clip(wash,0,1.15)[...,None]
thr=lin(np.array([196,164,112.])/255)
pk=np.interp(ph,[60,95,120,150,180,200],[.885,.862,.846,.822,.80,.80]); on=((ph>92)&(ph<180))
for d in (.0065,.0125): m=(g(h-(pk-d),.0011)*on*((np.floor(ph/1.5)%4)<3))[...,None]; c=c*(1-m*.85)+thr*m*.85
m=(g(ph-356.5,.45)*((np.floor(h*260)%4)<3))[...,None]; c=c*(1-m*.8)+thr*m*.8
c[(u>.985)&(v<.03)]=1.; c[(u<.012)]=1.
save(S+"cloth.png",srgb(np.clip(c,0,1)))
