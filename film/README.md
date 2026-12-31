# The launch film

30 seconds, 1080p60, with original music. [Bloodshot](https://github.com/anomalyco/bloodshot) renders it from `tungsten.blood` and from pictures of the demo panel. It is not part of this repository.

| File | What it is |
| --- | --- |
| `tungsten.blood` | The film and its music |
| `shots.cjs` | Runs the panel on a fresh database, takes the pictures and traces the logo |
| `answer.patch` | Gives the panel a fixed answer in place of an AI provider, for the pictures only |

The list filtered by a sentence needs an AI provider. The patch replaces that one request, so the pictures need no key and come out the same each time. The panel still reads the answer and sets the filters itself. Gemini gave the same filters for this sentence in three tries out of three.

## Render it

This needs macOS on Apple Silicon, Chrome, Node with Playwright, and ffmpeg for the GIF. Bloodshot 0.1.0 brings its own Blood 0.0.23.

Take the pictures, from the root of this repository:

```sh
git apply film/answer.patch
make build
git apply -R film/answer.patch
node film/shots.cjs .build/tungsten .build/film
```

Render, with Bloodshot cloned and set up in `$BLOODSHOT` by `./scripts/bloodshot setup --no-oidn`:

```sh
mkdir -p $BLOODSHOT/target/tungsten-shots
cp .build/film/* $BLOODSHOT/target/tungsten-shots/
cp film/tungsten.blood $BLOODSHOT/src/examples/flagship/
cd $BLOODSHOT
./scripts/bloodshot verify tungsten
./scripts/bloodshot render tungsten silent.mp4 --no-audio
./scripts/bloodshot qa --video silent.mp4
./target/tungsten --audio-out mix.wav
ffmpeg -i silent.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k tungsten.mp4
```

## The music

Bloodshot's own synthesizers play every sound. There are no samples and no music from elsewhere.

| | Version A | Version B, with `MUSIC=b` |
| --- | --- | --- |
| Mood | Electronic groove | Calm, no drums |
| Key | D major | G major |
| Instruments | Kick, hats, claps, bass, glass plucks | Plucked strings, choir, long bass notes |

Both run at 112.5 beats a minute, so a beat is exactly 32 frames. Cuts and clicks sit on beats. If you move one, move it by 32 frames, or move its sound too. `MUSIC=b ./target/tungsten --audio-out mix-b.wav` writes version B.

The master is set to -14 LUFS with a true peak below -1 dBTP. Check it after a change:

```sh
ffmpeg -i tungsten.mp4 -map 0:a -af ebur128=peak=true -f null -
```

Make the GIF:

```sh
ffmpeg -i silent.mp4 -vf "fps=8,scale=640:-2:flags=lanczos,hqdn3d=3:3:12:12,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" film.gif
```

`shots.cjs` prints where the buttons and letters are. If the panel's layout changes, update those numbers in `tungsten.blood`.
