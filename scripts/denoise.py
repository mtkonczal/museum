"""Filter linear irradiance with Intel Open Image Denoise's RT model."""
import ctypes as c
import os
import numpy as np
from PIL import Image

def denoise(path):
    lib = c.CDLL(os.environ.get('OIDN_LIBRARY',
        '/Applications/Blender.app/Contents/Resources/lib/libOpenImageDenoise.dylib'))
    ptr, string, integer = c.c_void_p, c.c_char_p, c.c_int
    def api(name, result, *args):
        fn = getattr(lib, 'oidn'+name)
        fn.restype = result
        fn.argtypes = args
        return fn
    dev = api('NewDevice', ptr, integer)(1)
    def check():
        msg = string()
        if api('GetDeviceError', integer, ptr, c.POINTER(string))(dev, c.byref(msg)):
            raise RuntimeError(msg.value.decode())
    check()
    api('SetDeviceInt', None, ptr, string, integer)(dev,b'numThreads',3)
    api('CommitDevice', None, ptr)(dev)
    check()
    model = api('NewFilter', ptr, ptr, string)(dev,b'RT')
    check()
    api('SetFilterInt', None, ptr, string, integer)(model,b'maxMemoryMB',512)
    api('SetFilterBool', None, ptr, string, c.c_bool)(model,b'hdr',True)
    im = Image.open(path).convert('RGB')
    x = np.arange(256,dtype=np.float32)/255
    linear = np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
    data = linear[np.asarray(im)]
    out = np.empty_like(data)
    bind = api('SetSharedFilterImage',None,ptr,string,ptr,integer,*([c.c_size_t]*5))
    for field,arr in [(b'color',data),(b'output',out)]:
        bind(model,field,arr.ctypes.data,3,*im.size,0,0,0)
    api('CommitFilter',None,ptr)(model)
    check()
    api('ExecuteFilter',None,ptr)(model)
    check()
    api('ReleaseFilter',None,ptr)(model)
    api('ReleaseDevice',None,ptr)(dev)
    np.clip(out,0,1,out=out)
    for row in out:
        row[:] = np.where(row<=.0031308,row*12.92,1.055*row**(1/2.4)-.055)
    return Image.fromarray((out*255+.5).astype('uint8'))
