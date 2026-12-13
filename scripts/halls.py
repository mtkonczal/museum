"""Section templates. All coordinates in the room's right / up / inward frame."""
from math import sin,cos,pi

def halls(r,wall,slab,quad):
 name,w,d=r['id'],r['w']/2,r['d']
 if name=='jobs':
  a,f,g,l,b,h=r['pit']
  for x,X,z,Z,y in [(-w,w,0,f,0),(-w,w,b,d,0),(-a,a,g,l,-h),(-w,-a,f,b,0),(a,w,f,b,0)]:
   slab('floor',x,X,z,Z,y)
  wall('stone',-a,b,-a,f,-h,0);wall('stone',a,f,a,b,-h,0)
  wall('stone',w,d,-w,d,0,7.4)
  for x,z,Z in [(-w,d,0),(w,0,d)]:
   wall('stone',x,z,x,Z,0,4.35)
  # The vaulted mural, arched clerestories and limestone piers are detailed in Three.
  for i in range(48):
   def p(j,z):return (w*cos(j*pi/48),7.4+3.55*sin(j*pi/48),z)
   quad('vault',p(i,0),p(i,d),p(i+1,d),p(i+1,0))
 else:
  gdp=name=='gdp'
  h=14 if gdp else 9
  mat='cement' if gdp else 'plaster'
  slab('floor' if gdp else 'ash',-w,w,0,d,0)
  wall(mat,w,d,-w,d,0,h)
  wall(mat,w,0,w,d,0,h)
  wall('oak' if gdp else mat,-w,d,-w,0,0,h)
  for y,x,X,z,Z in r['decks']:
   slab('oak' if gdp else 'ash',x,X,z,Z,y)
   slab('oak' if gdp else mat,x,X,z,Z,y-.32,True)
  if gdp:
   wall('oak',-w,0,w,0,4.2,h)
   wall(mat,-5,d,-5,5,0,3.65)
   for x,X in [(-w,-5),(6,w)]:wall(mat,x,0,X,0,0,4.2)
   # Circular reveals are cut through both leaves of the concrete shell.
   for side in (0,1):
    center=14.7 if side else -.7
    radius=4.48 if side else 4.2
    lo,hi=(5,d) if side else (-5,3.64)
    def P(u,v,t=0):return (-5+t,v,u) if side else (u,v,5+t)
    for i in range(80):
     a,b=pi*i/80,pi*(i+1)/80
     u,U=center+radius*cos(a),center+radius*cos(b)
     for s,bound in [(1,h),(-1,3.65)]:
      y,Y=8.55+s*radius*sin(a),8.55+s*radius*sin(b)
      for t in [0,.5]:
       pts=[P(u,y,t),P(U,Y,t),P(U,bound,t),P(u,bound,t)]
       quad(mat,*(pts if ((s==1)==(t==0))!=bool(side) else pts[::-1]))
      pts=[P(u,y),P(U,Y),P(U,Y,.5),P(u,y,.5)]
      quad(mat,*(pts if (s==1)==bool(side) else pts[::-1]))
    for a,b in [(lo,center-radius),(center+radius,hi)]:
     for t in [0,.5]:
      pts=[P(a,3.65,t),P(b,3.65,t),P(b,h,t),P(a,h,t)]
      quad(mat,*(pts if bool(t)!=bool(side) else pts[::-1]))
    pts=[P(lo,3.65),P(hi,3.65),P(hi,3.65,.5),P(lo,3.65,.5)]
    quad(mat,*(pts[::-1] if side else pts))
   for offset in [5,5.5]:
    for x,X,base in [(3.64,7.25,7.28),(7.25,w,3.65)]:
     wall(mat,x,offset,X,offset,base,h) if offset>5 else wall(mat,X,offset,x,offset,base,h)
   for x in [3.64,7.25]:wall(mat,x,5,x,5.5,3.65,7.28)
   slab(mat,3.64,7.25,5,5.5,7.28,True)
   slab('oak',-w,w,0,5,12.3,True)
   slab('oak',-w,-5,5,d,12.3,True)
   for x,X,z,Z in [(-w,-4,0,d),(7,w,0,d),(-4,7,0,6),(-4,7,21,d)]:
    slab(mat,x,X,z,Z,h,True)
  else:
   wall(mat,-w,0,w,0,4.4,h)
   wall(mat,.6,0,w,0,0,4.4)
   for x,X,z,Z in [(-w,-4,0,d),(5,w,0,d),(-4,5,0,6),(-4,5,16,d)]:
    slab(mat,x,X,z,Z,h,True)
 for x,z,width,length,top,base,n in r['flights']:
  a,b=x-width/2,x+width/2
  m={'jobs':'stone','cpi':'plaster','gdp':'cement'}[name]
  for i in range(n):
   f=z+length*i/n;g=z+length*(i+1)/n
   y=top+(base-top)*i/n;Y=top+(base-top)*(i+1)/n
   slab(m,a,b,min(f,g),max(f,g),y)
   wall(m,a if length>0 else b,g,b if length>0 else a,g,Y,y)
