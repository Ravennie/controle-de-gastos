import os,sys,glob,subprocess,cv2,numpy as np,imageio_ffmpeg
from concurrent.futures import ThreadPoolExecutor
from collections import deque
d,o=sys.argv[1],sys.argv[2]; FF=imageio_ffmpeg.get_ffmpeg_exe(); N=1575; W,H=(1080,1920) if os.environ.get('STORIES') else (1920,1080); cv2.setNumThreads(1)
G=((np.arange(256)/255)**2.2).astype(np.float32); INV=(np.clip((np.arange(4097)/4096)**(1/2.2)*255+.5,0,255)).astype(np.uint8)
def frame(f):
    p=sorted(glob.glob(f'{d}/{f:05d}_*.jpg')); assert p,f
    if len(p)==1: return cv2.imread(p[0])
    a=np.zeros((H,W,3),np.float32)
    for q in p: cv2.add(a,cv2.LUT(cv2.imread(q),G),a)
    return np.take(INV,(a*(4096/len(p))).astype(np.uint16))
VF='scale=in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709'
p=subprocess.Popen([FF,'-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','60','-i','-','-i','work/som.wav','-vf',VF,'-c:v','libx264','-preset','medium','-crf','17','-profile:v','high','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-c:a','aac','-b:a','256k','-movflags','+faststart','-shortest',o],stdin=subprocess.PIPE)
with ThreadPoolExecutor(8) as ex:
    q=deque(ex.submit(frame,f) for f in range(24)); nx=24
    while q:
        p.stdin.write(q.popleft().result().tobytes())
        if nx<N: q.append(ex.submit(frame,nx)); nx+=1
p.stdin.close(); print('ffmpeg',p.wait())
