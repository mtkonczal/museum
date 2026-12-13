import json
rooms=[]
def room(id,title,x,z,turn,w,d,door,view,items,**kw):
 charts=[]
 for i,item in enumerate(items.split('|')):
  name,unit=item.split(':')
  charts.append(dict(id=id+'-'+str(i+1),title=name,unit=unit,imageUrl=None,csvUrl=None))
 rooms.append(dict(id=id,title=title,x=x,z=z,turn=turn,w=w,d=d,door=door,view=view,charts=charts,**kw))
room('jobs','Employment Situation',-12,14,0,16,20,4,[4.7,16.5,.15,5],
'Nonfarm payroll growth:Monthly change, thousands|Unemployment rate:Percent of labor force|Prime-age employment:Percent of population ages 25–54|Labor force participation:Percent of population ages 16+|Average hourly earnings:12-month change, %|Average weekly hours:Hours per week|Manufacturing payrolls:Monthly change, thousands|Long-term unemployment:Share of unemployed, %|Temporary help services:Employment, thousands|Employment diffusion:Percent',partition=[0,7.8,.46,7],updated=True)
room('jolts','Job Openings & Labor Turnover',-20,0,-1,16,18,4,[2,15,3,2],'Job openings:Millions|Quits rate:Percent|Hires rate:Percent|Layoffs and discharges:Thousands|Vacancy rate:Percent|Openings per job seeker:Ratio')
room('cpi','Consumer Price Index',-10,-14,2,19,21,0,[-1.5,20,2,3],'All items and core:12-month change, %|Shelter:12-month change, %|Food at home:12-month change, %|Core goods:12-month change, %|Energy:Monthly change, %|Transportation services:12-month change, %',updated=True)
room('gdp','Gross Domestic Product',10,-14,2,19,21,1,[4.45,20,-1.6,6],'Real GDP growth:Annualized quarterly change, %|Personal consumption:Annualized quarterly change, %|Private investment:Annualized quarterly change, %|Net exports:Contribution, percentage points|Government purchases:Annualized quarterly change, %|Final sales:Annualized quarterly change, %',stairs=[6.7,5,3.2,9,4.4,26])
room('pce','Personal Income & Outlays',20,-7,1,13,18,3.25,[1.3,15,2,2],'Real personal income:12-month change, %|Consumer spending:12-month change, %|Personal saving rate:Percent of disposable income|Core PCE prices:12-month change, %|Goods purchases:Monthly change, %|Services purchases:Monthly change, %',partition=[0,8,.46,6])
room('eci','Employment Cost Index',20,7,1,13,18,3.25,[1.3,15,2,2],'Total compensation:12-month change, %|Wages and salaries:12-month change, %|Benefit costs:12-month change, %|Private industry:12-month change, %|State and local government:12-month change, %|Service occupations:12-month change, %')
room('study','Prices & Productivity',12,14,0,16,19,2,[2,17.5,-4.5,4],'Labor productivity:Index, initial month = 100|Unit labor costs:12-month change, %|Real compensation:Index, initial month = 100|Labor share:Percent|Output per hour:12-month change, %|Hours worked:Index, initial month = 100')
room('entry','The Big Questions',0,14,0,7,16,0,[0,14,0,3],'Who is working?:Employment rate, %|What can a paycheck buy?:Real earnings index|How fast is output growing?:Annualized quarterly change, %|Who gains from growth?:Labor share, %')
json.dump(dict(court=dict(x=15,z=9,walk=5,pool=[11,5],bridge=-7,depth=.52),opening=4.2,rooms=rooms),open('public/manifest.json','w'),indent=2)
