import subprocess
F={'1':('Printu_01_Line',[(750,948,'s1a')],None),'2':('Printu_02_Delivery',[(108,180,'s2a'),(255,363,'s2b'),(756,948,'s2c')],'mix_f2vo.wav'),'3':('Printu_03_Raat11',[(774,948,'s3a')],'mix_f3vo.wav'),'4':('Printu_04_Naya_Hu',[(105,141,'s5a'),(732,840,'s5b'),(1056,1236,'s5c')],'mix_f5vo.wav'),'5':('Printu_05_Chacha',[(1122,1302,'s6a')],None)}
for k,(n,S,aud) in F.items():
    src=n+'_Final.mp4';T=int(subprocess.run(f'ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 {src}',shell=True,capture_output=True,text=True).stdout.strip().strip(','))
    inp=['-i',src]+sum((['-i',s+'.mp4'] for _,_,s in S),[]);fl=[];pos=0;lab=[]
    parts=[]
    for i,(a,b,_) in enumerate(S):
        if a>pos:parts.append(f'[M]trim=start_frame={pos}:end_frame={a}')
        parts.append(f'[{i+1}:v]null');pos=b
    if pos<T:parts.append(f'[M]trim=start_frame={pos}:end_frame={T}')
    m=[p for p in parts if p.startswith('[M]')];out=f'[0:v]split={len(m)}'+''.join(f'[m{i}]' for i in range(len(m)))+';'
    j=0
    for i,p in enumerate(parts):
        if p.startswith('[M]'):p=p.replace('[M]',f'[m{j}]');j+=1
        out+=p+f',setpts=PTS-STARTPTS,fps=30,settb=1/30[p{i}];'
    out+=''.join(f'[p{i}]' for i in range(len(parts)))+f'concat=n={len(parts)}:v=1:a=0,split[v][q];[q]scale=720:1280:flags=lanczos[w]'
    if aud:
        open('t.txt','w').write(f'file {src}\n');subprocess.run(['python3','master2.py',aud,'t.txt',f'a{k}.mp4','6'],check=True);asrc=f'a{k}.mp4'
    else:asrc=src
    inp+=['-i',asrc];ai=len(S)+1
    subprocess.run(['ffmpeg','-y','-loglevel','error',*inp,'-filter_complex',out,'-map','[v]','-map',f'{ai}:a','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',f'{n}_New.mp4','-map','[w]','-map',f'{ai}:a','-c:v','libx264','-crf','26','-preset','slow','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-movflags','+faststart',f'app{k}.mp4'],check=True)
    print(n,T,flush=True)
