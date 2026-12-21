# Original loop music for Pulse Anchor: writes MIDI, renders with FluidSynth (FluidR3_GM, MIT), cuts a seamless loop.
import mido, subprocess, random, os
os.makedirs("music-preview", exist_ok=True)
SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'; TPB=480; BARS=32
N={'C':(48,[60,64,67]),'G':(43,[59,62,67]),'Am':(45,[60,64,69]),'F':(41,[60,65,69]),'Em':(40,[59,64,67]),'Dm':(50,[62,65,69])}
A=['C','G','Am','F','C','G','F','G']; B=['F','G','Em','Am','F','G','C','G']
# 8-bar tunes: per bar (beat, midi note, length in beats)
HOOK=[[(0,76,.5),(.5,79,.5),(1.5,81,.5),(2,79,1),(3,76,.5)],[(0,74,.5),(.5,79,.5),(1.5,74,1),(3,71,.5),(3.5,74,.5)],
 [(0,72,.5),(.5,76,.5),(1.5,81,.5),(2,79,1.5)],[(0,77,.5),(1,76,.5),(1.5,72,.5),(2,74,1.5)],
 [(0,76,.5),(.5,79,.5),(1.5,81,.5),(2,84,1),(3,79,.5)],[(0,83,.5),(.5,79,.5),(1.5,74,1),(3,76,.5),(3.5,79,.5)],
 [(0,81,.5),(.5,79,.5),(1,77,.5),(2,76,.5),(2.5,74,1)],[(0,74,.5),(1,79,1),(2.5,71,.5),(3,74,.5)]]
LIFT=[[(0,81,1),(1.5,84,.5),(2,81,1),(3,77,.5)],[(0,79,1),(1.5,83,.5),(2,79,1.5)],[(0,76,.5),(.5,79,.5),(1,83,1),(2.5,79,1)],[(0,81,1.5),(2,76,.5),(2.5,72,1)],
 [(0,77,.5),(.5,81,.5),(1,84,1),(2.5,81,.5),(3,77,.5)],[(0,79,.5),(.5,83,.5),(1,86,1),(2.5,83,1)],[(0,84,1),(1,79,.5),(2,76,.5),(2.5,79,1)],[(0,74,.5),(.5,76,.5),(1,79,.5),(2,83,1)]]
# name: (bpm, lead, chord, sparkle)  General MIDI programs
STYLES={'1-marimba-bounce':(112,12,45,9),'2-sunny-ukulele':(104,9,24,11),'3-sky-kalimba':(120,108,11,9)}

def make(name,bpm,lead,chord,spark):
    random.seed(name); ev=[]
    def note(ch,n,beat,dur,vel):
        t=int(beat*TPB); v=max(1,min(127,vel+random.randint(-5,5)))
        ev.append((t,1,ch,n,v)); ev.append((t+max(30,int(dur*TPB)-10),0,ch,n,0))
    for p in range(2):                      # two passes: the second is cut out, so reverb tails wrap round the loop
        for bar in range(BARS):
            o=(p*BARS+bar)*4; sec=bar//8; i=bar%8
            root,tri=N[(B if sec==2 else A)[i]]
            for b,n,d in (LIFT if sec==2 else HOOK)[i]:
                note(0,n,o+b,d,88)
                if sec==3 and b%1==0: note(3,n+12,o+b,d,42)
            for b in (.5,1.5,2.5,3.5):
                for n in tri: note(1,n,o+b,.35,54)
            for b,n,d in ((0,root,.9),(1.5,root,.4),(2,root+7,.9),(3,root+12,.4),(3.5,root+7,.4)): note(2,n,o+b,d,82)
            if sec:
                for n in tri: note(4,n,o,3.9,34)
            for b in (0,2): note(9,36,o+b,.2,78)
            for b in (1,3): note(9,39,o+b,.2,52)
            for k in range(8): note(9,70,o+k/2,.2,46 if k%2 else 30)
            if i==7: note(9,76,o+3,.2,60); note(9,77,o+3.5,.2,60)
    mid=mido.MidiFile(ticks_per_beat=TPB); tr=mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo',tempo=mido.bpm2tempo(bpm)))
    for ch,prog,vol,pan in ((0,lead,105,64),(1,chord,80,44),(2,33,92,64),(3,spark,70,86),(4,89,62,64),(9,0,82,64)):
        if ch!=9: tr.append(mido.Message('program_change',channel=ch,program=prog))
        for c,val in ((7,vol),(10,pan),(91,45)): tr.append(mido.Message('control_change',channel=ch,control=c,value=val))
    last=0
    for t,on,ch,n,v in sorted(ev):
        tr.append(mido.Message('note_on' if on else 'note_off',channel=ch,note=n,velocity=v,time=t-last)); last=t
    mid.save(f'/tmp/{name}.mid')
    subprocess.run(['fluidsynth','-ni','-g','0.6','-r','44100','-F',f'/tmp/{name}.wav',SF,f'/tmp/{name}.mid'],check=True)
    L=BARS*4*60/bpm
    af=f'highpass=f=40,lowpass=f=11000,loudnorm=I=-18:TP=-2:LRA=7,aresample=44100,atrim=start={L}:end={2*L},asetpts=PTS-STARTPTS'
    for ext,q in (('mp3','4'),('ogg','4')):
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'/tmp/{name}.wav','-af',af,'-q:a',q,f'music-preview/{name}.{ext}'],check=True)

for k,v in STYLES.items(): make(k,*v)
