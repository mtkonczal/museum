from PIL import Image, ImageFilter
import pathlib
for p in pathlib.Path('.bakes').glob('*.png'):
 im=Image.open(p).convert('RGB').filter(ImageFilter.GaussianBlur(1.65))
 im.save('public/'+p.stem+'.jpg',quality=91)
