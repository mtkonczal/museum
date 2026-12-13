import subprocess,json,concurrent.futures
def fetch(name):
 def get(url,*args):return subprocess.check_output(['curl','--retry','2','-fsSL',url,*args])
 info=json.loads(get('https://api.polyhaven.com/files/'+name))
 url=info['Diffuse']['1k']['jpg']['url']
 get(url,'-o','public/'+name+'.jpg')
 print(name,url)
with concurrent.futures.ThreadPoolExecutor(5) as pool:list(pool.map(fetch,['wood_textured_concrete','natural_walnut_veneer','herringbone_parquet','oak_veneer_01','marble_01']))
