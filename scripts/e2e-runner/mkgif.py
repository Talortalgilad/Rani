import sys,json,glob,subprocess,os
# usage: mkgif.py <frames-dir> <out.gif> <width> <slow-factor> [start] [end]
d,out,width,slow=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4])
fs=sorted(glob.glob(d+'/f*.jpg')); times=json.load(open(d+'/times.json'))
a=int(sys.argv[5]) if len(sys.argv)>5 else 0; b=int(sys.argv[6]) if len(sys.argv)>6 else len(fs)
lst=d+'/list.txt'
with open(lst,'w') as f:
    for i in range(a,b-1):
        dur=max(0.02,(times[i+1]-times[i])/1000*slow)
        f.write(f"file '{os.path.abspath(fs[i])}'\nduration {dur:.3f}\n")
    f.write(f"file '{os.path.abspath(fs[b-1])}'\n")
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i',lst,'-vf',f'scale={width}:-1:flags=lanczos,split[x][y];[x]palettegen=max_colors=96:stats_mode=single[p];[y][p]paletteuse=dither=none:new=1','-gifflags','-offsetting-transdiff',out],check=True)
print(out, os.path.getsize(out)//1024,'KB')
