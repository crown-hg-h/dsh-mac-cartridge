from pathlib import Path
import json,re,subprocess,numpy as np,sys
movie=Path(sys.argv[1])
stream=subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',movie])
data=json.loads(stream)
v,a=data['streams']
assert v['codec_name']=='h264' and v['width']==1920 and v['height']==1080 and v['avg_frame_rate']=='30/1'
assert a['codec_name']=='aac' and a['channels']==2 and a['sample_rate']=='48000'
assert abs(float(v['duration'])-40)<0.001 and abs(float(a['duration'])-40)<0.001
pixels=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-xerror','-i',movie,'-an','-vf','scale=320:180','-pix_fmt','gray','-f','rawvideo','-'])
y=np.frombuffer(pixels,dtype='uint8').reshape((-1,180,320)).astype(np.float32)
assert len(y)==1200
d=np.abs(y[1:]-y[:-1]).mean(axis=(1,2))
print('frames',len(y),'delta max',np.max(d), 'high changes', [(int(i+1),round(float(d[i]),2))for i in np.argsort(d)[-12:]])
print('suspicious single-frame jumps',np.where((np.minimum(d[1:],d[:-1])>3)&(np.abs(y[2:]-y[:-2]).mean(axis=(1,2))<1.4))[0]+1)
blank=np.where((y.max(axis=(1,2)) - y.min(axis=(1,2))) < 12)[0]
print('flat frames',blank)
assert not len(blank)
for label,frame in [('home',176),('draw',378),('sheet',603),('chat',786),('stock',1035),('brand',1150)]:
    assert np.percentile(y[frame],99) - np.percentile(y[frame],1)>90,label
assert y[1109:1189,40:68,132:188].mean(axis=(1,2)).min()>100, 'Closing icon dropout'
assert y[40:63,70:91,142:178].mean(axis=(1,2)).min()>100, 'Opening icon dropout'
print('Audio, duration and icon presence OK')
