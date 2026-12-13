import json
rooms=[]
def room(id,title,x,z,turn,w,d,door,view,items,**kw):
 charts=[]
 for i,item in enumerate(items.split('|')):
  name,unit=item.split(':')
  charts.append(dict(id=id+'-'+str(i+1),title=name,unit=unit,imageUrl=None,csvUrl=None))
 rooms.append(dict(id=id,title=title,x=x,z=z,turn=turn,w=w,d=d,door=door,view=view,charts=charts,**kw))
room('jobs','Employment Situation',-12,14,0,16,28,0,[0,25.2,0,9,.65],
'Nonfarm payroll growth:Monthly change, thousands|Unemployment rate:Percent of labor force|Prime-age employment:Percent of population ages 25–54|Labor force participation:Percent of population ages 16+|Average hourly earnings:12-month change, %|Average weekly hours:Hours per week|Manufacturing payrolls:Monthly change, thousands|Long-term unemployment:Share of unemployed, %|Temporary help services:Employment, thousands|Employment diffusion:Percent',updated=True,pit=[4,5,9,19,23,2.1],flights=[[0,5,8,4,0,-2.1,13],[0,23,8,-4,0,-2.1,13]])
room('jolts','Job Openings & Labor Turnover',-20,0,-1,16,20,4,[4.7,16.5,.15,5],'Job openings:Millions|Quits rate:Percent|Hires rate:Percent|Layoffs and discharges:Thousands|Vacancy rate:Percent|Openings per job seeker:Ratio',partition=[0,7.8,.46,7])
room('cpi','Consumer Price Index',-10,-14,2,19,21,-3,[2.7,20.35,-1.6,4,3.45],'All items and core:12-month change, %|Shelter:12-month change, %|Food at home:12-month change, %|Core goods:12-month change, %|Energy:Monthly change, %|Transportation services:12-month change, %|Rent:12-month change, %|Food away from home:12-month change, %|Medical care:12-month change, %|New vehicles:12-month change, %|Apparel:12-month change, %|Recreation:12-month change, %',updated=True,flights=[[7.25,5,3.5,9,4.4,0,26]],decks=[[4.4,-9.5,9.5,0,5],[4.4,-9.5,-5,5,21]])
room('gdp','Gross Domestic Product',10,-14,2,19,25,1,[.4,4.35,-7.4,25,5.6],'Real GDP growth:Annualized quarterly change, %|Personal consumption:Annualized quarterly change, %|Private investment:Annualized quarterly change, %|Net exports:Contribution, percentage points|Government purchases:Annualized quarterly change, %|Final sales:Annualized quarterly change, %|Residential investment:Annualized quarterly change, %|Business investment:Annualized quarterly change, %|Exports:Annualized quarterly change, %|Imports:Annualized quarterly change, %|Real gross domestic income:Annualized quarterly change, %|GDP price index:Annualized quarterly change, %',flights=[[5.4,5,3.4,9,4.2,0,25],[-6.38,5,2.36,9,8.4,4.2,25]], decks=[[4.2,-9.5,9.5,0,5],[4.2,-9.5,-5,5,25],[8.4,-9.5,9.5,0,5],[8.4,-9.5,-7.56,5,14],[8.4,-9.5,-5,14,25]])
room('pce','Personal Income & Outlays',20,-7,1,13,18,3.25,[1.3,15,2,2],'Real personal income:12-month change, %|Consumer spending:12-month change, %|Personal saving rate:Percent of disposable income|Core PCE prices:12-month change, %|Goods purchases:Monthly change, %|Services purchases:Monthly change, %',partition=[0,8,.46,6])
room('eci','Employment Cost Index',20,7,1,13,18,3.25,[1.3,15,2,2],'Total compensation:12-month change, %|Wages and salaries:12-month change, %|Benefit costs:12-month change, %|Private industry:12-month change, %|State and local government:12-month change, %|Service occupations:12-month change, %')
room('study','Prices & Productivity',12,14,0,16,19,2,[2,17.5,-4.5,4],'Labor productivity:Index, initial month = 100|Unit labor costs:12-month change, %|Real compensation:Index, initial month = 100|Labor share:Percent|Output per hour:12-month change, %|Hours worked:Index, initial month = 100')
room('entry','The Big Questions',0,14,0,7,16,0,[0,14,0,3],'Who is working?:Employment rate, %|What can a paycheck buy?:Real earnings index|How fast is output growing?:Annualized quarterly change, %|Who gains from growth?:Labor share, %')
for r in rooms:
 # Rear wall center, width, height and a walkable viewing position.
 if r['id'] in ('jobs','gdp','cpi'):
  r['history'] = {
   'jobs':dict(series='UNRATE',wall=[0,2.7,13.75,4.8],eye=[0,18]),
   'gdp':dict(series='GDPC1',wall=[2.25,7,12.8,9.4],eye=[2.25,12]),
   'cpi':dict(series='CPIAUCNS',wall=[2.25,5.97,13.3,5.55],eye=[2.25,10])
  }[r['id']]
json.dump(dict(court=dict(x=15,z=9,walk=5,pool=[11,5],bridge=-7,depth=.52),opening=4.2,rooms=rooms),open('public/manifest.json','w'),indent=2)
